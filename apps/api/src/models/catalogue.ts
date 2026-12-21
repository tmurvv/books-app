import type { Document } from 'mongodb';

export const CATALOGUE_RESOURCES = [
  'authors',
  'books',
  'publishers',
  'categories',
  'tags',
] as const;

export type CatalogueResource = (typeof CATALOGUE_RESOURCES)[number];

export type CatalogueDocument = Document & {
  id: string;
  createdOn: Date;
  updatedOn: Date;
};

export const isCatalogueResource = (value: string): value is CatalogueResource => {
  return CATALOGUE_RESOURCES.some((resource) => resource === value);
};
