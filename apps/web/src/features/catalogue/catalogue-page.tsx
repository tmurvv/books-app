import { useEffect, useMemo, useRef, useState, type WheelEvent } from 'react';
import {
  createCatalogueRecord,
  deleteCatalogueRecord,
  listUserEngagementRecords,
  listCatalogueRecords,
  updateCatalogueRecord,
  type CatalogueRecord,
  type CatalogueResource,
  type UserEngagementRecord,
} from '../../services/catalogue-api';
import {
  createEmptyValues,
  formValuesToPayload,
  getFields,
  getRecordLabel,
  recordToFormValues,
  type FormValue,
  type ReferenceData,
  type SelectOption,
} from './catalogue-config';
import { BookDetailPage } from './components/book-detail-page';
import { AuthorCatalogueStatsCards } from './components/author-catalogue-stats-cards';
import { AuthorCatalogueToolbar } from './components/author-catalogue-toolbar';
import { AuthorDetailPage } from './components/author-detail-page';
import type { AuthorDetailTab } from './components/author-detail-tabs';
import { AuthorGrid } from './components/author-grid';
import { type BookDetailTab } from './components/book-detail-tabs';
import { BookGrid } from './components/book-grid';
import { CatalogueStatsCards } from './components/catalogue-stats-cards';
import { CatalogueToolbar } from './components/catalogue-toolbar';
import { formatBookTitleForDisplay } from './book-title-display';

type CataloguePageProps = {
  resource: CatalogueResource;
};

const EMPTY_REFERENCES: ReferenceData = {
  authors: [],
  publishers: [],
  categories: [],
  tags: [],
};

type CatalogueData = {
  records: CatalogueRecord[];
  references: ReferenceData;
  userEngagementRecords: UserEngagementRecord[];
  authorBookRecords: CatalogueRecord[];
};

type BookSortMode = 'title' | 'authorThenTitle' | 'originYearThenTitle' | 'random';
type AuthorSortMode = 'name' | 'birthYear' | 'deathYear' | 'random';
type AuthorViewMode = 'grid' | 'list';
type AuthorsPageMode = 'catalogue' | 'detail' | 'manage';
type SortDirection = 'asc' | 'desc';
type HistoricalPeriod =
  | 'Ancient'
  | 'Medieval'
  | 'Early Modern'
  | 'Nineteenth Century'
  | 'Early Twentieth Century'
  | 'Contemporary'
  | 'Unknown';

const BLOOM_CANON_TAG_NAME = 'bloom canon';

const resourceDescription: Record<Exclude<CatalogueResource, 'books'>, string> = {
  authors: 'Manage author identities, alternate names, and biographical context.',
  publishers: 'Maintain publisher records used by your book catalogue.',
  categories: 'Curate secondary classification categories for discovery and filtering.',
  tags: 'Maintain thematic tags applied to catalogue entries.',
};

const isReferenceCatalogueResource = (
  value: CatalogueResource,
): value is Exclude<CatalogueResource, 'books'> => {
  return value !== 'books';
};

const toggleMultiSelectValue = (currentValues: string[], selectedValue: string): string[] => {
  if (currentValues.includes(selectedValue)) {
    return currentValues.filter((value) => value !== selectedValue);
  }

  return [...currentValues, selectedValue];
};

const getStringValues = (value: FormValue): string[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string');
};

const preventNumberInputWheelEdit = (event: WheelEvent<HTMLInputElement>) => {
  event.currentTarget.blur();
};

const normalizeForSearch = (value: string): string => {
  return value.trim().toLocaleLowerCase();
};

const getFilteredSelectOptions = (
  options: SelectOption[] | undefined,
  searchValue: string,
  selectedValues: string[],
): SelectOption[] => {
  if (!options) {
    return [];
  }

  const normalizedSearchValue = normalizeForSearch(searchValue);
  if (!normalizedSearchValue) {
    return options;
  }

  return options.filter((option) => {
    if (selectedValues.includes(option.value)) {
      return true;
    }

    return normalizeForSearch(option.label).includes(normalizedSearchValue);
  });
};

const getStringArrayField = (record: CatalogueRecord, key: string): string[] => {
  const value = record[key];
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string');
};

const getStringField = (record: CatalogueRecord, key: string): string => {
  const value = record[key];
  return typeof value === 'string' ? value : '';
};

const getBookFormatOptions = (records: CatalogueRecord[]): string[] => {
  return Array.from(
    new Set(
      records
        .map((record) => getStringField(record, 'primaryFormat').trim())
        .filter((formatName) => formatName.length > 0),
    ),
  ).sort((left, right) => left.localeCompare(right));
};

const getAuthorSortKey = (authorRecord: CatalogueRecord): string => {
  const firstName = getStringField(authorRecord, 'firstName').trim();
  const lastName = getStringField(authorRecord, 'lastName').trim();
  if (!lastName && !firstName) {
    return '';
  }

  if (!lastName) {
    return firstName;
  }

  if (!firstName) {
    return lastName;
  }

  return `${lastName}, ${firstName}`;
};

const getOriginYearValue = (record: CatalogueRecord): number | null => {
  const originYear = record.originYear;
  return typeof originYear === 'number' && Number.isInteger(originYear) ? originYear : null;
};

const getAuthorYearValue = (
  record: CatalogueRecord,
  key: 'birthYear' | 'deathYear',
): number | null => {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return null;
  }

  return value;
};

const compareNullableYear = (
  leftYear: number | null,
  rightYear: number | null,
  direction: SortDirection,
): number => {
  if (leftYear === null && rightYear === null) {
    return 0;
  }

  if (leftYear === null) {
    return 1;
  }

  if (rightYear === null) {
    return -1;
  }

  const directionFactor = direction === 'asc' ? 1 : -1;
  return (leftYear - rightYear) * directionFactor;
};

