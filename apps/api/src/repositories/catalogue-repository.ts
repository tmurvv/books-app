import type { Filter } from 'mongodb';
import { getDatabase } from '../database/connection.js';
import type { CatalogueDocument, CatalogueResource } from '../models/catalogue.js';
import { compareBookTitles } from '../utils/book-title-sort.js';

const sortByResource: Record<CatalogueResource, Record<string, 1>> = {
  authors: { lastName: 1, firstName: 1 },
  books: { title: 1 },
  publishers: { name: 1 },
  categories: { name: 1 },
  tags: { name: 1 },
};

const searchableFields: Record<CatalogueResource, string[]> = {
  authors: ['firstName', 'lastName', 'nationality'],
  books: ['title', 'subtitle', 'description'],
  publishers: ['name', 'country'],
  categories: ['name', 'description'],
  tags: ['name'],
};

const escapeRegex = (value: string): string => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const getTitle = (document: CatalogueDocument): string => {
  return typeof document.title === 'string' ? document.title : '';
};

const compareBooksByTitle = (left: CatalogueDocument, right: CatalogueDocument): number => {
  return compareBookTitles(getTitle(left), getTitle(right));
};

export const listCatalogueDocuments = async (
  resource: CatalogueResource,
  search: string | undefined,
): Promise<CatalogueDocument[]> => {
  const collection = getDatabase().collection<CatalogueDocument>(resource);
  const filter: Filter<CatalogueDocument> = search
    ? {
        $or: searchableFields[resource].map((field) => ({
          [field]: { $regex: escapeRegex(search), $options: 'i' },
        })),
      }
    : {};
  const query = collection.find(filter, { projection: { _id: 0 } });
  if (resource === 'books') {
    const books = await query.toArray();
    return books.sort(compareBooksByTitle);
  }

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
