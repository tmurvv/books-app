import type { CatalogueDocument } from '../models/catalogue.js';

const SEARCH_FIELDS = ['title', 'subtitle', 'description'] as const;
const MIN_FUZZY_SCORE = 0.72;
const MAX_RESULTS = 50;

const normalizeText = (value: string): string => {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
};

const tokenize = (value: string): string[] => {
  return normalizeText(value)
    .split(' ')
    .filter((token) => token.length > 0);
};

const levenshteinDistance = (leftValue: string, rightValue: string): number => {
  const leftLength = leftValue.length;
  const rightLength = rightValue.length;

  if (leftLength === 0) {
    return rightLength;
  }

  if (rightLength === 0) {
    return leftLength;
  }

  const matrix: number[][] = Array.from({ length: leftLength + 1 }, (_unused, rowIndex) => {
    return Array.from({ length: rightLength + 1 }, (_unusedInner, columnIndex) => {
      if (rowIndex === 0) {
        return columnIndex;
      }

      if (columnIndex === 0) {
        return rowIndex;
      }

      return 0;
    });
  });

  for (let rowIndex = 1; rowIndex <= leftLength; rowIndex += 1) {
    for (let columnIndex = 1; columnIndex <= rightLength; columnIndex += 1) {
      const substitutionCost = leftValue[rowIndex - 1] === rightValue[columnIndex - 1] ? 0 : 1;
      matrix[rowIndex][columnIndex] = Math.min(
        matrix[rowIndex - 1][columnIndex] + 1,
        matrix[rowIndex][columnIndex - 1] + 1,
        matrix[rowIndex - 1][columnIndex - 1] + substitutionCost,
      );
    }
  }

  return matrix[leftLength][rightLength];
};

const similarityScore = (leftValue: string, rightValue: string): number => {
  if (!leftValue || !rightValue) {
    return 0;
  }

  if (leftValue === rightValue) {
    return 1;
  }

  const maxLength = Math.max(leftValue.length, rightValue.length);
  if (maxLength === 0) {
    return 0;
  }

  const distance = levenshteinDistance(leftValue, rightValue);
  return 1 - distance / maxLength;
};

const buildCandidates = (fieldValue: string, tokenCount: number): string[] => {
  const normalizedFieldValue = normalizeText(fieldValue);
  if (!normalizedFieldValue) {
    return [];
  }

  const tokens = normalizedFieldValue.split(' ');
  const candidates = new Set<string>([normalizedFieldValue, ...tokens]);

  if (tokenCount > 1 && tokens.length >= tokenCount) {
    for (let index = 0; index <= tokens.length - tokenCount; index += 1) {
      candidates.add(tokens.slice(index, index + tokenCount).join(' '));
    }
  }

  return Array.from(candidates);
};

const getFieldValue = (book: CatalogueDocument, field: (typeof SEARCH_FIELDS)[number]): string => {
  const value = book[field];
  return typeof value === 'string' ? value : '';
};

const getBookFuzzyScore = (
  book: CatalogueDocument,
  normalizedQuery: string,
  queryTokens: string[],
): number => {
  let highestScore = 0;

  for (const field of SEARCH_FIELDS) {
    const rawFieldValue = getFieldValue(book, field);
    if (!rawFieldValue) {
      continue;
    }

    const normalizedFieldValue = normalizeText(rawFieldValue);
    if (!normalizedFieldValue) {
      continue;
    }

    if (normalizedFieldValue.includes(normalizedQuery)) {
      return 1;
    }

    const candidates = buildCandidates(rawFieldValue, queryTokens.length);
    for (const candidate of candidates) {
      const score = similarityScore(normalizedQuery, candidate);
      if (score > highestScore) {
        highestScore = score;
      }
    }
  }

  return highestScore;
};

export const getFuzzyMatchedBooks = (
  books: CatalogueDocument[],
  search: string,
): CatalogueDocument[] => {
  const normalizedQuery = normalizeText(search);
  if (!normalizedQuery) {
    return [];
  }

  const queryTokens = tokenize(search);
  const scoredBooks = books
    .map((book) => ({
      book,
      score: getBookFuzzyScore(book, normalizedQuery, queryTokens),
    }))
    .filter((entry) => entry.score >= MIN_FUZZY_SCORE)
    .sort((leftEntry, rightEntry) => rightEntry.score - leftEntry.score)
    .slice(0, MAX_RESULTS);

  return scoredBooks.map((entry) => entry.book);
};
