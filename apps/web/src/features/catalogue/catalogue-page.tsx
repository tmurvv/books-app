import { useEffect, useMemo, useRef, useState } from 'react';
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
} from './catalogue-config';
import { BookDetailPage } from './components/book-detail-page';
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
};

type BookSortMode = 'title' | 'authorThenTitle' | 'originYearThenTitle';
type SortDirection = 'asc' | 'desc';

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

const getOriginYearSortValue = (record: CatalogueRecord): number => {
  const originYear = record.originYear;
  return typeof originYear === 'number' && Number.isInteger(originYear)
    ? originYear
    : Number.POSITIVE_INFINITY;
};

const getSelectedFormatFromQuery = (): string => {
  const query = new URLSearchParams(window.location.search);
  return query.get('format') ?? '';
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
  if (resource !== 'books') {
    return { records, references: EMPTY_REFERENCES, userEngagementRecords: [] };
  }

  const authors = await listCatalogueRecords('authors');
  const publishers = await listCatalogueRecords('publishers');
  const categories = await listCatalogueRecords('categories');
  const tags = await listCatalogueRecords('tags');
  const userEngagementRecords = await listUserEngagementRecords();
  return { records, references: { authors, publishers, categories, tags }, userEngagementRecords };
};

export const CataloguePage = ({ resource }: CataloguePageProps) => {
  const [records, setRecords] = useState<CatalogueRecord[]>([]);
  const [references, setReferences] = useState<ReferenceData>(EMPTY_REFERENCES);
  const [userEngagementRecords, setUserEngagementRecords] = useState<UserEngagementRecord[]>([]);
  const [values, setValues] = useState<Record<string, FormValue>>(() =>
    createEmptyValues(getFields(resource, EMPTY_REFERENCES)),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isBookEditorVisible, setIsBookEditorVisible] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedFormat, setSelectedFormat] = useState(() => {
    return resource === 'books' ? getSelectedFormatFromQuery() : '';
  });
  const [selectedSort, setSelectedSort] = useState<BookSortMode>('authorThenTitle');
  const [selectedSortDirection, setSelectedSortDirection] = useState<SortDirection>('asc');
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [includeFuzzy, setIncludeFuzzy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [activeBookTab, setActiveBookTab] = useState<BookDetailTab>('Overview');
  const booksScrollTopRef = useRef<number | null>(null);

  const isBooksResource = resource === 'books';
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
  const filteredBookRecords = useMemo(() => {
    if (!isBooksResource) {
      return records;
    }

    const ownedBookIds = new Set(
      userEngagementRecords
        .filter((record) => record.acquisitionStatus === 'Owned')
        .map((record) => record.bookId),
    );
    const ownershipFilteredRecords = onlyOwned
      ? records.filter((record) => ownedBookIds.has(record.id))
      : records;
    const formatFilteredRecords = selectedFormat
      ? ownershipFilteredRecords.filter((record) => getStringField(record, 'primaryFormat') === selectedFormat)
      : ownershipFilteredRecords;
    const sortedRecords = [...formatFilteredRecords];

    sortedRecords.sort((leftRecord, rightRecord) => {
      const directionFactor = selectedSortDirection === 'asc' ? 1 : -1;
      const leftTitle = formatBookTitleForDisplay(getStringField(leftRecord, 'title'));
      const rightTitle = formatBookTitleForDisplay(getStringField(rightRecord, 'title'));
      if (selectedSort === 'authorThenTitle') {
        const leftAuthorId = getStringArrayField(leftRecord, 'authorIds')[0];
        const rightAuthorId = getStringArrayField(rightRecord, 'authorIds')[0];
        const leftAuthor = leftAuthorId ? (authorSortKeyById.get(leftAuthorId) ?? '') : '';
        const rightAuthor = rightAuthorId ? (authorSortKeyById.get(rightAuthorId) ?? '') : '';
        const authorCompare = leftAuthor.localeCompare(rightAuthor, undefined, { sensitivity: 'base' });
        if (authorCompare !== 0) {
          return authorCompare * directionFactor;
        }
      }

      if (selectedSort === 'originYearThenTitle') {
        const leftOriginYear = getOriginYearSortValue(leftRecord);
        const rightOriginYear = getOriginYearSortValue(rightRecord);
        if (leftOriginYear !== rightOriginYear) {
          return (leftOriginYear - rightOriginYear) * directionFactor;
        }
      }

      return leftTitle.localeCompare(rightTitle, undefined, { sensitivity: 'base' }) * directionFactor;
    });

    return sortedRecords;
  }, [authorSortKeyById, isBooksResource, onlyOwned, records, selectedFormat, selectedSort, selectedSortDirection, userEngagementRecords]);
  const categoryLabelById = useMemo(() => {
    return buildRecordLabelById('categories', references.categories);
  }, [references.categories]);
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

    return references.authors.filter((author) =>
        authorIds.includes(author.id)
    );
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
    return typeof publisherId === 'string' ? publisherLabelById.get(publisherId) ?? '' : '';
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

  const startCreate = () => {
    setEditingId(null);
    setActiveBookTab('Overview');
    setValues(createEmptyValues(fields));
    booksScrollTopRef.current = null;
    if (isBooksResource) {
      setIsBookEditorVisible(true);
    }
    setError('');
  };

  const startEdit = (record: CatalogueRecord) => {
    if (isBooksResource) {
      booksScrollTopRef.current = getCurrentBooksScrollTop();
    }

    setEditingId(record.id);
    setActiveBookTab('Overview');
    setValues(recordToFormValues(record, fields));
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
      if (savedEditingId && isBooksResource) {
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

  const renderEntityForm = () => {
    return (
      <form className="entity-form" onSubmit={submit}>
        <h3>{editingId ? 'Edit' : 'Create'}</h3>
        {fields.map((field) => {
          const value =
            values[field.key] ?? (field.type === 'multiselect' || field.type === 'list' ? [] : '');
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
            return (
              <label key={field.key}>
                {field.label}
                <select
                  value={value}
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
                  {field.options?.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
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
                      [field.key]: event.target.value
                        .split('\n')
                        .map((item) => item.trim())
                        .filter(Boolean),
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
        className={[
          'page-heading',
          isBooksResource ? 'page-heading--books' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <h2>{resource[0].toUpperCase() + resource.slice(1)}</h2>
        {!isBooksResource ? (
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
            formatOptions={formatOptions}
            selectedSort={selectedSort}
            selectedSortDirection={selectedSortDirection}
            onlyOwned={onlyOwned}
            includeFuzzy={includeFuzzy}
            onSearchChange={setSearch}
            onSelectedFormatChange={(formatName) => {
              setSelectedFormat(formatName);
              setEditingId(null);
              setActiveBookTab('Overview');
              setIsBookEditorVisible(false);
              booksScrollTopRef.current = null;
            }}
            onSelectedSortChange={setSelectedSort}
            onSelectedSortDirectionChange={setSelectedSortDirection}
            onOnlyOwnedChange={setOnlyOwned}
            onIncludeFuzzyChange={setIncludeFuzzy}
            onSearchSubmit={() => {
              void loadRecords(search, includeFuzzy);
            }}
            onNewBook={startCreate}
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
              onEditBook={() => {
                if (!selectedRecord) {
                  return;
                }

                setValues(recordToFormValues(selectedRecord, fields));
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
              }}
            />
          ) : (
            loading ? (
              <p>Loading…</p>
            ) : filteredBookRecords.length === 0 ? (
              <p>{selectedFormat ? `No books found for ${selectedFormat}.` : 'No books found.'}</p>
            ) : (
              <BookGrid
                records={filteredBookRecords}
                authorLabelById={authorLabelById}
                selectedBookId={editingId}
                onSelectBook={startEdit}
              />
            )
          )}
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
