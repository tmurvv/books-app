import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { closeDatabase, connectDatabase } from '../database/connection.js';
import { normalizeWhitespace, parseCsvRecords } from '../utils/csv.js';

type CategoryDocument = {
  id: string;
  name: string;
  description?: string;
  createdOn: Date;
  updatedOn: Date;
};

type CategoryInput = Pick<CategoryDocument, 'name' | 'description'>;

const CSV_PATH_CANDIDATES = [
  path.resolve(process.cwd(), '../../scripts/import-catalogue/data/owc_secondary_categories.csv'),
  path.resolve(process.cwd(), 'scripts/import-catalogue/data/owc_secondary_categories.csv'),
];

const resolveCsvPath = (): string => {
  const csvPath = CSV_PATH_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!csvPath) {
    throw new Error('Secondary category CSV not found in scripts/import-catalogue/data');
  }

  return csvPath;
};

const parseCategoryRows = (rawCsv: string): CategoryInput[] => {
  const records = parseCsvRecords(rawCsv);
  const header = records[0]?.map((column) => normalizeWhitespace(column));
  if (!header) {
    throw new Error('Secondary category CSV is empty');
  }

  const nameIndex = header.indexOf('name');
  const descriptionIndex = header.indexOf('description');
  if (nameIndex < 0 || descriptionIndex < 0) {
    throw new Error('Secondary category CSV must contain name and description columns');
  }

  const categories = records.slice(1).map((row, index) => {
    const name = normalizeWhitespace(row[nameIndex] ?? '');
    const description = normalizeWhitespace(row[descriptionIndex] ?? '');
    if (!name) {
      throw new Error(`Row ${index + 2}: category name is required`);
    }

    return {
      name,
      ...(description ? { description } : {}),
    };
  });

  const normalizedNames = categories.map((category) => category.name.toLowerCase());
  if (new Set(normalizedNames).size !== normalizedNames.length) {
    throw new Error('Secondary category CSV contains duplicate names');
  }

  return categories;
};

const main = async (): Promise<void> => {
  const rawCsv = await readFile(resolveCsvPath(), 'utf8');
  const categoryInputs = parseCategoryRows(rawCsv);
  const database = await connectDatabase();
  const categoriesCollection = database.collection<CategoryDocument>('categories');
  const booksCollection = database.collection('books');

  const existingCategories = await categoriesCollection.find({}).toArray();
  const existingByName = existingCategories.reduce<Map<string, CategoryDocument>>(
    (categoryMap, category) => {
      categoryMap.set(category.name.toLowerCase(), category);
      return categoryMap;
    },
    new Map<string, CategoryDocument>(),
  );

  const referencedCategoryIds = await booksCollection.distinct<string>('secondaryCategoryIds');
  const existingById = existingCategories.reduce<Map<string, CategoryDocument>>(
    (categoryMap, category) => {
      categoryMap.set(category.id, category);
      return categoryMap;
    },
    new Map<string, CategoryDocument>(),
  );
  const unknownReferencedCategoryIds = referencedCategoryIds.filter(
    (categoryId) => !existingById.has(categoryId),
  );
  if (unknownReferencedCategoryIds.length > 0) {
    throw new Error(
      `Books already reference unknown categories: ${unknownReferencedCategoryIds.join(', ')}`,
    );
  }

  const replacementNames = new Set(categoryInputs.map((category) => category.name.toLowerCase()));
  const missingReferencedCategories = referencedCategoryIds
    .map((categoryId) => existingById.get(categoryId))
    .filter((category): category is CategoryDocument => Boolean(category))
    .filter((category) => !replacementNames.has(category.name.toLowerCase()));

  if (missingReferencedCategories.length > 0) {
    throw new Error(
      `Replacement would remove referenced categories: ${missingReferencedCategories.map((category) => category.name).join(', ')}`,
    );
  }

  const importedAt = new Date();
  const replacementDocuments = categoryInputs.map<CategoryDocument>((category) => {
    const existingCategory = existingByName.get(category.name.toLowerCase());
    return {
      id: existingCategory?.id ?? randomUUID(),
      name: category.name,
      ...(category.description ? { description: category.description } : {}),
      createdOn: existingCategory?.createdOn ?? importedAt,
      updatedOn: importedAt,
    };
  });

  await categoriesCollection.deleteMany({});
  await categoriesCollection.insertMany(replacementDocuments);

  const remainingCategoryIds = new Set(await categoriesCollection.distinct<string>('id'));
  const unresolvedBookCategoryIds = referencedCategoryIds.filter(
    (categoryId) => !remainingCategoryIds.has(categoryId),
  );
  if (unresolvedBookCategoryIds.length > 0) {
    throw new Error(
      `Books reference missing categories after replacement: ${unresolvedBookCategoryIds.join(', ')}`,
    );
  }

  console.log(
    JSON.stringify(
      {
        replaced: existingCategories.length,
        inserted: replacementDocuments.length,
        preservedIds: replacementDocuments.filter((category) => existingById.has(category.id))
          .length,
        generatedIds: replacementDocuments.filter((category) => !existingById.has(category.id))
          .length,
        unresolvedBookCategoryIds: unresolvedBookCategoryIds.length,
      },
      null,
      2,
    ),
  );
  await closeDatabase();
};

main().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Category import failed: ${message}`);
  await closeDatabase();
  process.exit(1);
});
