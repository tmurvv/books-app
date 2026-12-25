import type { Filter } from 'mongodb';
import { getDatabase } from '../database/connection.js';
import type { CatalogueDocument, CatalogueResource } from '../models/catalogue.js';
import { compareBookTitles } from '../utils/book-title-sort.js';
import { getFuzzyMatchedBooks } from '../utils/fuzzy-book-search.js';

const sortByResource: Record<CatalogueResource, Record<string, 1>> = {
  authors: { lastName: 1, firstName: 1 },
  books: { title: 1 },
  publishers: { name: 1 },
  categories: { name: 1 },
  tags: { name: 1 },
};

const searchableFields: Record<CatalogueResource, string[]> = {
  authors: ['firstName', 'lastName', 'alternateNames', 'nationality'],
  books: ['title', 'subtitle', 'description'],
  publishers: ['name', 'country'],
  categories: ['name', 'description'],
  tags: ['name'],
};

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const APOSTROPHE_CLASS = "['’ʼ`´]";

const toSearchRegex = (search: string): string => {
  const searchCharacters = Array.from(search.trim());
  if (searchCharacters.length === 0) {
    return '';
  }

  const escapedCharacters = searchCharacters.map((character) => {
    return escapeRegex(character).replace(/['’ʼ`´]/g, APOSTROPHE_CLASS);
  });

  return escapedCharacters.join(`${APOSTROPHE_CLASS}?`);
};

const getTitle = (document: CatalogueDocument): string => {
  return typeof document.title === 'string' ? document.title : '';
};

const compareBooksByTitle = (left: CatalogueDocument, right: CatalogueDocument): number => {
  return compareBookTitles(getTitle(left), getTitle(right));
};

const findMatchingAuthorIds = async (search: string): Promise<string[]> => {
  const authorCollection = getDatabase().collection<CatalogueDocument>('authors');
  const searchRegex = toSearchRegex(search);
  const authorSearchFilter: Filter<CatalogueDocument> = {
    $or: [
      { firstName: { $regex: searchRegex, $options: 'i' } },
      { lastName: { $regex: searchRegex, $options: 'i' } },
      { alternateNames: { $elemMatch: { $regex: searchRegex, $options: 'i' } } },
      {
        $expr: {
          $regexMatch: {
            input: {
              $trim: {
                input: {
                  $concat: [{ $ifNull: ['$firstName', ''] }, ' ', { $ifNull: ['$lastName', ''] }],
                },
              },
            },
            regex: searchRegex,
            options: 'i',
          },
        },
      },
      {
        $expr: {
          $regexMatch: {
            input: {
              $trim: {
                input: {
                  $concat: [{ $ifNull: ['$lastName', ''] }, ' ', { $ifNull: ['$firstName', ''] }],
                },
              },
            },
            regex: searchRegex,
            options: 'i',
          },
        },
      },
    ],
  };
  const matchingAuthors = await authorCollection
    .find(authorSearchFilter, { projection: { _id: 0, id: 1 } })
    .toArray();
  return matchingAuthors
    .map((author) => (typeof author.id === 'string' ? author.id : ''))
    .filter((authorId) => authorId.length > 0);
};

export const listCatalogueDocuments = async (
  resource: CatalogueResource,
  search: string | undefined,
  includeFuzzy = false,
): Promise<CatalogueDocument[]> => {
  const collection = getDatabase().collection<CatalogueDocument>(resource);
  const searchRegex = search ? toSearchRegex(search) : '';
  const filter: Filter<CatalogueDocument> = search
    ? {
        $or: searchableFields[resource].map((field) => ({
          [field]: { $regex: searchRegex, $options: 'i' },
        })),
      }
    : {};
  if (resource === 'books') {
    if (search) {
      const matchingAuthorIds = await findMatchingAuthorIds(search);
      const booksFilter: Filter<CatalogueDocument> =
        matchingAuthorIds.length > 0
          ? {
              $or: [
                ...searchableFields.books.map((field) => ({
                  [field]: { $regex: searchRegex, $options: 'i' },
                })),
                { authorIds: { $in: matchingAuthorIds } },
              ],
            }
          : filter;
      const regexMatchedBooks = await collection
        .find(booksFilter, { projection: { _id: 0 } })
        .toArray();
      if (regexMatchedBooks.length > 0) {
        return regexMatchedBooks.sort(compareBooksByTitle);
      }

      if (!includeFuzzy) {
        return [];
      }

      const allBooks = await collection.find({}, { projection: { _id: 0 } }).toArray();
      const fuzzyMatchedBooks = getFuzzyMatchedBooks(allBooks, search);
      return fuzzyMatchedBooks.sort(compareBooksByTitle);
    }

    const books = await collection.find({}, { projection: { _id: 0 } }).toArray();
    return books.sort(compareBooksByTitle);
  }

  const query = collection.find(filter, { projection: { _id: 0 } });
  return query.sort(sortByResource[resource]).toArray();
};

export const findCatalogueDocument = async (
  resource: CatalogueResource,
  id: string,
): Promise<CatalogueDocument | null> => {
  return getDatabase()
    .collection<CatalogueDocument>(resource)
    .findOne({ id }, { projection: { _id: 0 } });
};

export const insertCatalogueDocument = async (
  resource: CatalogueResource,
  document: CatalogueDocument,
): Promise<void> => {
  await getDatabase().collection<CatalogueDocument>(resource).insertOne(document);
};

export const replaceCatalogueDocument = async (
  resource: CatalogueResource,
  document: CatalogueDocument,
): Promise<void> => {
  await getDatabase()
    .collection<CatalogueDocument>(resource)
    .replaceOne({ id: document.id }, document);
};

export const deleteCatalogueDocument = async (
  resource: CatalogueResource,
  id: string,
): Promise<boolean> => {
  const result = await getDatabase().collection<CatalogueDocument>(resource).deleteOne({ id });
  return result.deletedCount === 1;
};