const getHistoricalPeriod = (record: CatalogueRecord): string => {
  const birthYear = getAuthorYearValue(record, 'birthYear');
  const deathYear = getAuthorYearValue(record, 'deathYear');
  const anchorYear = birthYear ?? deathYear;
  if (anchorYear === null) {
    return 'Unknown';
  }

  if (anchorYear < 500) {
    return 'Ancient';
  }

  if (anchorYear < 1500) {
    return 'Medieval';
  }

  if (anchorYear < 1800) {
    return 'Early Modern';
  }

  if (anchorYear < 1900) {
    return 'Nineteenth Century';
  }

  if (anchorYear < 1950) {
    return 'Early Twentieth Century';
  }

  return 'Contemporary';
};

const HISTORICAL_PERIOD_ORDER: HistoricalPeriod[] = [
  'Ancient',
  'Medieval',
  'Early Modern',
  'Nineteenth Century',
  'Early Twentieth Century',
  'Contemporary',
  'Unknown',
];

const sortHistoricalPeriods = (periods: string[]): string[] => {
  const indexByPeriod = new Map(HISTORICAL_PERIOD_ORDER.map((period, index) => [period, index]));
  return [...periods].sort((left, right) => {
    const leftIndex = indexByPeriod.get(left);
    const rightIndex = indexByPeriod.get(right);
    if (typeof leftIndex === 'number' && typeof rightIndex === 'number') {
      return leftIndex - rightIndex;
    }

    return left.localeCompare(right);
  });
};

const getRandomSortValue = (id: string, seed: number): number => {
  const value = `${seed}:${id}`;
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
};

const getSelectedFormatFromQuery = (): string => {
  const query = new URLSearchParams(window.location.search);
  return query.get('format') ?? '';
};

const getPathSegment = (index: number): string => {
  const segments = window.location.pathname.split('/').filter(Boolean);
  return segments[index] ?? '';
};

const getBookIdFromPath = (): string | null => {
  if (getPathSegment(0) !== 'books') {
    return null;
  }

  const bookId = getPathSegment(1);
  return bookId && bookId !== 'manage' ? decodeURIComponent(bookId) : null;
};

const getAuthorsPageModeFromPath = (): AuthorsPageMode => {
  if (getPathSegment(0) !== 'authors') {
    return 'catalogue';
  }

  const secondSegment = getPathSegment(1);
  if (!secondSegment) {
    return 'catalogue';
  }

  if (secondSegment === 'manage') {
    return 'manage';
  }

  return 'detail';
};

const getAuthorIdFromPath = (): string | null => {
  if (getAuthorsPageModeFromPath() !== 'detail') {
    return null;
  }

  const authorId = getPathSegment(1);
  return authorId ? decodeURIComponent(authorId) : null;
};

const getBooksScrollContainer = (): HTMLElement | null => {
  return document.querySelector<HTMLElement>('.content-shell');
};

const getCurrentBooksScrollTop = (): number => {
  const scrollContainer = getBooksScrollContainer();
  return scrollContainer ? scrollContainer.scrollTop : window.scrollY;
};

const restoreBooksScrollTop = (scrollTop: number): void => {
  const scrollContainer = getBooksScrollContainer();
  if (scrollContainer) {
    scrollContainer.scrollTo({ top: scrollTop, behavior: 'auto' });
    return;
  }

  window.scrollTo({ top: scrollTop, behavior: 'auto' });
};

const buildRecordLabelById = (
  resource: CatalogueResource,
  records: CatalogueRecord[],
): Map<string, string> => {
  return records.reduce<Map<string, string>>((labelById, record) => {
    labelById.set(record.id, getRecordLabel(resource, record));
    return labelById;
  }, new Map<string, string>());
};

const fetchCatalogueData = async (
  resource: CatalogueResource,
  search = '',
  options?: { includeFuzzy?: boolean },
): Promise<CatalogueData> => {
  const records = await listCatalogueRecords(resource, search, options);
  if (resource === 'authors') {
    const authorBookRecords = await listCatalogueRecords('books');
    const tags = await listCatalogueRecords('tags');
    const userEngagementRecords = await listUserEngagementRecords();
    return {
      records,
      references: { ...EMPTY_REFERENCES, tags },
      userEngagementRecords,
      authorBookRecords,
    };
  }

  if (resource !== 'books') {
    return {
      records,
      references: EMPTY_REFERENCES,
      userEngagementRecords: [],
      authorBookRecords: [],
    };
  }

  const authors = await listCatalogueRecords('authors');
  const publishers = await listCatalogueRecords('publishers');
  const categories = await listCatalogueRecords('categories');
  const tags = await listCatalogueRecords('tags');
  const userEngagementRecords = await listUserEngagementRecords();
  return {
    records,
    references: { authors, publishers, categories, tags },
    userEngagementRecords,
    authorBookRecords: [],
  };
};

