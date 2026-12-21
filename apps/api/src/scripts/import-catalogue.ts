import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { connectDatabase, closeDatabase } from '../database/connection.js';
import { normalizeWhitespace, parseCsvRecords } from '../utils/csv.js';

type PrimaryFormat =
  | 'Fiction'
  | 'Poetry'
  | 'Drama'
  | 'Essays & Criticism'
  | 'Philosophy & Ideas'
  | 'History'
  | 'Biography & Memoir'
  | 'Letters & Speeches'
  | 'Religion & Mythology'
  | 'Collections & Anthologies';

type CsvRow = {
  onlinePubDate: string;
  printPubYear: string;
  printIsbn: string;
  onlineIsbn: string;
  title: string;
  edition: string;
  authors: string;
  link: string;
  doi: string;
};

type ImportOptions = {
  dryRun: boolean;
  limit: number | null;
  csvPath: string | null;
  enrichSource: 'none' | 'open-library';
  rows: number[] | null;
  showDocuments: boolean;
};

type AuthorDocument = {
  id: string;
  firstName: string;
  lastName: string;
  alternateNames: string[];
  createdOn: Date;
  updatedOn: Date;
};

type PublisherDocument = {
  id: string;
  name: string;
  alternateNames: string[];
  country: string;
  createdOn: Date;
  updatedOn: Date;
};

type CategoryDocument = {
  id: string;
  name: string;
  description: string | null;
  createdOn: Date;
  updatedOn: Date;
};

type BookDocument = {
  id: string;
  title: string;
  subtitle: string | null;
  alternateTitles: string[];
  authorIds: string[];
  publisherId: string;
  originYear?: number;
  originYearAdditionalContext?: string;
  primaryFormat: PrimaryFormat;
  secondaryCategoryIds: string[];
  description: string | null;
  createdOn: Date;
  updatedOn: Date;
};

type ResolvedRow = {
  rowNumber: number;
  row: CsvRow;
  normalizedTitle: string;
  canonicalAuthors: string[];
  dedupeKey: string;
  primaryFormat: PrimaryFormat | null;
  secondaryCategoryNames: string[];
  reviewReasons: string[];
  originYear: number | null;
  originYearAdditionalContext: string | null;
};

type OpenLibrarySubject = {
  name?: string;
};

type OpenLibraryBookData = {
  subjects?: OpenLibrarySubject[];
  subject_places?: OpenLibrarySubject[];
  subject_times?: OpenLibrarySubject[];
};

type OpenLibrarySearchDocument = {
  first_publish_year?: number;
  subject?: string[];
};

type OpenLibrarySearchResponse = {
  docs?: OpenLibrarySearchDocument[];
};

type RunSummary = {
  rowsRead: number;
  rowsProcessed: number;
  invalidRows: number;
  duplicatesInCsv: number;
  authorsCreated: number;
  booksCreated: number;
  booksUpdated: number;
  booksSkipped: number;
  categoriesCreated: number;
  reviewRequired: number;
  errors: number;
};

type PrimaryFormatRule = {
  format: PrimaryFormat;
  patterns: RegExp[];
};

type CategoryRule = {
  category: string;
  patterns: RegExp[];
};

const CSV_PATH_CANDIDATES = [
  path.resolve(process.cwd(), '../../scripts/import-catalogue/OWC-Title-List-Oct26.csv'),
  path.resolve(process.cwd(), 'scripts/import-catalogue/OWC-Title-List-Oct26.csv'),
];

const PUBLISHER_NAME = "Oxford World's Classics";

const INITIAL_SECONDARY_CATEGORIES = [
  'British & Irish Literature',
  'American Literature',
  'European Literature',
  'World Literature',
  'Classical Literature',
  'Political & Social Thought',
  'Science & Natural History',
  'Travel & Exploration',
  'Religion & Spirituality',
  'Russian Literature',
] as const;

const FORCE_SINGLE_AUTHOR = new Set(['Wells, H. G.']);

const AUTHOR_ALIASES = new Map<string, string>([
  ['Wells, H. G.', 'H. G. Wells'],
  ['D.H. Lawrence', 'D. H. Lawrence'],
  ['D. H. Lawrence', 'D. H. Lawrence'],
  ['Rider Haggard', 'H. Rider Haggard'],
  ['Rumi', 'Jalal al-Din Rumi'],
]);

