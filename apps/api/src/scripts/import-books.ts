import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { closeDatabase, connectDatabase } from '../database/connection.js';
import { normalizeWhitespace, parseCsvRecords } from '../utils/csv.js';

type AuthorReference = {
  firstName: string;
  lastName: string;
};

type AuthorDocument = AuthorReference & {
  id: string;
};

type NamedDocument = {
  id: string;
  name: string;
};

type TagDocument = NamedDocument & {
  normalizedName: string;
};

type BookDocument = {
  id: string;
  title: string;
  subtitle?: string;
  alternateTitles: string[];
  authorIds: string[];
  publisherId: string;
  originYear?: number;
  originYearAdditionalContext?: string;
  primaryFormat: string;
  secondaryCategoryIds: string[];
  tagIds: string[];
  imageUrl?: string;
  description?: string;
  createdOn: Date;
  updatedOn: Date;
};

type BookInput = Omit<
  BookDocument,
  'id' | 'authorIds' | 'secondaryCategoryIds' | 'tagIds' | 'createdOn' | 'updatedOn'
> & {
  authors: AuthorReference[];
  secondaryCategories: string[];
  tags: string[];
};

type QuotedListParseState = {
  values: string[];
  currentValue: string;
  quote: '"' | "'" | null;
};

const CSV_PATH_CANDIDATES = [
  path.resolve(
    process.cwd(),
    '../../scripts/import-catalogue/data/approve_books_batch1_named_categories_tags.csv',
  ),
  path.resolve(
    process.cwd(),
    'scripts/import-catalogue/data/approve_books_batch1_named_categories_tags.csv',
  ),
];

const resolveCsvPath = (): string => {
  const csvPath = CSV_PATH_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!csvPath) {
    throw new Error('Named book CSV not found in scripts/import-catalogue/data');
  }

  return csvPath;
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

const parseJsonStringArray = (value: string, fieldName: string, rowNumber: number): string[] => {
  const parsedValue: unknown = JSON.parse(value || '[]');
  if (!Array.isArray(parsedValue) || !parsedValue.every((item) => typeof item === 'string')) {
    throw new Error(`Row ${rowNumber}: ${fieldName} must be a JSON string array`);
  }

  return parsedValue.map((item) => normalizeWhitespace(item)).filter(Boolean);
};

const parseQuotedList = (value: string, fieldName: string, rowNumber: number): string[] => {
  const trimmedValue = value.trim();
  if (!trimmedValue.startsWith('[') || !trimmedValue.endsWith(']')) {
    throw new Error(`Row ${rowNumber}: ${fieldName} must be a quoted list`);
  }

  const content = trimmedValue.slice(1, -1);
  const state = Array.from(content).reduce<QuotedListParseState>(
    (accumulator, character) => {
      if (accumulator.quote) {
        if (character === accumulator.quote) {
          accumulator.quote = null;
        } else {
          accumulator.currentValue += character;
        }
        return accumulator;
      }

      if (character === '"' || character === "'") {
        accumulator.quote = character;
        return accumulator;
      }

      if (character === ',') {
        accumulator.values.push(normalizeWhitespace(accumulator.currentValue));
        accumulator.currentValue = '';
        return accumulator;
      }

      accumulator.currentValue += character;
      return accumulator;
    },
    { values: [], currentValue: '', quote: null },
  );

  if (state.quote) {
    throw new Error(`Row ${rowNumber}: ${fieldName} contains an unclosed quote`);
  }

  const values = [...state.values, normalizeWhitespace(state.currentValue)].filter(Boolean);
  if (values.length === 0) {
    throw new Error(`Row ${rowNumber}: ${fieldName} must not be empty`);
  }

  return values;
};

const isAuthorReference = (value: unknown): value is AuthorReference => {
  if (!value || typeof value !== 'object') {
    return false;
  }

  return (
    'firstName' in value &&
    'lastName' in value &&
    typeof value.firstName === 'string' &&
    typeof value.lastName === 'string'
  );
};

const parseAuthors = (value: string, rowNumber: number): AuthorReference[] => {
  const parsedValue: unknown = JSON.parse(value || '[]');
  if (
    !Array.isArray(parsedValue) ||
    !parsedValue.every(isAuthorReference) ||
    parsedValue.length === 0
  ) {
    throw new Error(`Row ${rowNumber}: authors must be a non-empty author reference array`);
  }

  return parsedValue.map((author) => ({
    firstName: normalizeWhitespace(author.firstName),
    lastName: normalizeWhitespace(author.lastName),
  }));
};

