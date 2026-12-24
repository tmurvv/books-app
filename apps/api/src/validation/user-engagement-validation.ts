import { AppError } from '../utils/app-error.js';

type UserEngagementPayload = {
  acquisitionStatus: string;
  readingStatus: string;
  currentPage: number;
  totalPages: number;
  dateReadUncertain: boolean;
  dateStarted?: Date;
  dateFinished?: Date;
};

const READING_STATUSES = ['Not Started', 'Reading', 'Paused', 'Finished'] as const;
const ACQUISITION_STATUSES = [
  'Not Yet',
  'Owned',
  'Borrowed',
  'Wishlist',
  'No',
  'Not Interested',
] as const;

const requireRecord = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AppError(400, 'Request body must be an object');
  }

  return value as Record<string, unknown>;
};

const requireStringFromList = (
  record: Record<string, unknown>,
  field: string,
  allowedValues: readonly string[],
): string => {
  const value = record[field];
  if (typeof value !== 'string') {
    throw new AppError(400, `${field} must be a string`);
  }

  if (!allowedValues.includes(value)) {
    throw new AppError(400, `${field} is invalid`);
  }

  return value;
};

const requireNonNegativeInteger = (record: Record<string, unknown>, field: string): number => {
  const value = record[field];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new AppError(400, `${field} must be a non-negative integer`);
  }

  return value;
};

const optionalDate = (record: Record<string, unknown>, field: string): Date | undefined => {
  const value = record[field];
  if (typeof value === 'undefined' || value === null || value === '') {
    return undefined;
  }

  if (typeof value !== 'string') {
    throw new AppError(400, `${field} must be a date string`);
  }

  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) {
    throw new AppError(400, `${field} must be a valid date`);
  }

  return parsedDate;
};

const optionalBoolean = (record: Record<string, unknown>, field: string): boolean | undefined => {
  const value = record[field];
  if (typeof value === 'undefined') {
    return undefined;
  }

  if (typeof value !== 'boolean') {
    throw new AppError(400, `${field} must be a boolean`);
  }

  return value;
};

export const validateUserEngagementPayload = (value: unknown): UserEngagementPayload => {
  const record = requireRecord(value);
  const currentPage = requireNonNegativeInteger(record, 'currentPage');
  const totalPages = requireNonNegativeInteger(record, 'totalPages');
  const dateReadUncertain = optionalBoolean(record, 'dateReadUncertain') ?? false;
  const dateStarted = optionalDate(record, 'dateStarted');
  const dateFinished = optionalDate(record, 'dateFinished');

  if (totalPages > 0 && currentPage > totalPages) {
    throw new AppError(400, 'currentPage cannot be greater than totalPages');
  }

  return {
    acquisitionStatus: requireStringFromList(record, 'acquisitionStatus', ACQUISITION_STATUSES),
    readingStatus: requireStringFromList(record, 'readingStatus', READING_STATUSES),
    currentPage,
    totalPages,
    dateReadUncertain,
    ...(dateStarted ? { dateStarted } : {}),
    ...(dateFinished ? { dateFinished } : {}),
  };
};