const PRIMARY_FORMAT_RULES: PrimaryFormatRule[] = [
  { format: 'Poetry', patterns: [/\bpoems?\b/i, /\bpoetry\b/i] },
  { format: 'Drama', patterns: [/\bplays?\b/i, /\btraged(?:y|ies)\b/i, /\bcomedy\b/i] },
  { format: 'Letters & Speeches', patterns: [/\bletters?\b/i, /\bspeeches?\b/i, /\borations?\b/i] },
  {
    format: 'Biography & Memoir',
    patterns: [/\bautobiograph/i, /\bmemoirs?\b/i, /\blife of\b/i, /\bconfessions\b/i],
  },
  {
    format: 'Religion & Mythology',
    patterns: [/\breligion\b/i, /\bmyth(?:ology)?\b/i, /\bspiritual/i, /\bmartyrs?\b/i],
  },
  {
    format: 'Philosophy & Ideas',
    patterns: [
      /\bphilosophy|philosophical\b/i,
      /\btreatise\b/i,
      /\bdiscourse\b/i,
      /\bmanifesto\b/i,
      /\bgovernment\b/i,
      /\bunderstanding\b/i,
    ],
  },
  {
    format: 'History',
    patterns: [/\bhistory\b/i, /\bchronicle\b/i, /\brevolution\b/i, /\bwar\b/i],
  },
  { format: 'Essays & Criticism', patterns: [/\bessays?\b/i, /\bcriticism\b/i, /\bwritings?\b/i] },
  {
    format: 'Collections & Anthologies',
    patterns: [/\banthology\b/i, /\bselected\b/i, /\bcollected\b/i],
  },
];

const SECONDARY_CATEGORY_RULES: CategoryRule[] = [
  {
    category: 'Political & Social Thought',
    patterns: [/\bmanifesto\b/i, /\bgovernment\b/i, /\bpolitical\b/i, /\butilitarianism\b/i],
  },
  {
    category: 'Science & Natural History',
    patterns: [/\borigin of species\b/i, /\bevolution\b/i, /\bnatural history\b/i],
  },
  {
    category: 'Travel & Exploration',
    patterns: [/\btravel\b/i, /\bjourney\b/i, /\bvoyage\b/i, /\bexpedition\b/i],
  },
  {
    category: 'Religion & Spirituality',
    patterns: [/\breligion\b/i, /\bmartyrs?\b/i, /\bspiritual/i, /\bsaints?\b/i],
  },
  {
    category: 'Russian Literature',
    patterns: [/\bdostoevsky\b/i, /\btolstoy\b/i, /\bgogol\b/i, /\bturgenev\b/i],
  },
];

const MANUAL_CLASSIFICATION_OVERRIDES = new Map<
  string,
  { primaryFormat: PrimaryFormat; categories: string[] }
>([
  [
    'the communist manifesto::friedrich engels|karl marx',
    { primaryFormat: 'Philosophy & Ideas', categories: ['Political & Social Thought'] },
  ],
  [
    'on liberty, utilitarianism and other essays::john stuart mill',
    { primaryFormat: 'Philosophy & Ideas', categories: ['Political & Social Thought'] },
  ],
  [
    'on the origin of species::charles darwin',
    { primaryFormat: 'History', categories: ['Science & Natural History'] },
  ],
]);

const normalizeTitleForKey = (value: string): string => {
  return normalizeWhitespace(value).toLowerCase();
};

const normalizeAuthorForKey = (value: string): string => {
  return normalizeWhitespace(value).toLowerCase();
};

const splitAuthorName = (name: string): { firstName: string; lastName: string } => {
  const nameParts = normalizeWhitespace(name).split(' ');

  if (nameParts.length === 1) {
    return { firstName: '', lastName: nameParts[0] };
  }

  return {
    firstName: nameParts.slice(0, -1).join(' '),
    lastName: nameParts[nameParts.length - 1],
  };
};

const formatAuthorName = (author: Pick<AuthorDocument, 'firstName' | 'lastName'>): string => {
  return normalizeWhitespace(`${author.firstName} ${author.lastName}`);
};

const formatReference = (id: string, name: string | undefined): string => {
  return name ? `${id} (${name})` : id;
};

