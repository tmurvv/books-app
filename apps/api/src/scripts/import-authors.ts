import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { closeDatabase, connectDatabase } from '../database/connection.js';
import { normalizeWhitespace, parseCsvRecords } from '../utils/csv.js';

type AuthorDocument = {
  id: string;
  firstName: string;
  lastName: string;
  alternateNames: string[];
  birthYear?: number;
  deathYear?: number;
  nationality?: string;
  biography?: string;
  imageUrl?: string;
  createdOn: Date;
  updatedOn: Date;
};

type AuthorInput = Omit<AuthorDocument, 'id' | 'createdOn' | 'updatedOn'>;

const CSV_PATH_CANDIDATES = [
  path.resolve(
    process.cwd(),
    '../../scripts/import-catalogue/data/owc_authors_all_biographies.csv',
  ),
  path.resolve(process.cwd(), 'scripts/import-catalogue/data/owc_authors_all_biographies.csv'),
];

const resolveCsvPath = (): string => {
  const csvPath = CSV_PATH_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!csvPath) {
    throw new Error('Author CSV not found in scripts/import-catalogue/data');
  }

  return csvPath;
};

const parseOptionalYear = (
  value: string,
  fieldName: string,
  rowNumber: number,
): number | undefined => {
  const normalizedValue = normalizeWhitespace(value);
  if (!normalizedValue) {
    return undefined;
  }

  const year = Number(normalizedValue);
  if (!Number.isInteger(year)) {
    throw new Error(`Row ${rowNumber}: ${fieldName} must be an integer`);
  }

  return year;
};

const parseAlternateNames = (value: string, rowNumber: number): string[] => {
  const normalizedValue = normalizeWhitespace(value);
  if (!normalizedValue) {
    return [];
  }

  const parsedValue: unknown = JSON.parse(normalizedValue);
  if (!Array.isArray(parsedValue) || !parsedValue.every((item) => typeof item === 'string')) {
    throw new Error(`Row ${rowNumber}: alternateNames must be a JSON string array`);
  }

  return parsedValue.map((name) => normalizeWhitespace(name)).filter(Boolean);
};

const createColumnIndexes = (header: string[]): Map<string, number> => {
  return header.reduce<Map<string, number>>((indexes, columnName, index) => {
    indexes.set(normalizeWhitespace(columnName), index);
    return indexes;
  }, new Map<string, number>());
};

const getColumn = (row: string[], indexes: Map<string, number>, columnName: string): string => {
  const index = indexes.get(columnName);
  if (typeof index === 'undefined') {
    throw new Error(`Missing required CSV column: ${columnName}`);
  }

  return normalizeWhitespace(row[index] ?? '');
};

const parseAuthorRows = (rawCsv: string): AuthorInput[] => {
  const records = parseCsvRecords(rawCsv);
  const header = records[0];
  if (!header) {
    throw new Error('Author CSV is empty');
  }

  const indexes = createColumnIndexes(header);
  return records.slice(1).map((row, index) => {
    const rowNumber = index + 2;
    const firstName = getColumn(row, indexes, 'firstName');
    const lastName = getColumn(row, indexes, 'lastName');

    if (!lastName) {
      throw new Error(`Row ${rowNumber}: lastName is required`);
    }

    const nationality = getColumn(row, indexes, 'nationality');
    const biography = getColumn(row, indexes, 'biography');
    const imageUrl = getColumn(row, indexes, 'imageUrl');
    const birthYear = parseOptionalYear(
      getColumn(row, indexes, 'birthYear'),
      'birthYear',
      rowNumber,
    );
    const deathYear = parseOptionalYear(
      getColumn(row, indexes, 'deathYear'),
      'deathYear',
      rowNumber,
    );

    return {
      firstName,
      lastName,
      alternateNames: parseAlternateNames(getColumn(row, indexes, 'alternateNames'), rowNumber),
      ...(nationality ? { nationality } : {}),
      ...(typeof birthYear === 'number' ? { birthYear } : {}),
      ...(typeof deathYear === 'number' ? { deathYear } : {}),
      ...(biography ? { biography } : {}),
      ...(imageUrl ? { imageUrl } : {}),
    };
  });
};

const buildAuthorKey = (author: Pick<AuthorDocument, 'firstName' | 'lastName'>): string => {
  return normalizeWhitespace(`${author.firstName} ${author.lastName}`).toLowerCase();
};

const main = async (): Promise<void> => {
  const csvPath = resolveCsvPath();
  const rawCsv = await readFile(csvPath, 'utf8');
  const authorInputs = parseAuthorRows(rawCsv);
  const database = await connectDatabase();
  const collection = database.collection<AuthorDocument>('authors');
  const existingAuthors = await collection.find({}).toArray();
  const existingByKey = existingAuthors.reduce<Map<string, AuthorDocument>>((authors, author) => {
    authors.set(buildAuthorKey(author), author);
    return authors;
  }, new Map<string, AuthorDocument>());

  const importedAt = new Date();
  const processedKeys = new Set<string>();
  const summary = { read: authorInputs.length, inserted: 0, updated: 0, duplicateRows: 0 };

  for (const authorInput of authorInputs) {
    const authorKey = buildAuthorKey(authorInput);
    if (processedKeys.has(authorKey)) {
      summary.duplicateRows += 1;
      continue;
    }
    processedKeys.add(authorKey);

    const existingAuthor = existingByKey.get(authorKey);
    if (existingAuthor) {
      await collection.updateOne(
        { id: existingAuthor.id },
        {
          $set: {
            ...authorInput,
            updatedOn: importedAt,
          },
        },
      );
      summary.updated += 1;
      continue;
    }

    const authorDocument: AuthorDocument = {
      id: randomUUID(),
      ...authorInput,
      createdOn: importedAt,
      updatedOn: importedAt,
    };
    await collection.insertOne(authorDocument);
    existingByKey.set(authorKey, authorDocument);
    summary.inserted += 1;
  }

  const collectionCount = await collection.countDocuments();
  console.log(JSON.stringify({ ...summary, collectionCount }, null, 2));
  await closeDatabase();
};

main().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Author import failed: ${message}`);
  await closeDatabase();
  process.exit(1);
});
