// UUID generation and validation
export const generateId = (): string => {
  return crypto.randomUUID();
};

export const isValidId = (id: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[14][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(id);
};

declare const yearBrand: unique symbol;

export type Year = number & { readonly [yearBrand]: 'Year' };

export const isValidYear = (value: number): value is Year => {
  return Number.isInteger(value);
};

// Global data conventions
export interface BaseDocument {
  _id?: { $oid?: string };
  id: string;
  createdOn: Date;
  updatedOn: Date;
}

// Author types
export interface Author extends BaseDocument {
  firstName: string;
  lastName: string;
  alternateNames: string[];
  birthYear?: Year;
  deathYear?: Year;
  nationality?: string;
  biography?: string;
  imageUrl?: string;
}

// Publisher types
export interface Publisher extends BaseDocument {
  name: string;
  alternateNames: string[];
  country?: string;
}

// Category types
export interface Category extends BaseDocument {
  name: string;
  description?: string;
}

// Primary literary formats (enum)
export const PRIMARY_FORMATS = [
  'Novels and Novellas',
  'Short Stories',
  'Poetry',
  'Drama',
  'Essays & Criticism',
  'Philosophy & Ideas',
  'History',
  'Biography & Memoir',
  'Letters & Speeches',
  'Religion & Mythology',
  'Collections & Anthologies',
] as const;

export type PrimaryFormat = (typeof PRIMARY_FORMATS)[number];

export const isValidPrimaryFormat = (format: string): format is PrimaryFormat => {
  return PRIMARY_FORMATS.includes(format as PrimaryFormat);
};

// Book types
export interface Book extends BaseDocument {
  title: string;
  subtitle?: string;
  alternateTitles: string[];
  authorIds: string[]; // Array of author UUIDs
  publisherId: string; // Publisher UUID
  originYear?: number;
  originYearAdditionalContext?: string;
  primaryFormat: PrimaryFormat;
  secondaryCategoryIds: string[]; // Array of category UUIDs
  tagIds: string[]; // Array of tag UUIDs
  description?: string;
  imageUrl?: string;
}

// User Engagement types
export type AcquisitionStatus = 'Owned' | 'Borrowed' | 'Wishlist' | 'Not Interested' | 'No';
export type ReadingStatus = 'Not Started' | 'Reading' | 'Paused' | 'Finished';

export interface ReadingHistoryEntry {
  event: string;
  date: Date;
  page: number;
}

export interface UserEngagement extends BaseDocument {
  bookId: string; // Book UUID
  acquisitionStatus: AcquisitionStatus;
  readingStatus: ReadingStatus;
  currentPage: number;
  totalPages: number;
  dateReadUncertain?: boolean;
  dateAcquired?: Date;
  dateStarted?: Date;
  dateFinished?: Date;
  readingHistory: ReadingHistoryEntry[];
}

// AI Interaction types
export interface PageRange {
  from: number;
  to: number;
}

export interface AIInteraction extends BaseDocument {
  userEngagementId: string; // UserEngagement UUID
  interactionType: string;
  title: string;
  summary: string;
  pageRange?: PageRange;
  content?: string;
  tagIds: string[]; // Array of tag UUIDs
}

// Tag types
export interface Tag extends BaseDocument {
  name: string;
  normalizedName: string;
}

// Blog types (schema to be defined)
export interface Blog extends BaseDocument {
  title: string;
  content: string;
  bookId?: string; // Optional reference to Book UUID
  tagIds: string[]; // Array of tag UUIDs
}