const parseArgs = (argv: string[]): ImportOptions => {
  const parsed = argv.reduce<ImportOptions>(
    (accumulator, token) => {
      if (token === '--write') {
        accumulator.dryRun = false;
        return accumulator;
      }

      if (token === '--dry-run') {
        accumulator.dryRun = true;
        return accumulator;
      }

      if (token.startsWith('--limit=')) {
        const maybeLimit = Number.parseInt(token.slice('--limit='.length), 10);
        if (Number.isFinite(maybeLimit) && maybeLimit > 0) {
          accumulator.limit = maybeLimit;
        }
        return accumulator;
      }

      if (token.startsWith('--csv=')) {
        accumulator.csvPath = token.slice('--csv='.length);
        return accumulator;
      }

      if (token.startsWith('--enrich=')) {
        const enrichValue = token.slice('--enrich='.length);
        accumulator.enrichSource = enrichValue === 'open-library' ? 'open-library' : 'none';
        return accumulator;
      }

      if (token.startsWith('--rows=')) {
        const rowNumbers = token
          .slice('--rows='.length)
          .split(',')
          .map((value) => Number.parseInt(value.trim(), 10))
          .filter((value) => Number.isFinite(value) && value >= 2);
        accumulator.rows = rowNumbers.length > 0 ? rowNumbers : null;
        return accumulator;
      }

      if (token === '--show-documents') {
        accumulator.showDocuments = true;
        return accumulator;
      }

      return accumulator;
    },
    {
      dryRun: true,
      limit: null,
      csvPath: null,
      enrichSource: 'none',
      rows: null,
      showDocuments: false,
    },
  );

  return parsed;
};

const resolveCsvPath = (requestedPath: string | null): string => {
  const resolvedRequestedPath = requestedPath ? path.resolve(process.cwd(), requestedPath) : null;

  if (resolvedRequestedPath && existsSync(resolvedRequestedPath)) {
    return resolvedRequestedPath;
  }

  const discoveredPath = CSV_PATH_CANDIDATES.find((candidate) => existsSync(candidate));
  if (!discoveredPath) {
    throw new Error(
      'CSV file not found. Use --csv=... or place it in scripts/import-catalogue/OWC-Title-List-Oct26.csv',
    );
  }

  return discoveredPath;
};

const parseCsvRows = (rawCsv: string): CsvRow[] => {
  const records = parseCsvRecords(rawCsv);
  const dataRows = records.slice(1);

  return dataRows.map((values) => {
    return {
      onlinePubDate: normalizeWhitespace(values[0] ?? ''),
      printPubYear: normalizeWhitespace(values[1] ?? ''),
      printIsbn: normalizeWhitespace(values[2] ?? ''),
      onlineIsbn: normalizeWhitespace(values[3] ?? ''),
      title: normalizeWhitespace(values[4] ?? ''),
      edition: normalizeWhitespace(values[5] ?? ''),
      authors: normalizeWhitespace(values[6] ?? ''),
      link: normalizeWhitespace(values[7] ?? ''),
      doi: normalizeWhitespace(values[8] ?? ''),
    };
  });
};

const isLikelySingleInvertedName = (authorValue: string): boolean => {
  const tokens = authorValue.split(',').map((token) => normalizeWhitespace(token));
  if (tokens.length !== 2) {
    return false;
  }

  const left = tokens[0];
  const right = tokens[1];
  const leftIsLikelySurname = left.split(' ').length <= 2;
  const rightIsInitials = /^(?:[A-Z]\.\s*){1,4}$/.test(right);
  return leftIsLikelySurname && rightIsInitials;
};

const splitAuthorString = (authorValue: string): string[] => {
  const normalizedAuthorValue = normalizeWhitespace(authorValue);
  if (!normalizedAuthorValue) {
    return [];
  }

  if (
    FORCE_SINGLE_AUTHOR.has(normalizedAuthorValue) ||
    isLikelySingleInvertedName(normalizedAuthorValue)
  ) {
    return [normalizedAuthorValue];
  }

  const semicolonSplit = normalizedAuthorValue
    .split(';')
    .map((token) => normalizeWhitespace(token))
    .filter(Boolean);
  const andSplit = semicolonSplit.flatMap((token) =>
    token
      .split(/\s+and\s+/i)
      .map((part) => normalizeWhitespace(part))
      .filter(Boolean),
  );

  const commaSplit = andSplit.flatMap((token) => {
    if (!token.includes(',')) {
      return [token];
    }

    return token
      .split(',')
      .map((part) => normalizeWhitespace(part))
      .filter(Boolean);
  });

  return commaSplit;
};

const canonicalizeAuthor = (author: string): string => {
  const normalizedAuthor = normalizeWhitespace(author);
  const alias = AUTHOR_ALIASES.get(normalizedAuthor);
  if (alias) {
    return alias;
  }

  if (isLikelySingleInvertedName(normalizedAuthor)) {
    const tokens = normalizedAuthor.split(',').map((token) => normalizeWhitespace(token));
    return `${tokens[1]} ${tokens[0]}`;
  }

  return normalizedAuthor;
};

