import { randomUUID } from 'node:crypto';
import { getDatabase } from '../database/connection.js';
import { AppError } from '../utils/app-error.js';
import { validateUserEngagementPayload } from '../validation/user-engagement-validation.js';

type UserEngagementDocument = {
  id: string;
  bookId: string;
  acquisitionStatus: string;
  readingStatus: string;
  currentPage: number;
  totalPages: number;
  dateReadUncertain: boolean;
  dateStarted?: Date | null;
  dateFinished?: Date | null;
  createdOn: Date;
  updatedOn: Date;
};

const userEngagementCollection = () => {
  return getDatabase().collection<UserEngagementDocument>('userEngagement');
};

const booksCollection = () => {
  return getDatabase().collection<{ id: string }>('books');
};

const ensureBookExists = async (bookId: string): Promise<void> => {
  const book = await booksCollection().findOne({ id: bookId }, { projection: { _id: 0, id: 1 } });
  if (!book) {
    throw new AppError(404, 'Book not found');
  }
};

export const getUserEngagementByBookId = async (
  bookId: string,
): Promise<UserEngagementDocument | null> => {
  await ensureBookExists(bookId);
  return userEngagementCollection().findOne({ bookId }, { projection: { _id: 0 } });
};

export const listUserEngagement = async (): Promise<UserEngagementDocument[]> => {
  return userEngagementCollection()
    .find({}, { projection: { _id: 0 } })
    .toArray();
};

export const upsertUserEngagementByBookId = async (
  bookId: string,
  value: unknown,
): Promise<UserEngagementDocument> => {
  await ensureBookExists(bookId);
  const payload = validateUserEngagementPayload(value);
  const existing = await userEngagementCollection().findOne(
    { bookId },
    { projection: { _id: 0, id: 1, createdOn: 1 } },
  );
  const now = new Date();
  const document: UserEngagementDocument = {
    id: existing?.id ?? randomUUID(),
    bookId,
    acquisitionStatus: payload.acquisitionStatus,
    readingStatus: payload.readingStatus,
    currentPage: payload.currentPage,
    totalPages: payload.totalPages,
    dateReadUncertain: payload.dateReadUncertain,
    ...(payload.dateReadUncertain
      ? { dateStarted: null, dateFinished: null }
      : {
          ...(payload.dateStarted ? { dateStarted: payload.dateStarted } : {}),
          ...(payload.dateFinished ? { dateFinished: payload.dateFinished } : {}),
        }),
    createdOn: existing?.createdOn ?? now,
    updatedOn: now,
  };

  await userEngagementCollection().replaceOne({ bookId }, document, { upsert: true });

  return document;
};