const parseOptionalYear = (value: string, rowNumber: number): number | undefined => {
  if (!value) {
    return undefined;
  }

  const year = Number(value);
  if (!Number.isInteger(year)) {
    throw new Error(`Row ${rowNumber}: originYear must be an integer`);
  }

  return year;
};

const parseBookRows = (rawCsv: string): BookInput[] => {
  const records = parseCsvRecords(rawCsv);
  const header = records[0];
  if (!header) {
    throw new Error('Named book CSV is empty');
  }

  const indexes = createColumnIndexes(header);
  return records.slice(1).map((row, index) => {
    const rowNumber = index + 2;
    const title = getColumn(row, indexes, 'title');
    const publisherId = getColumn(row, indexes, 'publisherId');
    const primaryFormat = getColumn(row, indexes, 'primaryFormat');
    if (!title || !publisherId || !primaryFormat) {
      throw new Error(`Row ${rowNumber}: title, publisherId, and primaryFormat are required`);
    }

    const subtitle = getColumn(row, indexes, 'subtitle');
    const originYear = parseOptionalYear(getColumn(row, indexes, 'originYear'), rowNumber);
    const originYearAdditionalContext = getColumn(row, indexes, 'originYearAdditionalContext');
    const imageUrl = getColumn(row, indexes, 'imageUrl');
    const description = getColumn(row, indexes, 'description');

    return {
      title,
      ...(subtitle ? { subtitle } : {}),
      alternateTitles: parseJsonStringArray(
        getColumn(row, indexes, 'alternateTitles'),
        'alternateTitles',
        rowNumber,
      ),
      authors: parseAuthors(getColumn(row, indexes, 'authors'), rowNumber),
      publisherId,
      ...(typeof originYear === 'number' ? { originYear } : {}),
      ...(originYearAdditionalContext ? { originYearAdditionalContext } : {}),
      primaryFormat,
      secondaryCategories: parseQuotedList(
        getColumn(row, indexes, 'secondaryCategories'),
        'secondaryCategories',
        rowNumber,
      ),
      tags: parseQuotedList(getColumn(row, indexes, 'tags'), 'tags', rowNumber),
      ...(imageUrl ? { imageUrl } : {}),
      ...(description ? { description } : {}),
    };
  });
};

const buildAuthorKey = (author: AuthorReference): string => {
  return `${normalizeWhitespace(author.firstName).toLowerCase()}::${normalizeWhitespace(author.lastName).toLowerCase()}`;
};

const buildBookKey = (title: string, authorIds: string[]): string => {
  return `${normalizeWhitespace(title).toLowerCase()}::${[...authorIds].sort().join('|')}`;
};