const buildDedupeKey = (title: string, canonicalAuthors: string[]): string => {
  const authorKey = [...canonicalAuthors]
    .map((author) => normalizeAuthorForKey(author))
    .sort((left, right) => left.localeCompare(right))
    .join('|');
  return `${normalizeTitleForKey(title)}::${authorKey}`;
};

const classifyPrimaryFormat = (title: string): PrimaryFormat | null => {
  const matchedRule = PRIMARY_FORMAT_RULES.find((rule) =>
    rule.patterns.some((pattern) => pattern.test(title)),
  );
  return matchedRule ? matchedRule.format : null;
};

const classifySecondaryCategories = (title: string, canonicalAuthors: string[]): string[] => {
  const haystack = `${title} ${canonicalAuthors.join(' ')}`;
  const matchedCategories = SECONDARY_CATEGORY_RULES.filter((rule) =>
    rule.patterns.some((pattern) => pattern.test(haystack)),
  ).map((rule) => rule.category);
  return [...new Set(matchedCategories)];
};

const evaluateReviewReasons = (input: {
  canonicalAuthors: string[];
  primaryFormat: PrimaryFormat | null;
  secondaryCategoryNames: string[];
}): string[] => {
  return [
    ...(input.canonicalAuthors.length === 0 ? ['No parseable authors'] : []),
    ...(input.primaryFormat === null ? ['Primary format could not be classified'] : []),
    ...(input.secondaryCategoryNames.length === 0 ? ['No secondary category match'] : []),
  ];
};

const inferPrimaryFormatFromSubjects = (subjects: string[]): PrimaryFormat | null => {
  const signals: Array<{ format: PrimaryFormat; patterns: RegExp[] }> = [
    { format: 'Fiction', patterns: [/\bfiction\b/, /\bnovels?\b/, /\bstories\b/] },
    { format: 'Poetry', patterns: [/\bpoetry\b/, /\bpoems?\b/] },
    { format: 'Drama', patterns: [/\bdrama\b/, /\bplays?\b/, /\btheatre\b/] },
    { format: 'Essays & Criticism', patterns: [/\bessays?\b/, /\bliterary criticism\b/] },
    {
      format: 'Philosophy & Ideas',
      patterns: [/\bphilosophy\b/, /\bphilosophical\b/, /\bethics\b/],
    },
    { format: 'History', patterns: [/\bhistory\b/, /\bhistorical studies\b/] },
    { format: 'Biography & Memoir', patterns: [/\bbiograph/, /\bautobiograph/, /\bmemoirs?\b/] },
    { format: 'Letters & Speeches', patterns: [/\bletters?\b/, /\bspeeches?\b/, /\borations?\b/] },
    {
      format: 'Religion & Mythology',
      patterns: [/\breligious literature\b/, /\bmythology\b/, /\bsacred books?\b/],
    },
    { format: 'Collections & Anthologies', patterns: [/\bantholog/, /\bcollected works\b/] },
  ];

  const rankedSignals = signals
    .map((signal) => ({
      format: signal.format,
      score: subjects.filter((subject) => signal.patterns.some((pattern) => pattern.test(subject)))
        .length,
    }))
    .filter((signal) => signal.score > 0)
    .sort((left, right) => right.score - left.score);

  return rankedSignals[0]?.format ?? null;
};

const inferCategoriesFromSubjects = (subjects: string[]): string[] => {
  const categorySignals: Array<{ category: string; patterns: RegExp[] }> = [
    {
      category: 'British & Irish Literature',
      patterns: [
        /\bbritish and irish (?:fiction|literature)\b/,
        /\benglish literature\b/,
        /\bengland(?:,| )/,
        /\bgreat britain(?:,| )/,
        /\birish (?:fiction|literature)\b/,
      ],
    },
    {
      category: 'American Literature',
      patterns: [/\bamerican (?:fiction|literature)\b/, /\bunited states, fiction\b/],
    },
    {
      category: 'European Literature',
      patterns: [
        /\bcontinental european fiction\b/,
        /\b(?:french|german|italian|spanish|portuguese|polish|austrian|dutch|belgian) (?:fiction|literature)\b/,
      ],
    },
    {
      category: 'World Literature',
      patterns: [/\bworld literature\b/],
    },
    {
      category: 'Classical Literature',
      patterns: [/\bclassical literature\b/, /\b(?:greek|latin|roman) literature\b/],
    },
    {
      category: 'Political & Social Thought',
      patterns: [
        /\bpolitical philosophy\b/,
        /\bpolitical science\b/,
        /\bsocial and political thought\b/,
      ],
    },
    {
      category: 'Science & Natural History',
      patterns: [/\bnatural history\b/, /\bscientific literature\b/, /\bevolutionary theory\b/],
    },
    {
      category: 'Travel & Exploration',
      patterns: [/\btravel writing\b/, /\bvoyages and travels\b/, /\bexploration literature\b/],
    },
    {
      category: 'Religion & Spirituality',
      patterns: [/\breligious literature\b/, /\bsacred books?\b/, /\btheology\b/],
    },
    {
      category: 'Russian Literature',
      patterns: [/\brussian (?:fiction|literature)\b/],
    },
  ];

  return categorySignals
    .filter((signal) =>
      subjects.some((subject) => signal.patterns.some((pattern) => pattern.test(subject))),
    )
    .map((signal) => signal.category);
};