export const CataloguePage = ({ resource }: CataloguePageProps) => {
  const [records, setRecords] = useState<CatalogueRecord[]>([]);
  const [references, setReferences] = useState<ReferenceData>(EMPTY_REFERENCES);
  const [userEngagementRecords, setUserEngagementRecords] = useState<UserEngagementRecord[]>([]);
  const [authorBookRecords, setAuthorBookRecords] = useState<CatalogueRecord[]>([]);
  const [values, setValues] = useState<Record<string, FormValue>>(() =>
    createEmptyValues(getFields(resource, EMPTY_REFERENCES)),
  );
  const [multiSelectSearchByField, setMultiSelectSearchByField] = useState<Record<string, string>>(
    {},
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isBookEditorVisible, setIsBookEditorVisible] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedFormat, setSelectedFormat] = useState(() => {
    return resource === 'books' ? getSelectedFormatFromQuery() : '';
  });
  const [selectedSort, setSelectedSort] = useState<BookSortMode>('random');
  const [selectedAuthorSort, setSelectedAuthorSort] = useState<AuthorSortMode>('random');
  const [bookRandomSeed, setBookRandomSeed] = useState(() => Math.random());
  const [authorRandomSeed, setAuthorRandomSeed] = useState(() => Math.random());
  const [selectedSortDirection, setSelectedSortDirection] = useState<SortDirection>('asc');
  const [selectedAuthorSortDirection, setSelectedAuthorSortDirection] =
    useState<SortDirection>('asc');
  const [selectedAuthorViewMode, setSelectedAuthorViewMode] = useState<AuthorViewMode>('grid');
  const [selectedNationality, setSelectedNationality] = useState('');
  const [selectedHistoricalPeriod, setSelectedHistoricalPeriod] = useState('');
  const [selectedBookCategory, setSelectedBookCategory] = useState('');
  const [selectedBookHistoricalPeriod, setSelectedBookHistoricalPeriod] = useState('');
  const [authorsPageMode, setAuthorsPageMode] = useState<AuthorsPageMode>(() => {
    return resource === 'authors' ? getAuthorsPageModeFromPath() : 'catalogue';
  });
  const [selectedAuthorDetailId, setSelectedAuthorDetailId] = useState<string | null>(() => {
    return resource === 'authors' ? getAuthorIdFromPath() : null;
  });
  const [activeAuthorTab, setActiveAuthorTab] = useState<AuthorDetailTab>('My Reading List');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const [includeFuzzy, setIncludeFuzzy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [activeBookTab, setActiveBookTab] = useState<BookDetailTab>('Overview');
  const booksScrollTopRef = useRef<number | null>(null);

  const handleBookSortChange = (nextSort: BookSortMode) => {
    setSelectedSort(nextSort);
    if (nextSort === 'random') {
      setBookRandomSeed(Math.random());
    }
  };

  const handleAuthorSortChange = (nextSort: AuthorSortMode) => {
    setSelectedAuthorSort(nextSort);
    if (nextSort === 'random') {
      setAuthorRandomSeed(Math.random());
    }
  };

  const isBooksResource = resource === 'books';
  const isAuthorsResource = resource === 'authors';
  const isReferenceResource = isReferenceCatalogueResource(resource);
  const fields = useMemo(() => getFields(resource, references), [resource, references]);
  const selectedRecord = useMemo(() => {
    if (!editingId) {
      return null;
    }

    return records.find((record) => record.id === editingId) ?? null;
  }, [records, editingId]);
  const formatOptions = useMemo(() => {
    if (!isBooksResource) {
      return [];
    }

    return getBookFormatOptions(records);
  }, [isBooksResource, records]);
  const authorLabelById = useMemo(() => {
    return buildRecordLabelById('authors', references.authors);
  }, [references.authors]);
  const authorSortKeyById = useMemo(() => {
    return references.authors.reduce<Map<string, string>>((sortKeyById, authorRecord) => {
      sortKeyById.set(authorRecord.id, getAuthorSortKey(authorRecord));
      return sortKeyById;
    }, new Map<string, string>());
  }, [references.authors]);
  const authorById = useMemo(() => {
    return references.authors.reduce<Map<string, CatalogueRecord>>((recordsById, authorRecord) => {
      recordsById.set(authorRecord.id, authorRecord);
      return recordsById;
    }, new Map<string, CatalogueRecord>());
  }, [references.authors]);
  const categoryLabelById = useMemo(() => {
    return buildRecordLabelById('categories', references.categories);
  }, [references.categories]);
  const bookCategoryOptions = useMemo(() => {
    if (!isBooksResource) {
      return [];
    }

    return Array.from(
      new Set(
        references.categories
          .map((record) => getStringField(record, 'name').trim())
          .filter((value) => value.length > 0),
      ),
    ).sort((left, right) => left.localeCompare(right));
  }, [isBooksResource, references.categories]);
  const bookHistoricalPeriodOptions = useMemo(() => {
    if (!isBooksResource) {
      return [];
    }

    return sortHistoricalPeriods(
      Array.from(new Set(references.authors.map((record) => getHistoricalPeriod(record)))),
    );
  }, [isBooksResource, references.authors]);
  const filteredBookRecords = useMemo(() => {
    if (!isBooksResource) {
      return records;
    }

    const ownedBookIds = new Set(
      userEngagementRecords
        .filter((record) => record.acquisitionStatus === 'Owned')
        .map((record) => record.bookId),
    );
    const wishlistBookIds = new Set(
      userEngagementRecords
        .filter((record) => record.acquisitionStatus === 'Wishlist')
        .map((record) => record.bookId),
    );
    const ownershipFilteredRecords =
      onlyOwned || onlyWishlist
        ? records.filter((record) => {
            if (onlyOwned && onlyWishlist) {
              return ownedBookIds.has(record.id) || wishlistBookIds.has(record.id);
            }

            if (onlyOwned) {
              return ownedBookIds.has(record.id);
            }

            return wishlistBookIds.has(record.id);
          })
        : records;
    const formatFilteredRecords = selectedFormat
      ? ownershipFilteredRecords.filter(
          (record) => getStringField(record, 'primaryFormat') === selectedFormat,
        )
      : ownershipFilteredRecords;
    const categoryFilteredRecords = selectedBookCategory
      ? formatFilteredRecords.filter((record) => {
          const categoryIds = getStringArrayField(record, 'secondaryCategoryIds');
          return categoryIds.some((categoryId) => {
            return (categoryLabelById.get(categoryId) ?? '') === selectedBookCategory;
          });
        })
      : formatFilteredRecords;
    const periodFilteredRecords = selectedBookHistoricalPeriod
      ? categoryFilteredRecords.filter((record) => {
          const authorIds = getStringArrayField(record, 'authorIds');
          return authorIds.some((authorId) => {
            const authorRecord = authorById.get(authorId);
            return (
              typeof authorRecord !== 'undefined' &&
              getHistoricalPeriod(authorRecord) === selectedBookHistoricalPeriod
            );
          });
        })
      : categoryFilteredRecords;
    const sortedRecords = [...periodFilteredRecords];

    sortedRecords.sort((leftRecord, rightRecord) => {
      if (selectedSort === 'random') {
        return (
          getRandomSortValue(leftRecord.id, bookRandomSeed) -
          getRandomSortValue(rightRecord.id, bookRandomSeed)
        );
      }

      const directionFactor = selectedSortDirection === 'asc' ? 1 : -1;
      const leftTitle = formatBookTitleForDisplay(getStringField(leftRecord, 'title'));
      const rightTitle = formatBookTitleForDisplay(getStringField(rightRecord, 'title'));
      if (selectedSort === 'authorThenTitle') {
        const leftAuthorId = getStringArrayField(leftRecord, 'authorIds')[0];
        const rightAuthorId = getStringArrayField(rightRecord, 'authorIds')[0];
        const leftAuthor = leftAuthorId ? (authorSortKeyById.get(leftAuthorId) ?? '') : '';
        const rightAuthor = rightAuthorId ? (authorSortKeyById.get(rightAuthorId) ?? '') : '';
        const authorCompare = leftAuthor.localeCompare(rightAuthor, undefined, {
          sensitivity: 'base',
        });
        if (authorCompare !== 0) {
          return authorCompare * directionFactor;
        }
      }

      if (selectedSort === 'originYearThenTitle') {
        const yearCompare = compareNullableYear(
          getOriginYearValue(leftRecord),
          getOriginYearValue(rightRecord),
          selectedSortDirection,
        );
        if (yearCompare !== 0) {
          return yearCompare;
        }
      }

      return (
        leftTitle.localeCompare(rightTitle, undefined, { sensitivity: 'base' }) * directionFactor
      );
    });

    return sortedRecords;
  }, [
    authorById,
    authorSortKeyById,
    categoryLabelById,
    isBooksResource,
    bookRandomSeed,
    onlyOwned,
    onlyWishlist,
    records,
    selectedFormat,
    selectedBookHistoricalPeriod,
    selectedSort,
    selectedSortDirection,
    selectedBookCategory,
    userEngagementRecords,
  ]);
  const nationalityOptions = useMemo(() => {
    if (!isAuthorsResource) {
      return [];
    }

    return Array.from(
      new Set(
        records
          .map((record) => getStringField(record, 'nationality').trim())
          .filter((value) => value.length > 0),
      ),
    ).sort((left, right) => left.localeCompare(right));
  }, [isAuthorsResource, records]);
  const historicalPeriodOptions = useMemo(() => {
    if (!isAuthorsResource) {
      return [];
    }

    return sortHistoricalPeriods(Array.from(new Set(records.map((record) => getHistoricalPeriod(record)))));
  }, [isAuthorsResource, records]);
  const filteredAuthorRecords = useMemo(() => {
    if (!isAuthorsResource) {
      return records;
    }

    const nationalityFilteredRecords = selectedNationality
      ? records.filter((record) => getStringField(record, 'nationality') === selectedNationality)
      : records;
    const periodFilteredRecords = selectedHistoricalPeriod
      ? nationalityFilteredRecords.filter(
          (record) => getHistoricalPeriod(record) === selectedHistoricalPeriod,
        )
      : nationalityFilteredRecords;
    const sortedRecords = [...periodFilteredRecords];
    sortedRecords.sort((leftRecord, rightRecord) => {
      if (selectedAuthorSort === 'random') {
        return (
          getRandomSortValue(leftRecord.id, authorRandomSeed) -
          getRandomSortValue(rightRecord.id, authorRandomSeed)
        );
      }

      if (selectedAuthorSort === 'birthYear') {
        const yearCompare = compareNullableYear(
          getAuthorYearValue(leftRecord, 'birthYear'),
          getAuthorYearValue(rightRecord, 'birthYear'),
          selectedAuthorSortDirection,
        );
        if (yearCompare !== 0) {
          return yearCompare;
        }
      }

      if (selectedAuthorSort === 'deathYear') {
        const yearCompare = compareNullableYear(
          getAuthorYearValue(leftRecord, 'deathYear'),
          getAuthorYearValue(rightRecord, 'deathYear'),
          selectedAuthorSortDirection,
        );
        if (yearCompare !== 0) {
          return yearCompare;
        }
      }

      const directionFactor = selectedAuthorSortDirection === 'asc' ? 1 : -1;
      return (
        getAuthorSortKey(leftRecord).localeCompare(getAuthorSortKey(rightRecord), undefined, {
          sensitivity: 'base',
        }) * directionFactor
      );
    });

    return sortedRecords;
  }, [
    isAuthorsResource,
    records,
    authorRandomSeed,
    selectedAuthorSort,
    selectedAuthorSortDirection,
    selectedHistoricalPeriod,
    selectedNationality,
  ]);
  const selectedAuthorNames = useMemo(() => {
    if (!selectedRecord) {
      return [];
    }

    return getStringArrayField(selectedRecord, 'authorIds')
      .map((authorId) => authorLabelById.get(authorId))
      .filter((name): name is string => Boolean(name));
  }, [selectedRecord, authorLabelById]);
  const selectedAuthorRecords = useMemo(() => {
    if (!selectedRecord) {
      return [];
    }

    const authorIds = getStringArrayField(selectedRecord, 'authorIds');

    return references.authors.filter((author) => authorIds.includes(author.id));
  }, [selectedRecord, references.authors]);
  const selectedCategoryNames = useMemo(() => {
    if (!selectedRecord) {
      return [];
    }

    return getStringArrayField(selectedRecord, 'secondaryCategoryIds')
      .map((categoryId) => categoryLabelById.get(categoryId))
      .filter((name): name is string => Boolean(name));
  }, [selectedRecord, categoryLabelById]);
  const publisherLabelById = useMemo(() => {
    return buildRecordLabelById('publishers', references.publishers);
  }, [references.publishers]);
  const tagLabelById = useMemo(() => {
    return buildRecordLabelById('tags', references.tags);
  }, [references.tags]);
  const selectedTagNames = useMemo(() => {
    if (!selectedRecord) {
      return [];
    }

    return getStringArrayField(selectedRecord, 'tagIds')
      .map((tagId) => tagLabelById.get(tagId))
      .filter((name): name is string => Boolean(name));
  }, [selectedRecord, tagLabelById]);
  const selectedPublisherName = useMemo(() => {
    if (!selectedRecord) {
      return '';
    }

    const publisherId = selectedRecord.publisherId;
    return typeof publisherId === 'string' ? (publisherLabelById.get(publisherId) ?? '') : '';
  }, [selectedRecord, publisherLabelById]);
  const ownedCount = useMemo(() => {
    return userEngagementRecords.filter((record) => record.acquisitionStatus === 'Owned').length;
  }, [userEngagementRecords]);
  const readingCount = useMemo(() => {
    return userEngagementRecords.filter((record) => record.readingStatus === 'Reading').length;
  }, [userEngagementRecords]);
  const wishlistCount = useMemo(() => {
    return userEngagementRecords.filter((record) => record.acquisitionStatus === 'Wishlist').length;
  }, [userEngagementRecords]);
  const representedAuthorCount = useMemo(() => {
    if (!isAuthorsResource) {
      return 0;
    }

    const representedAuthorIds = new Set(
      authorBookRecords
        .flatMap((record) => getStringArrayField(record, 'authorIds'))
        .filter((authorId) => authorId.length > 0),
    );

    return records.filter((record) => representedAuthorIds.has(record.id)).length;
  }, [authorBookRecords, isAuthorsResource, records]);
  const authorsWithBiographicalDetailsCount = useMemo(() => {
    if (!isAuthorsResource) {
      return 0;
    }

    return records.filter((record) => getStringField(record, 'biography').trim().length > 0).length;
  }, [isAuthorsResource, records]);
  const selectedAuthorDetailRecord = useMemo(() => {
    if (!isAuthorsResource || !selectedAuthorDetailId) {
      return null;
    }

    return records.find((record) => record.id === selectedAuthorDetailId) ?? null;
  }, [isAuthorsResource, records, selectedAuthorDetailId]);
  const booksForSelectedAuthor = useMemo(() => {
    if (!selectedAuthorDetailId) {
      return [];
    }

    return authorBookRecords.filter((record) =>
      getStringArrayField(record, 'authorIds').includes(selectedAuthorDetailId),
    );
  }, [authorBookRecords, selectedAuthorDetailId]);
  const bloomCanonTagId = useMemo(() => {
    const bloomCanonTag = references.tags.find((tagRecord) => {
      const name = getStringField(tagRecord, 'name').trim().toLowerCase();
      const normalizedName = getStringField(tagRecord, 'normalizedName').trim().toLowerCase();
      return name === BLOOM_CANON_TAG_NAME || normalizedName === BLOOM_CANON_TAG_NAME;
    });

    return bloomCanonTag?.id ?? null;
  }, [references.tags]);
  const myReadingListBookIds = useMemo(() => {
    if (!bloomCanonTagId) {
      return new Set<string>();
    }

    return new Set(
      booksForSelectedAuthor
        .filter((record) => getStringArrayField(record, 'tagIds').includes(bloomCanonTagId))
        .map((record) => record.id),
    );
  }, [bloomCanonTagId, booksForSelectedAuthor]);
  const finishedBookIds = useMemo(() => {
    return new Set(
      userEngagementRecords
        .filter((record) => record.readingStatus === 'Finished')
        .map((record) => record.bookId),
    );
  }, [userEngagementRecords]);

  const loadRecords = async (searchValue = '', fuzzy = includeFuzzy) => {
    setLoading(true);
    setError('');
    try {
      const catalogueData = await fetchCatalogueData(resource, searchValue, {
        includeFuzzy: fuzzy,
      });
      setRecords(catalogueData.records);
      setReferences(catalogueData.references);
      setUserEngagementRecords(catalogueData.userEngagementRecords);
      setAuthorBookRecords(catalogueData.authorBookRecords);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load records');
    } finally {
      setLoading(false);
    }
  };

  const refreshUserEngagementCounts = async () => {
    if (!isBooksResource) {
      return;
    }

    try {
      const engagementRecords = await listUserEngagementRecords();
      setUserEngagementRecords(engagementRecords);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load records');
    }
  };

  useEffect(() => {
    const requestState = { cancelled: false };
    if (resource === 'books') {
      setSelectedFormat(getSelectedFormatFromQuery());
      const selectedBookId = getBookIdFromPath();
      setEditingId(selectedBookId);
      setIsBookEditorVisible(false);
    } else if (resource === 'authors') {
      setSelectedFormat('');
      setSelectedAuthorSort('random');
      setAuthorRandomSeed(Math.random());
      setSelectedAuthorSortDirection('asc');
      setSelectedAuthorViewMode('grid');
      setSelectedNationality('');
      setSelectedHistoricalPeriod('');
      setAuthorsPageMode(getAuthorsPageModeFromPath());
      setSelectedAuthorDetailId(getAuthorIdFromPath());
      setActiveAuthorTab('My Reading List');
      setEditingId(null);
      setIsBookEditorVisible(false);
    } else {
      setSelectedFormat('');
      setIsBookEditorVisible(false);
    }

    void fetchCatalogueData(resource)
      .then((catalogueData) => {
        if (requestState.cancelled) return;
        setRecords(catalogueData.records);
        setReferences(catalogueData.references);
        setUserEngagementRecords(catalogueData.userEngagementRecords);
        setAuthorBookRecords(catalogueData.authorBookRecords);
      })
      .catch((loadError: unknown) => {
        if (requestState.cancelled) return;
        setError(loadError instanceof Error ? loadError.message : 'Unable to load records');
      })
      .finally(() => {
        if (!requestState.cancelled) setLoading(false);
      });

    return () => {
      requestState.cancelled = true;
    };
  }, [resource]);

  useEffect(() => {
    const handlePopState = () => {
      if (resource === 'authors') {
        setAuthorsPageMode(getAuthorsPageModeFromPath());
        setSelectedAuthorDetailId(getAuthorIdFromPath());
        return;
      }

      if (resource === 'books') {
        setEditingId(getBookIdFromPath());
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [resource]);

  const startCreate = () => {
    if (isBooksResource) {
      window.history.pushState({}, '', '/books');
    }

    setEditingId(null);
    setActiveBookTab('Overview');
    setValues(createEmptyValues(fields));
    setMultiSelectSearchByField({});
    booksScrollTopRef.current = null;
    if (isBooksResource) {
      setIsBookEditorVisible(true);
    }
    setError('');
  };

  const startEdit = (record: CatalogueRecord) => {
    if (isBooksResource) {
      booksScrollTopRef.current = getCurrentBooksScrollTop();
      window.history.pushState({}, '', `/books/${encodeURIComponent(record.id)}`);
    }

    setEditingId(record.id);
    setActiveBookTab('Overview');
    setValues(recordToFormValues(record, fields));
    setMultiSelectSearchByField({});
    setIsBookEditorVisible(false);
    setError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const savedEditingId = editingId;
    try {
      const payload = formValuesToPayload(values, fields);
      if (savedEditingId) {
        await updateCatalogueRecord(resource, savedEditingId, payload);
      } else {
        await createCatalogueRecord(resource, payload);
      }
      await loadRecords(search);
      if (savedEditingId && isAuthorsResource) {
        window.history.pushState({}, '', `/authors/${encodeURIComponent(savedEditingId)}`);
        setAuthorsPageMode('detail');
        setSelectedAuthorDetailId(savedEditingId);
        setActiveAuthorTab('My Reading List');
        setEditingId(null);
      } else if (savedEditingId && isBooksResource) {
        setEditingId(savedEditingId);
        setIsBookEditorVisible(false);
      } else {
        startCreate();
        if (isBooksResource) {
          setIsBookEditorVisible(false);
        }
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save record');
    } finally {
      setSaving(false);
    }
  };

  const resetBooksSelectionState = () => {
    setEditingId(null);
    setActiveBookTab('Overview');
    setIsBookEditorVisible(false);
    booksScrollTopRef.current = null;
  };

  const remove = async (record: CatalogueRecord): Promise<boolean> => {
    if (!window.confirm(`Delete ${getRecordLabel(resource, record)}?`)) return false;
    setError('');
    try {
      await deleteCatalogueRecord(resource, record.id);
      await loadRecords(search);
      return true;
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete record');
      return false;
    }
  };

  const backToBooks = () => {
    const savedScrollTop = booksScrollTopRef.current;
    window.history.pushState({}, '', '/books');
    setEditingId(null);
    setActiveBookTab('Overview');
    setIsBookEditorVisible(false);

    if (savedScrollTop === null) {
      return;
    }

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        restoreBooksScrollTop(savedScrollTop);
        booksScrollTopRef.current = null;
      });
    });
  };

  const navigateToAuthorsCatalogue = () => {
    window.history.pushState({}, '', '/authors');
    setAuthorsPageMode('catalogue');
    setSelectedAuthorDetailId(null);
    setActiveAuthorTab('My Reading List');
  };

  const navigateToAuthorDetail = (record: CatalogueRecord) => {
    window.history.pushState({}, '', `/authors/${encodeURIComponent(record.id)}`);
    setAuthorsPageMode('detail');
    setSelectedAuthorDetailId(record.id);
    setActiveAuthorTab('My Reading List');
  };

  const navigateToAuthorsManagement = () => {
    window.history.pushState({}, '', '/authors/manage');
    setAuthorsPageMode('manage');
    setSelectedAuthorDetailId(null);
    setEditingId(null);
    setValues(createEmptyValues(fields));
  };

  const navigateToEditAuthorFromDetail = () => {
    if (!selectedAuthorDetailRecord) {
      return;
    }

    window.history.pushState({}, '', '/authors/manage');
    setAuthorsPageMode('manage');
    setSelectedAuthorDetailId(null);
    startEdit(selectedAuthorDetailRecord);
  };

  const navigateToBookDetail = (record: CatalogueRecord) => {
    window.history.pushState({}, '', `/books/${encodeURIComponent(record.id)}`);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const renderEntityForm = () => {
    return (
      <form className="entity-form" onSubmit={submit}>
        <h3>{editingId ? 'Edit' : 'Create'}</h3>
        {fields.map((field) => {
          const value =
            values[field.key] ??
            (field.type === 'multiselect' || field.type === 'list'
              ? []
              : field.type === 'checkbox'
                ? false
                : '');
          if (field.type === 'checkbox') {
            return (
              <label key={field.key} className="entity-form__toggle-row">
                <span className="entity-form__toggle-label">{field.label}</span>
                <input
                  className="entity-form__toggle-input"
                  type="checkbox"
                  checked={typeof value === 'boolean' ? value : false}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, [field.key]: event.target.checked }))
                  }
                />
              </label>
            );
          }
          if (field.type === 'textarea') {
            return (
              <label key={field.key}>
                {field.label}
                <textarea
                  value={typeof value === 'string' ? value : ''}
                  required={field.required}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                />
              </label>
            );
          }
          if (field.type === 'select' || field.type === 'multiselect') {
            const selectedValues = field.type === 'multiselect' ? getStringValues(value) : [];
            const filteredOptions =
              field.type === 'multiselect'
                ? getFilteredSelectOptions(
                    field.options,
                    multiSelectSearchByField[field.key] ?? '',
                    selectedValues,
                  )
                : field.options ?? [];

            return (
              <label key={field.key}>
                {field.label}
                {field.type === 'multiselect' ? (
                  <input
                    type="text"
                    value={multiSelectSearchByField[field.key] ?? ''}
                    placeholder={`Type to filter ${field.label.toLocaleLowerCase()}`}
                    aria-label={`Filter ${field.label.toLocaleLowerCase()}`}
                    onChange={(event) =>
                      setMultiSelectSearchByField((current) => ({
                        ...current,
                        [field.key]: event.target.value,
                      }))
                    }
                  />
                ) : null}
                <select
                  value={field.type === 'multiselect' ? selectedValues : value}
                  multiple={field.type === 'multiselect'}
                  required={field.required}
                  onChange={(event) => {
                    if (field.type === 'multiselect') {
                      const selectedValue = event.target.value;
                      setValues((current) => {
                        const currentSelection = getStringValues(current[field.key]);
                        return {
                          ...current,
                          [field.key]: toggleMultiSelectValue(currentSelection, selectedValue),
                        };
                      });
                      return;
                    }

                    setValues((current) => ({ ...current, [field.key]: event.target.value }));
                  }}
                >
                  {field.type === 'select' ? <option value="">Select…</option> : null}
                  {filteredOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                  {field.type === 'multiselect' && filteredOptions.length === 0 ? (
                    <option value="" disabled>
                      No matches
                    </option>
                  ) : null}
                </select>
              </label>
            );
          }
          if (field.type === 'list') {
            return (
              <label key={field.key}>
                {field.label} (one per line)
                <textarea
                  value={Array.isArray(value) ? value.join('\n') : ''}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      [field.key]: event.target.value.split('\n'),
                    }))
                  }
                />
              </label>
            );
          }
          return (
            <label key={field.key}>
              {field.label}
              <input
                type={field.type}
                value={typeof value === 'string' ? value : ''}
                required={field.required}
                onWheel={field.type === 'number' ? preventNumberInputWheelEdit : undefined}
                onChange={(event) =>
                  setValues((current) => ({ ...current, [field.key]: event.target.value }))
                }
              />
            </label>
          );
        })}
        <div className="form-actions">
          <button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
          <button type="button" onClick={startCreate}>
            Clear
          </button>
        </div>
      </form>
    );
  };

  return (
    <section className="catalogue-page">
      <div
        className={['page-heading', isBooksResource ? 'page-heading--books' : '']
          .filter(Boolean)
          .join(' ')}
      >
        <h2>{resource[0].toUpperCase() + resource.slice(1)}</h2>
        {!isBooksResource && (!isAuthorsResource || authorsPageMode === 'manage') ? (
          <button type="button" onClick={startCreate}>
            New
          </button>
        ) : null}
      </div>

      {error ? <p className="error">{error}</p> : null}

      {isBooksResource ? (
        <>
          <CatalogueStatsCards
            totalTitles={records.length}
            ownedCount={ownedCount}
            readingCount={readingCount}
            wishlistCount={wishlistCount}
          />
          <CatalogueToolbar
            search={search}
            selectedFormat={selectedFormat}
            selectedCategory={selectedBookCategory}
            selectedHistoricalPeriod={selectedBookHistoricalPeriod}
            formatOptions={formatOptions}
            categoryOptions={bookCategoryOptions}
            historicalPeriodOptions={bookHistoricalPeriodOptions}
            selectedSort={selectedSort}
            selectedSortDirection={selectedSortDirection}
            onlyOwned={onlyOwned}
            onlyWishlist={onlyWishlist}
            includeFuzzy={includeFuzzy}
            onSearchChange={setSearch}
            onSelectedFormatChange={(formatName) => {
              setSelectedFormat(formatName);
              resetBooksSelectionState();
            }}
            onSelectedCategoryChange={(categoryName) => {
              setSelectedBookCategory(categoryName);
              resetBooksSelectionState();
            }}
            onSelectedHistoricalPeriodChange={(periodName) => {
              setSelectedBookHistoricalPeriod(periodName);
              resetBooksSelectionState();
            }}
            onSelectedSortChange={handleBookSortChange}
            onSelectedSortDirectionChange={setSelectedSortDirection}
            onOnlyOwnedChange={setOnlyOwned}
            onOnlyWishlistChange={setOnlyWishlist}
            onIncludeFuzzyChange={setIncludeFuzzy}
            onSearchSubmit={() => {
              void loadRecords(search, includeFuzzy);
            }}
          />
          {isBookEditorVisible ? (
            <div className="book-editor-panel">{renderEntityForm()}</div>
          ) : selectedRecord ? (
            <BookDetailPage
              selectedBook={selectedRecord}
              authorNames={selectedAuthorNames}
              authorRecords={selectedAuthorRecords}
              publisherName={selectedPublisherName}
              categoryNames={selectedCategoryNames}
              tagNames={selectedTagNames}
              activeTab={activeBookTab}
              onChangeTab={setActiveBookTab}
              onBackToBooks={backToBooks}
              onSelectAuthor={navigateToAuthorDetail}
              onEditBook={() => {
                if (!selectedRecord) {
                  return;
                }

                setValues(recordToFormValues(selectedRecord, fields));
                setMultiSelectSearchByField({});
                setIsBookEditorVisible(true);
              }}
              onReadingProgressSaved={() => {
                void refreshUserEngagementCounts();
              }}
              onDeleteBook={async () => {
                if (!selectedRecord) {
                  return;
                }

                const deleted = await remove(selectedRecord);
                if (!deleted) {
                  return;
                }

                setEditingId(null);
                setActiveBookTab('Overview');
                setIsBookEditorVisible(false);
                booksScrollTopRef.current = null;
                window.history.pushState({}, '', '/books');
              }}
            />
          ) : loading ? (
            <p>Loading…</p>
          ) : filteredBookRecords.length === 0 ? (
            <p>{selectedFormat ? `No books found for ${selectedFormat}.` : 'No books found.'}</p>
          ) : (
            <>
              <div className="book-grid-showing-count">
                <p>
                  Showing {filteredBookRecords.length}{' '}
                  {filteredBookRecords.length === 1 ? 'book' : 'books'}
                </p>
                <button type="button" onClick={startCreate}>
                  New
                </button>
              </div>
              <BookGrid
                records={filteredBookRecords}
                authorLabelById={authorLabelById}
                selectedSort={selectedSort}
                selectedBookId={editingId}
                onSelectBook={startEdit}
              />
            </>
          )}
        </>
      ) : isAuthorsResource ? (
        <>
          {authorsPageMode === 'catalogue' ? (
            <>
              <AuthorCatalogueStatsCards
                totalAuthors={records.length}
                representedAuthors={representedAuthorCount}
                authorsWithBiographicalDetails={authorsWithBiographicalDetailsCount}
              />
              <AuthorCatalogueToolbar
                search={search}
                selectedSort={selectedAuthorSort}
                selectedSortDirection={selectedAuthorSortDirection}
                selectedNationality={selectedNationality}
                selectedHistoricalPeriod={selectedHistoricalPeriod}
                nationalityOptions={nationalityOptions}
                historicalPeriodOptions={historicalPeriodOptions}
                onSearchChange={setSearch}
                onSelectedSortChange={handleAuthorSortChange}
                onSelectedSortDirectionChange={setSelectedAuthorSortDirection}
                onSelectedNationalityChange={setSelectedNationality}
                onSelectedHistoricalPeriodChange={setSelectedHistoricalPeriod}
                onSearchSubmit={() => {
                  void loadRecords(search);
                }}
                onNewAuthor={navigateToAuthorsManagement}
              />

              <article className="catalogue-list-panel">
                {loading ? (
                  <p>Loading…</p>
                ) : filteredAuthorRecords.length === 0 ? (
                  <p>No authors found.</p>
                ) : (
                  <AuthorGrid
                    records={filteredAuthorRecords}
                    selectedAuthorId={selectedAuthorDetailId}
                    viewMode={selectedAuthorViewMode}
                    onSelectAuthor={navigateToAuthorDetail}
                  />
                )}
              </article>
            </>
          ) : null}
          {authorsPageMode === 'detail' ? (
            loading ? (
              <p>Loading…</p>
            ) : (
              <AuthorDetailPage
                author={selectedAuthorDetailRecord}
                activeTab={activeAuthorTab}
                onChangeTab={setActiveAuthorTab}
                onBackToAuthors={navigateToAuthorsCatalogue}
                onEditAuthor={navigateToEditAuthorFromDetail}
                booksByAuthor={booksForSelectedAuthor}
                myReadingListBookIds={myReadingListBookIds}
                finishedBookIds={finishedBookIds}
                onSelectBook={navigateToBookDetail}
              />
            )
          ) : null}
          {authorsPageMode === 'manage' ? (
            <>
              <div className="catalogue-toolbar">
                <h3>Author Management</h3>
                <div className="catalogue-toolbar__controls">
                  <div className="catalogue-toolbar__controls-row">
                    <button type="button" onClick={navigateToAuthorsCatalogue}>
                      Back to Authors Catalogue
                    </button>
                  </div>
                </div>
              </div>

              <form
                className="search-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  void loadRecords(search);
                }}
              >
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search"
                />
                <button type="submit">Search</button>
              </form>

              <div className="catalogue-grid">
                <article className="catalogue-list-panel">
                  {loading ? (
                    <p>Loading…</p>
                  ) : (
                    <table>
                      <thead>
                        <tr>
                          <th>Name</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {records.map((record) => (
                          <tr key={record.id}>
                            <td>{getRecordLabel(resource, record)}</td>
                            <td className="actions">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  startEdit(record);
                                }}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.preventDefault();
                                  event.stopPropagation();
                                  void remove(record);
                                }}
                              >
                                Delete
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </article>
                {renderEntityForm()}
              </div>
            </>
          ) : null}
        </>
      ) : (
        <>
          {isReferenceResource ? (
            <article className="resource-overview-panel">
              <div>
                <h3>{resource[0].toUpperCase() + resource.slice(1)} Catalogue</h3>
                <p>{resourceDescription[resource]}</p>
              </div>
              <div className="resource-overview-panel__count">
                <span>{records.length}</span>
                <p>Total records</p>
              </div>
            </article>
          ) : null}

          <form
            className="search-form"
            onSubmit={(event) => {
              event.preventDefault();
              void loadRecords(search);
            }}
          >
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search"
            />
            <button type="submit">Search</button>
          </form>

          <div className="catalogue-grid">
            <article className="catalogue-list-panel">
              {loading ? (
                <p>Loading…</p>
              ) : (
                <table>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => (
                      <tr key={record.id}>
                        <td>{getRecordLabel(resource, record)}</td>
                        <td className="actions">
                          <button
                            type="button"
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              startEdit(record);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              void remove(record);
                            }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </article>
            {renderEntityForm()}
          </div>
        </>
      )}
    </section>
  );
};