const main = async (): Promise<void> => {
  const rawCsv = await readFile(resolveCsvPath(), 'utf8');
  const bookInputs = parseBookRows(rawCsv);
  const database = await connectDatabase();
  const authorsCollection = database.collection<AuthorDocument>('authors');
  const publishersCollection = database.collection('publishers');
  const categoriesCollection = database.collection<NamedDocument>('categories');
  const tagsCollection = database.collection<TagDocument>('tags');
  const booksCollection = database.collection<BookDocument>('books');
  const userEngagementCollection = database.collection('userEngagement');

  const authors = await authorsCollection.find({}).toArray();
  const authorIdByKey = authors.reduce<Map<string, string>>((authorMap, author) => {
    authorMap.set(buildAuthorKey(author), author.id);
    return authorMap;
  }, new Map<string, string>());

  const categories = await categoriesCollection.find({}).toArray();
  const categoryIdByName = categories.reduce<Map<string, string>>((categoryMap, category) => {
    categoryMap.set(category.name.toLowerCase(), category.id);
    return categoryMap;
  }, new Map<string, string>());

  const tags = await tagsCollection.find({}).toArray();
  const tagIdByName = tags.reduce<Map<string, string>>((tagMap, tag) => {
    tagMap.set(tag.normalizedName, tag.id);
    return tagMap;
  }, new Map<string, string>());

  const missingAuthors = new Set<string>();
  const missingCategories = new Set<string>();
  const missingTags = new Set<string>();
  const resolvedBooks = bookInputs.map((book) => {
    const authorIds = book.authors
      .map((author) => {
        const authorId = authorIdByKey.get(buildAuthorKey(author));
        if (!authorId) {
          missingAuthors.add(`${author.firstName} ${author.lastName}`.trim());
        }
        return authorId;
      })
      .filter((authorId): authorId is string => Boolean(authorId));

    const secondaryCategoryIds = book.secondaryCategories
      .map((categoryName) => {
        const categoryId = categoryIdByName.get(categoryName.toLowerCase());
        if (!categoryId) {
          missingCategories.add(categoryName);
        }
        return categoryId;
      })
      .filter((categoryId): categoryId is string => Boolean(categoryId));

    const tagIds = book.tags
      .map((tagName) => {
        const tagId = tagIdByName.get(tagName.toLowerCase());
        if (!tagId) {
          missingTags.add(tagName);
        }
        return tagId;
      })
      .filter((tagId): tagId is string => Boolean(tagId));

    return { book, authorIds, secondaryCategoryIds, tagIds };
  });

  if (missingAuthors.size > 0) {
    throw new Error(`Missing authors: ${[...missingAuthors].sort().join(', ')}`);
  }
  if (missingCategories.size > 0) {
    throw new Error(`Missing categories: ${[...missingCategories].sort().join(', ')}`);
  }
  if (missingTags.size > 0) {
    throw new Error(`Missing tags: ${[...missingTags].sort().join(', ')}`);
  }

  const publisherIds = [...new Set(bookInputs.map((book) => book.publisherId))];
  const publisherCount = await publishersCollection.countDocuments({ id: { $in: publisherIds } });
  if (publisherCount !== publisherIds.length) {
    throw new Error('One or more publisher UUIDs do not exist');
  }

  const existingBooks = await booksCollection.find({}).toArray();
  const existingBookByKey = existingBooks.reduce<Map<string, BookDocument>>((bookMap, book) => {
    bookMap.set(buildBookKey(book.title, book.authorIds), book);
    return bookMap;
  }, new Map<string, BookDocument>());

  const importedAt = new Date();
  const replacementDocuments = resolvedBooks.map<BookDocument>((resolvedBook) => {
    const bookKey = buildBookKey(resolvedBook.book.title, resolvedBook.authorIds);
    const existingBook = existingBookByKey.get(bookKey);
    const {
      authors: _authors,
      secondaryCategories: _secondaryCategories,
      tags: _tags,
      ...bookFields
    } = resolvedBook.book;

    return {
      id: existingBook?.id ?? randomUUID(),
      ...bookFields,
      authorIds: resolvedBook.authorIds,
      secondaryCategoryIds: resolvedBook.secondaryCategoryIds,
      tagIds: resolvedBook.tagIds,
      createdOn: existingBook?.createdOn ?? importedAt,
      updatedOn: importedAt,
    };
  });

  const replacementIds = new Set(replacementDocuments.map((book) => book.id));
  const referencedBookIds = await userEngagementCollection.distinct<string>('bookId');
  const removedReferencedBookIds = referencedBookIds.filter(
    (bookId) => !replacementIds.has(bookId),
  );
  if (removedReferencedBookIds.length > 0) {
    throw new Error(
      `Replacement would remove books referenced by user engagement: ${removedReferencedBookIds.join(', ')}`,
    );
  }

  await booksCollection.deleteMany({});
  await booksCollection.insertMany(replacementDocuments);

  const bookCount = await booksCollection.countDocuments();
  console.log(
    JSON.stringify(
      {
        replaced: existingBooks.length,
        inserted: replacementDocuments.length,
        preservedIds: replacementDocuments.filter((book) =>
          existingBookByKey.has(buildBookKey(book.title, book.authorIds)),
        ).length,
        generatedIds: replacementDocuments.filter(
          (book) => !existingBookByKey.has(buildBookKey(book.title, book.authorIds)),
        ).length,
        unresolvedAuthors: missingAuthors.size,
        unresolvedCategories: missingCategories.size,
        unresolvedTags: missingTags.size,
        bookCount,
      },
      null,
      2,
    ),
  );
  await closeDatabase();
};

main().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Book replacement failed: ${message}`);
  await closeDatabase();
  process.exit(1);
});
