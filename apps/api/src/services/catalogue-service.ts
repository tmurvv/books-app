import { randomUUID } from 'node:crypto';
import { getDatabase } from '../database/connection.js';
import type { CatalogueDocument, CatalogueResource } from '../models/catalogue.js';
import {
  deleteCatalogueDocument,
  findCatalogueDocument,
  insertCatalogueDocument,
  listCatalogueDocuments,
  replaceCatalogueDocument,
} from '../repositories/catalogue-repository.js';
import { AppError } from '../utils/app-error.js';
import { validateCataloguePayload } from '../validation/catalogue-validation.js';

const ensureIdsExist = async (
  collectionName: string,
  ids: string[],
  label: string,
): Promise<void> => {
  if (ids.length === 0) return;
  const count = await getDatabase()
    .collection(collectionName)
    .countDocuments({ id: { $in: [...new Set(ids)] } });
  if (count !== new Set(ids).size) {
    throw new AppError(400, `One or more ${label} references are invalid`);
  }
};

const validateBookReferences = async (payload: Record<string, unknown>): Promise<void> => {
  const authorIds = payload.authorIds;
  const publisherId = payload.publisherId;
  const secondaryCategoryIds = payload.secondaryCategoryIds;
  const tagIds = payload.tagIds;
  if (
    !Array.isArray(authorIds) ||
    typeof publisherId !== 'string' ||
    !Array.isArray(secondaryCategoryIds) ||
    !Array.isArray(tagIds)
  ) {
    throw new AppError(400, 'Book references are invalid');
  }

  await ensureIdsExist(
    'authors',
    authorIds.filter((id): id is string => typeof id === 'string'),
    'author',
  );
  if (publisherId.length > 0) {
    await ensureIdsExist('publishers', [publisherId], 'publisher');
  }
  await ensureIdsExist(
    'categories',
    secondaryCategoryIds.filter((id): id is string => typeof id === 'string'),
    'category',
  );
  await ensureIdsExist(
    'tags',
    tagIds.filter((id): id is string => typeof id === 'string'),
    'tag',
  );
};

const ensureUniqueName = async (
  resource: Exclude<CatalogueResource, 'authors' | 'books'>,
  payload: Record<string, unknown>,
  currentId?: string,
): Promise<void> => {
  const field = resource === 'tags' ? 'normalizedName' : 'name';
  const value = payload[field];
  if (typeof value !== 'string') return;
  const existing = await getDatabase()
    .collection(resource)
    .findOne({ [field]: value });
  if (existing && existing.id !== currentId) {
    throw new AppError(409, `${resource.slice(0, -1)} already exists`);
  }
};

const assertNotReferenced = async (resource: CatalogueResource, id: string): Promise<void> => {
  const database = getDatabase();
  const referenceQueries: Record<
    CatalogueResource,
    { collection: string; filter: Record<string, string> }
  > = {
    authors: { collection: 'books', filter: { authorIds: id } },
    publishers: { collection: 'books', filter: { publisherId: id } },
    categories: { collection: 'books', filter: { secondaryCategoryIds: id } },
    tags: { collection: 'books', filter: { tagIds: id } },
    books: { collection: 'userEngagement', filter: { bookId: id } },
  };
  const referenceQuery = referenceQueries[resource];
  const referenced = await database
    .collection(referenceQuery.collection)
    .findOne(referenceQuery.filter);
  if (referenced) {
    throw new AppError(409, 'Cannot delete a referenced record');
  }
};

export const listCatalogue = async (
  resource: CatalogueResource,
  search: string | undefined,
  options?: { includeFuzzy?: boolean },
): Promise<CatalogueDocument[]> => {
  return listCatalogueDocuments(resource, search, options?.includeFuzzy === true);
};

export const getCatalogueItem = async (
  resource: CatalogueResource,
  id: string,
): Promise<CatalogueDocument> => {
  const document = await findCatalogueDocument(resource, id);
  if (!document) throw new AppError(404, 'Record not found');
  return document;
};

export const createCatalogueItem = async (
  resource: CatalogueResource,
  value: unknown,
): Promise<CatalogueDocument> => {
  const payload = validateCataloguePayload(resource, value);
  if (resource === 'books') await validateBookReferences(payload);
  if (resource === 'publishers' || resource === 'categories' || resource === 'tags') {
    await ensureUniqueName(resource, payload);
  }
  const now = new Date();
  const document: CatalogueDocument = {
    id: randomUUID(),
    ...payload,
    createdOn: now,
    updatedOn: now,
  };
  await insertCatalogueDocument(resource, document);
  return document;
};

export const updateCatalogueItem = async (
  resource: CatalogueResource,
  id: string,
  value: unknown,
): Promise<CatalogueDocument> => {
  const existing = await getCatalogueItem(resource, id);
  const payload = validateCataloguePayload(resource, value);
  if (resource === 'books') await validateBookReferences(payload);
  if (resource === 'publishers' || resource === 'categories' || resource === 'tags') {
    await ensureUniqueName(resource, payload, id);
  }
  const document: CatalogueDocument = {
    id,
    ...payload,
    createdOn: existing.createdOn,
    updatedOn: new Date(),
  };
  await replaceCatalogueDocument(resource, document);
  return document;
};

export const removeCatalogueItem = async (
  resource: CatalogueResource,
  id: string,
): Promise<void> => {
  await getCatalogueItem(resource, id);
  await assertNotReferenced(resource, id);
  const deleted = await deleteCatalogueDocument(resource, id);
  if (!deleted) throw new AppError(404, 'Record not found');
};