const resolveEnrichedCategories = (
  manualCategories: string[] | undefined,
  inferredCategories: string[],
  fallbackCategories: string[],
): string[] => {
  if (manualCategories) {
    return manualCategories;
  }

  if (inferredCategories.length > 0) {
    return inferredCategories;
  }

  if (fallbackCategories.length > 0) {
    return fallbackCategories;
  }

  return ['World Literature'];
};

const fetchOpenLibraryByIsbn = async (
  isbn: string,
  cache: Map<string, OpenLibraryBookData | null>,
): Promise<OpenLibraryBookData | null> => {
  const cleanIsbn = normalizeWhitespace(isbn);
  if (!cleanIsbn) {
    return null;
  }

  const cached = cache.get(cleanIsbn);
  if (typeof cached !== 'undefined') {
    return cached;
  }

  const endpoint = `https://openlibrary.org/api/books?bibkeys=ISBN:${encodeURIComponent(
    cleanIsbn,
  )}&format=json&jscmd=data`;

  const response = await fetch(endpoint);
  if (!response.ok) {
    cache.set(cleanIsbn, null);
    return null;
  }

  const payload = (await response.json()) as Record<string, OpenLibraryBookData>;
  const data = payload[`ISBN:${cleanIsbn}`] ?? null;
  cache.set(cleanIsbn, data);
  return data;
};

const fetchOpenLibrarySearchData = async (
  isbn: string,
  cache: Map<string, OpenLibrarySearchDocument | null>,
): Promise<OpenLibrarySearchDocument | null> => {
  const cleanIsbn = normalizeWhitespace(isbn);
  if (!cleanIsbn) {
    return null;
  }

  const cached = cache.get(cleanIsbn);
  if (typeof cached !== 'undefined') {
    return cached;
  }

  const endpoint = `https://openlibrary.org/search.json?q=isbn:${encodeURIComponent(
    cleanIsbn,
  )}&fields=first_publish_year,subject&limit=1`;
  const response = await fetch(endpoint);
  if (!response.ok) {
    cache.set(cleanIsbn, null);
    return null;
  }

  const payload = (await response.json()) as OpenLibrarySearchResponse;
  const data = payload.docs?.[0] ?? null;
  cache.set(cleanIsbn, data);
  return data;
};

const enrichRowFromOpenLibrary = async (
  resolvedRow: ResolvedRow,
  isbnCache: Map<string, OpenLibraryBookData | null>,
  searchCache: Map<string, OpenLibrarySearchDocument | null>,
): Promise<ResolvedRow> => {
  const dataByPrintIsbn = await fetchOpenLibraryByIsbn(resolvedRow.row.printIsbn, isbnCache);
  const dataByOnlineIsbn = dataByPrintIsbn
    ? null
    : await fetchOpenLibraryByIsbn(resolvedRow.row.onlineIsbn, isbnCache);
  const data = dataByPrintIsbn ?? dataByOnlineIsbn;
  const searchDataByPrintIsbn = await fetchOpenLibrarySearchData(
    resolvedRow.row.printIsbn,
    searchCache,
  );
  const searchDataByOnlineIsbn =
    searchDataByPrintIsbn === null
      ? await fetchOpenLibrarySearchData(resolvedRow.row.onlineIsbn, searchCache)
      : null;
  const searchData = searchDataByPrintIsbn ?? searchDataByOnlineIsbn;
  const originYear = searchData?.first_publish_year ?? null;

  const subjectNames = [
    ...(data?.subjects ?? []).map((subject) =>
      normalizeWhitespace(subject.name ?? '').toLowerCase(),
    ),
    ...(data?.subject_places ?? []).map((subject) =>
      normalizeWhitespace(subject.name ?? '').toLowerCase(),
    ),
    ...(data?.subject_times ?? []).map((subject) =>
      normalizeWhitespace(subject.name ?? '').toLowerCase(),
    ),
    ...(searchData?.subject ?? []).map((subject) => normalizeWhitespace(subject).toLowerCase()),
  ].filter(Boolean);

  const manualOverride = MANUAL_CLASSIFICATION_OVERRIDES.get(resolvedRow.dedupeKey);
  const inferredCategories = inferCategoriesFromSubjects(subjectNames);
  const primaryFormat =
    manualOverride?.primaryFormat ??
    inferPrimaryFormatFromSubjects(subjectNames) ??
    resolvedRow.primaryFormat ??
    'Fiction';
  const mergedCategories = resolveEnrichedCategories(
    manualOverride?.categories,
    inferredCategories,
    resolvedRow.secondaryCategoryNames,
  );
  const reviewReasons = evaluateReviewReasons({
    canonicalAuthors: resolvedRow.canonicalAuthors,
    primaryFormat,
    secondaryCategoryNames: mergedCategories,
  });

  return {
    ...resolvedRow,
    primaryFormat,
    secondaryCategoryNames: mergedCategories,
    reviewReasons,
    originYear,
    originYearAdditionalContext: null,
  };
};

