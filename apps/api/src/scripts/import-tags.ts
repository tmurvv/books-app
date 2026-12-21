import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { closeDatabase, connectDatabase } from '../database/connection.js';
import { normalizeWhitespace, parseCsvRecords } from '../utils/csv.js';

type TagDocument = {
  id: string;
  name: string;
  normalizedName: string;
  createdOn: Date;
  updatedOn: Date;
};

const CSV_PATH_CANDIDATES = [
  path.resolve(process.cwd(), '../../scripts/import-catalogue/data/owc_tags.csv'),
  path.resolve(process.cwd(), 'scripts/import-catalogue/data/owc_tags.csv'),
];

const resolveCsvPath = (): string => {
  const csvPath = CSV_PATH_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!csvPath) {
    throw new Error('Tag CSV not found in scripts/import-catalogue/data');
  }

  return csvPath;
};

const normalizeTagName = (name: string): string => {
  return normalizeWhitespace(name).toLowerCase();
};

const parseTagNames = (rawCsv: string): string[] => {
  const records = parseCsvRecords(rawCsv);
  const header = records[0]?.map((column) => normalizeWhitespace(column));
  if (!header) {
    throw new Error('Tag CSV is empty');
  }

  const nameIndex = header.indexOf('name');
  if (nameIndex < 0) {
    throw new Error('Tag CSV must contain a name column');
  }

  const tagNames = records.slice(1).map((row, index) => {
    const name = normalizeWhitespace(row[nameIndex] ?? '');
    if (!name) {
      throw new Error(`Row ${index + 2}: tag name is required`);
    }
    return name;
  });

  const normalizedNames = tagNames.map(normalizeTagName);
  if (new Set(normalizedNames).size !== normalizedNames.length) {
    throw new Error('Tag CSV contains duplicate normalized names');
  }

  return tagNames;
};

const main = async (): Promise<void> => {
  const rawCsv = await readFile(resolveCsvPath(), 'utf8');
  const tagNames = parseTagNames(rawCsv);
  const database = await connectDatabase();
  const collection = database.collection<TagDocument>('tags');
  const existingTags = await collection.find({}).toArray();
  const existingByNormalizedName = existingTags.reduce<Map<string, TagDocument>>((tagMap, tag) => {
    tagMap.set(tag.normalizedName, tag);
    return tagMap;
  }, new Map<string, TagDocument>());

  const importedAt = new Date();
  const summary = { read: tagNames.length, inserted: 0, updated: 0 };

  for (const name of tagNames) {
    const normalizedName = normalizeTagName(name);
    const existingTag = existingByNormalizedName.get(normalizedName);
    if (existingTag) {
      await collection.updateOne(
        { id: existingTag.id },
        {
          $set: {
            name,
            normalizedName,
            updatedOn: importedAt,
          },
        },
      );
      summary.updated += 1;
      continue;
    }

    const tag: TagDocument = {
      id: randomUUID(),
      name,
      normalizedName,
      createdOn: importedAt,
      updatedOn: importedAt,
    };
    await collection.insertOne(tag);
    existingByNormalizedName.set(normalizedName, tag);
    summary.inserted += 1;
  }

  const tagCount = await collection.countDocuments();
  console.log(JSON.stringify({ ...summary, tagCount }, null, 2));
  await closeDatabase();
};

main().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Tag import failed: ${message}`);
  await closeDatabase();
  process.exit(1);
});
