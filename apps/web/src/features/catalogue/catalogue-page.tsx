import { useEffect, useMemo, useState } from 'react';
import {
  createCatalogueRecord,
  deleteCatalogueRecord,
  listCatalogueRecords,
  updateCatalogueRecord,
  type CatalogueRecord,
  type CatalogueResource,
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
};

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

const getStringArrayField = (record: CatalogueRecord, key: string): string[] => {
  const value = record[key];
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string');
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
): Promise<CatalogueData> => {
  const records = await listCatalogueRecords(resource, search);
  if (resource !== 'books') {
    return { records, references: EMPTY_REFERENCES };
  }

  const authors = await listCatalogueRecords('authors');
  const publishers = await listCatalogueRecords('publishers');
  const categories = await listCatalogueRecords('categories');
  const tags = await listCatalogueRecords('tags');
  return { records, references: { authors, publishers, categories, tags } };
};

export const CataloguePage = ({ resource }: CataloguePageProps) => {
  const [records, setRecords] = useState<CatalogueRecord[]>([]);
  const [references, setReferences] = useState<ReferenceData>(EMPTY_REFERENCES);
  const [values, setValues] = useState<Record<string, FormValue>>(() =>
    createEmptyValues(getFields(resource, EMPTY_REFERENCES)),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [activeBookTab, setActiveBookTab] = useState<BookDetailTab>('Overview');

  const isBooksResource = resource === 'books';
  const isReferenceResource = isReferenceCatalogueResource(resource);
  const fields = useMemo(() => getFields(resource, references), [resource, references]);
  const selectedRecord = useMemo(() => {
    if (!editingId) {
      return null;
    }

    return records.find((record) => record.id === editingId) ?? null;
  }, [records, editingId]);
  const authorLabelById = useMemo(() => {
    return buildRecordLabelById('authors', references.authors);
  }, [references.authors]);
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

  const loadRecords = async (searchValue = '') => {
    setLoading(true);
    setError('');
    try {
      const catalogueData = await fetchCatalogueData(resource, searchValue);
      setRecords(catalogueData.records);
      setReferences(catalogueData.references);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const requestState = { cancelled: false };
    void fetchCatalogueData(resource)
      .then((catalogueData) => {
        if (requestState.cancelled) return;
        setRecords(catalogueData.records);
        setReferences(catalogueData.references);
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
    setError('');
  };

  const startEdit = (record: CatalogueRecord) => {
    setEditingId(record.id);
    setActiveBookTab('Overview');
    setValues(recordToFormValues(record, fields));
    setError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = formValuesToPayload(values, fields);
      if (editingId) {
        await updateCatalogueRecord(resource, editingId, payload);
      } else {
        await createCatalogueRecord(resource, payload);
      }
      startCreate();
      await loadRecords(search);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save record');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (record: CatalogueRecord) => {
    if (!window.confirm(`Delete ${getRecordLabel(resource, record)}?`)) return;
    setError('');
    try {
      await deleteCatalogueRecord(resource, record.id);
      await loadRecords(search);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete record');
    }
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
                        const currentSelection = Array.isArray(current[field.key])
                          ? current[field.key].filter((item): item is string => typeof item === 'string')
                          : [];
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
      <div className="page-heading">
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
          <CatalogueStatsCards totalTitles={records.length} />
          <CatalogueToolbar
            search={search}
            onSearchChange={setSearch}
            onSearchSubmit={() => {
              void loadRecords(search);
            }}
            onNewBook={startCreate}
          />
          <BookDetailPage
            selectedBook={selectedRecord}
            authorNames={selectedAuthorNames}
            categoryNames={selectedCategoryNames}
            tagNames={selectedTagNames}
            publisherName={selectedPublisherName}
            activeTab={activeBookTab}
            onChangeTab={setActiveBookTab}
          />
          <div className="catalogue-grid catalogue-grid--books">
            <div>
              {loading ? (
                <p>Loading…</p>
              ) : (
                <BookGrid
                  records={records}
                  selectedBookId={editingId}
                  onSelectBook={startEdit}
                />
              )}
            </div>
            <div className="catalogue-right-column">
              {renderEntityForm()}
            </div>
          </div>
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
                          <button type="button" onClick={() => startEdit(record)}>
                            Edit
                          </button>
                          <button type="button" onClick={() => void remove(record)}>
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