const resolveRow = (row: CsvRow, rowNumber: number): ResolvedRow => {
  const canonicalAuthors = splitAuthorString(row.authors)
    .map((author) => canonicalizeAuthor(author))
    .filter(Boolean);
  const dedupeKey = buildDedupeKey(row.title, canonicalAuthors);
  const override = MANUAL_CLASSIFICATION_OVERRIDES.get(dedupeKey);
  const derivedPrimaryFormat = classifyPrimaryFormat(row.title);
  const derivedCategories = classifySecondaryCategories(row.title, canonicalAuthors);
  const primaryFormat = override ? override.primaryFormat : derivedPrimaryFormat;
  const secondaryCategoryNames = override ? override.categories : derivedCategories;

  const reviewReasons = evaluateReviewReasons({
    canonicalAuthors,
    primaryFormat,
    secondaryCategoryNames,
  });

  return {
    rowNumber,
    row,
    normalizedTitle: normalizeWhitespace(row.title),
    canonicalAuthors,
    dedupeKey,
    primaryFormat,
    secondaryCategoryNames,
    reviewReasons,
    originYear: null,
    originYearAdditionalContext: null,
  };
};

const buildInitialSummary = (): RunSummary => ({
  rowsRead: 0,
  rowsProcessed: 0,
  invalidRows: 0,
  duplicatesInCsv: 0,
  authorsCreated: 0,
  booksCreated: 0,
  booksUpdated: 0,
  booksSkipped: 0,
  categoriesCreated: 0,
  reviewRequired: 0,
  errors: 0,
});

