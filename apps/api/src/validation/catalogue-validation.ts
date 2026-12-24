import { PRIMARY_FORMATS } from '@books-app/shared';
import type { CatalogueResource } from '../models/catalogue.js';
import { AppError } from '../utils/app-error.js';

type EntityPayload = Record<string, unknown>;

const requireRecord = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(400, 'Request body must be an object');
  }
  return value as Record<string, unknown>;
};

const requireString = (
  record: Record<string, unknown>,
  field: string,
  allowEmpty = false,
): string => {
  const value = record[field];
  if (typeof value !== 'string' || (!allowEmpty && !value.trim())) {
    throw new AppError(400, `${field} must be a${allowEmpty ? '' : ' non-empty'} string`);
  }
  return value.trim();
};

const optionalString = (record: Record<string, unknown>, field: string): string | undefined => {
  const value = record[field];
  if (typeof value === 'undefined' || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'string') {
    throw new AppError(400, `${field} must be a string`);
  }
  return value.trim();
};

const optionalInteger = (record: Record<string, unknown>, field: string): number | undefined => {
  const value = record[field];
  if (typeof value === 'undefined' || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    throw new AppError(400, `${field} must be an integer`);
  }
  return value;
};

const optionalBoolean = (record: Record<string, unknown>, field: string): boolean | undefined => {
  const value = record[field];
  if (typeof value === 'undefined' || value === null || value === '') {
    return undefined;
  }
  if (typeof value !== 'boolean') {
    throw new AppError(400, `${field} must be a boolean`);
  }
  return value;
};

const stringArray = (
  record: Record<string, unknown>,
  field: string,
  required = false,
): string[] => {
  const value = record[field];
  if (typeof value === 'undefined' && !required) {
    return [];
  }
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string' && item.trim())) {
    throw new AppError(400, `${field} must be an array of non-empty strings`);
  }
  if (required && value.length === 0) {
    throw new AppError(400, `${field} must contain at least one value`);
  }
  return value.map((item) => item.trim());
};

const validateAuthor = (record: Record<string, unknown>): EntityPayload => {
  const birthYear = optionalInteger(record, 'birthYear');
  const deathYear = optionalInteger(record, 'deathYear');
  const birthYearIsApproximate = optionalBoolean(record, 'birthYearIsApproximate');
  const deathYearIsApproximate = optionalBoolean(record, 'deathYearIsApproximate');

  if (birthYearIsApproximate === true && typeof birthYear !== 'number') {
    throw new AppError(400, 'birthYearIsApproximate requires birthYear');
  }

  if (deathYearIsApproximate === true && typeof deathYear !== 'number') {
    throw new AppError(400, 'deathYearIsApproximate requires deathYear');
  }

  return {
    firstName: requireString(record, 'firstName', true),
    lastName: requireString(record, 'lastName'),
    alternateNames: stringArray(record, 'alternateNames'),
    ...(typeof birthYear === 'number' ? { birthYear } : {}),
    ...(typeof deathYear === 'number' ? { deathYear } : {}),
    ...(typeof birthYearIsApproximate === 'boolean' ? { birthYearIsApproximate } : {}),
    ...(typeof deathYearIsApproximate === 'boolean' ? { deathYearIsApproximate } : {}),
    ...(optionalString(record, 'nationality')
      ? { nationality: optionalString(record, 'nationality') }
      : {}),
    ...(optionalString(record, 'biography')
      ? { biography: optionalString(record, 'biography') }
      : {}),
    ...(optionalString(record, 'imageUrl') ? { imageUrl: optionalString(record, 'imageUrl') } : {}),
  };
};

const validatePublisher = (record: Record<string, unknown>): EntityPayload => ({
  name: requireString(record, 'name'),
  alternateNames: stringArray(record, 'alternateNames'),
  ...(optionalString(record, 'country') ? { country: optionalString(record, 'country') } : {}),
});

const validateCategory = (record: Record<string, unknown>): EntityPayload => ({
  name: requireString(record, 'name'),
  ...(optionalString(record, 'description')
    ? { description: optionalString(record, 'description') }
    : {}),
});

const validateTag = (record: Record<string, unknown>): EntityPayload => {
  const name = requireString(record, 'name');
  return {
    name,
    normalizedName: name.toLowerCase().replace(/\s+/g, ' '),
  };
};

const validateBook = (record: Record<string, unknown>): EntityPayload => {
  const primaryFormat = requireString(record, 'primaryFormat');
  const publisherId = requireString(record, 'publisherId', true);
  if (!PRIMARY_FORMATS.some((format) => format === primaryFormat)) {
    throw new AppError(400, 'primaryFormat is invalid');
  }

  const originYear = optionalInteger(record, 'originYear');
  return {
    title: requireString(record, 'title'),
    ...(optionalString(record, 'subtitle') ? { subtitle: optionalString(record, 'subtitle') } : {}),
    alternateTitles: stringArray(record, 'alternateTitles'),
    authorIds: stringArray(record, 'authorIds', true),
    publisherId,
    ...(typeof originYear === 'number' ? { originYear } : {}),
    ...(optionalString(record, 'originYearAdditionalContext')
      ? { originYearAdditionalContext: optionalString(record, 'originYearAdditionalContext') }
      : {}),
    primaryFormat,
    secondaryCategoryIds: stringArray(record, 'secondaryCategoryIds'),
    tagIds: stringArray(record, 'tagIds'),
    ...(optionalString(record, 'description')
      ? { description: optionalString(record, 'description') }
      : {}),
    ...(optionalString(record, 'imageUrl') ? { imageUrl: optionalString(record, 'imageUrl') } : {}),
  };
};

export const validateCataloguePayload = (
  resource: CatalogueResource,
  value: unknown,
): EntityPayload => {
  const record = requireRecord(value);
  if (resource === 'authors') return validateAuthor(record);
  if (resource === 'books') return validateBook(record);
  if (resource === 'publishers') return validatePublisher(record);
  if (resource === 'categories') return validateCategory(record);
  return validateTag(record);
};