const main = async (): Promise<void> => {
  const options = parseArgs(process.argv.slice(2));
  const csvPath = resolveCsvPath(options.csvPath);
  const rawCsv = await readFile(csvPath, 'utf8');
  const parsedRows = parseCsvRows(rawCsv);
  const rowsWithNumbers = parsedRows.map((row, index) => ({ row, rowNumber: index + 2 }));
  const selectedRows = options.rows
    ? rowsWithNumbers.filter((item) => options.rows?.includes(item.rowNumber))
    : options.limit
      ? rowsWithNumbers.slice(0, options.limit)
      : rowsWithNumbers;

  const now = new Date();
  const summary = buildInitialSummary();
  summary.rowsRead = selectedRows.length;

  const resolvedRows = selectedRows.map((item) => resolveRow(item.row, item.rowNumber));
  const openLibraryCache = new Map<string, OpenLibraryBookData | null>();
  const openLibrarySearchCache = new Map<string, OpenLibrarySearchDocument | null>();
  const duplicateGroups = resolvedRows.reduce<Map<string, number[]>>((accumulator, row) => {
    const existing = accumulator.get(row.dedupeKey) ?? [];
    accumulator.set(row.dedupeKey, [...existing, row.rowNumber]);
    return accumulator;
  }, new Map<string, number[]>());

  const duplicateRows = [...duplicateGroups.values()].filter((rowNumbers) => rowNumbers.length > 1);
  summary.duplicatesInCsv = duplicateRows.length;

  const db = await connectDatabase();

  const existingAuthors = await db
    .collection<AuthorDocument>('authors')
    .find({}, { projection: { id: 1, firstName: 1, lastName: 1 } })
    .toArray();
  const authorKeyToId = existingAuthors.reduce<Map<string, string>>((accumulator, author) => {
    accumulator.set(normalizeAuthorForKey(formatAuthorName(author)), author.id);
    return accumulator;
  }, new Map<string, string>());

  const existingPublisher = await db
    .collection<PublisherDocument>('publishers')
    .findOne({ name: PUBLISHER_NAME }, { projection: { id: 1 } });

  const publisherId = existingPublisher?.id ?? randomUUID();

  if (!existingPublisher && options.dryRun) {
    console.log(`[dry-run] would create publisher: ${PUBLISHER_NAME}`);
  }

  if (!existingPublisher && !options.dryRun) {
    await db.collection<PublisherDocument>('publishers').insertOne({
      id: publisherId,
      name: PUBLISHER_NAME,
      alternateNames: [],
      country: 'United Kingdom',
      createdOn: now,
      updatedOn: now,
    });
    console.log(`created publisher: ${PUBLISHER_NAME}`);
  }

  const existingCategories = await db
    .collection<CategoryDocument>('categories')
    .find({}, { projection: { id: 1, name: 1 } })
    .toArray();
  const categoryNameToId = existingCategories.reduce<Map<string, string>>(
    (accumulator, category) => {
      accumulator.set(category.name, category.id);
      return accumulator;
    },
    new Map<string, string>(),
  );

  for (const categoryName of INITIAL_SECONDARY_CATEGORIES) {
    if (categoryNameToId.has(categoryName)) {
      continue;
    }

    summary.categoriesCreated += 1;
    const categoryId = randomUUID();
    categoryNameToId.set(categoryName, categoryId);

    if (options.dryRun) {
      console.log(`[dry-run] would create category: ${categoryName}`);
      continue;
    }

    await db.collection<CategoryDocument>('categories').insertOne({
      id: categoryId,
      name: categoryName,
      description: null,
      createdOn: now,
      updatedOn: now,
    });
    console.log(`created category: ${categoryName}`);
  }

  const existingBooks = await db
    .collection<BookDocument>('books')
    .find({}, { projection: { id: 1, title: 1, authorIds: 1 } })
    .toArray();

  const authorIdToName = existingAuthors.reduce<Map<string, string>>((accumulator, author) => {
    accumulator.set(author.id, formatAuthorName(author));
    return accumulator;
  }, new Map<string, string>());

  const existingBookKeyToId = existingBooks.reduce<Map<string, string>>((accumulator, book) => {
    const bookAuthorNames = book.authorIds
      .map((authorId) => authorIdToName.get(authorId))
      .filter((authorName): authorName is string => Boolean(authorName));
    const bookKey = buildDedupeKey(book.title, bookAuthorNames);
    accumulator.set(bookKey, book.id);
    return accumulator;
  }, new Map<string, string>());

  for (const initialRow of resolvedRows) {
    const resolvedRow =
      options.enrichSource === 'open-library'
        ? await enrichRowFromOpenLibrary(initialRow, openLibraryCache, openLibrarySearchCache)
        : initialRow;

    if (!resolvedRow.normalizedTitle || !resolvedRow.row.authors) {
      summary.invalidRows += 1;
      summary.errors += 1;
      summary.booksSkipped += 1;
      console.log(`row ${resolvedRow.rowNumber}: invalid required title or authors`);
      continue;
    }

    if (resolvedRow.reviewReasons.length > 0) {
      summary.reviewRequired += 1;
      summary.booksSkipped += 1;
      console.log(
        `row ${resolvedRow.rowNumber}: review required - ${resolvedRow.reviewReasons.join('; ')}`,
      );
      continue;
    }

    const authorIds: string[] = [];
    for (const canonicalAuthor of resolvedRow.canonicalAuthors) {
      const authorKey = normalizeAuthorForKey(canonicalAuthor);
      const existingAuthorId = authorKeyToId.get(authorKey);
      if (existingAuthorId) {
        authorIds.push(existingAuthorId);
        continue;
      }

      const createdAuthorId = randomUUID();
      const authorName = splitAuthorName(canonicalAuthor);
      authorKeyToId.set(authorKey, createdAuthorId);
      authorIdToName.set(createdAuthorId, canonicalAuthor);
      summary.authorsCreated += 1;

      if (!options.dryRun) {
        await db.collection<AuthorDocument>('authors').insertOne({
          id: createdAuthorId,
          firstName: authorName.firstName,
          lastName: authorName.lastName,
          alternateNames: [],
          createdOn: now,
          updatedOn: now,
        });
      } else {
        console.log(`[dry-run] would create author: ${canonicalAuthor}`);
      }

      authorIds.push(createdAuthorId);
    }

    const sortedAuthorIds = [...authorIds].sort((left, right) => left.localeCompare(right));
    const existingBookId = existingBookKeyToId.get(resolvedRow.dedupeKey);
    const categoryIds = resolvedRow.secondaryCategoryNames
      .map((categoryName) => categoryNameToId.get(categoryName))
      .filter((categoryId): categoryId is string => Boolean(categoryId));

    const primaryFormat = resolvedRow.primaryFormat;
    const originYear = resolvedRow.originYear;
    const originYearAdditionalContext = resolvedRow.originYearAdditionalContext;

    if (!primaryFormat) {
      summary.booksSkipped += 1;
      summary.reviewRequired += 1;
      console.log(`row ${resolvedRow.rowNumber}: review required - required book metadata missing`);
      continue;
    }

    if (!existingBookId) {
      summary.booksCreated += 1;
      const newBookId = randomUUID();
      const newBookDocument: BookDocument = {
        id: newBookId,
        title: resolvedRow.normalizedTitle,
        subtitle: null,
        alternateTitles: [],
        authorIds: sortedAuthorIds,
        publisherId,
        ...(originYear === null ? {} : { originYear }),
        ...(originYearAdditionalContext === null ? {} : { originYearAdditionalContext }),
        primaryFormat,
        secondaryCategoryIds: categoryIds,
        description: null,
        createdOn: now,
        updatedOn: now,
      };

      if (options.dryRun) {
        console.log(`[dry-run] would create book: ${resolvedRow.normalizedTitle}`);
        if (options.showDocuments) {
          const previewDocument = {
            ...newBookDocument,
            authorIds: newBookDocument.authorIds.map((authorId) =>
              formatReference(authorId, authorIdToName.get(authorId)),
            ),
            secondaryCategoryIds: resolvedRow.secondaryCategoryNames.map((categoryName) =>
              formatReference(categoryNameToId.get(categoryName) ?? categoryName, categoryName),
            ),
          };
          console.log(`[dry-run] book document row ${resolvedRow.rowNumber}:`);
          console.log(JSON.stringify(previewDocument, null, 2));
        }
        summary.rowsProcessed += 1;
        continue;
      }

      await db.collection<BookDocument>('books').insertOne(newBookDocument);
      existingBookKeyToId.set(resolvedRow.dedupeKey, newBookId);
      summary.rowsProcessed += 1;
      continue;
    }

    summary.booksUpdated += 1;
    if (options.dryRun) {
      console.log(`[dry-run] would update book: ${resolvedRow.normalizedTitle}`);
      if (options.showDocuments) {
        const updatePayload = {
          title: resolvedRow.normalizedTitle,
          authorIds: sortedAuthorIds.map((authorId) =>
            formatReference(authorId, authorIdToName.get(authorId)),
          ),
          publisherId,
          ...(originYear === null ? {} : { originYear }),
          ...(originYearAdditionalContext === null ? {} : { originYearAdditionalContext }),
          primaryFormat,
          secondaryCategoryIds: resolvedRow.secondaryCategoryNames.map((categoryName) =>
            formatReference(categoryNameToId.get(categoryName) ?? categoryName, categoryName),
          ),
          updatedOn: now,
        };
        console.log(`[dry-run] book update row ${resolvedRow.rowNumber}:`);
        console.log(JSON.stringify(updatePayload, null, 2));
      }
      summary.rowsProcessed += 1;
      continue;
    }

    await db.collection<BookDocument>('books').updateOne(
      { id: existingBookId },
      {
        $set: {
          title: resolvedRow.normalizedTitle,
          authorIds: sortedAuthorIds,
          publisherId,
          ...(originYear === null ? {} : { originYear }),
          ...(originYearAdditionalContext === null ? {} : { originYearAdditionalContext }),
          primaryFormat,
          secondaryCategoryIds: categoryIds,
          updatedOn: now,
        },
      },
    );
    summary.rowsProcessed += 1;
  }

  console.log('\nImport summary');
  console.log(JSON.stringify(summary, null, 2));

  if (duplicateRows.length > 0) {
    console.log('\nDuplicate dedupe-key groups in CSV');
    duplicateRows.forEach((rowNumbers, index) => {
      console.log(`${index + 1}. rows ${rowNumbers.join(', ')}`);
    });
  }

  await closeDatabase();
};

main().catch(async (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Import failed: ${message}`);
  await closeDatabase();
  process.exit(1);
});
