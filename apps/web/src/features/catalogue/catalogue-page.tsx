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

  const fields = useMemo(() => getFields(resource, references), [resource, references]);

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
    setValues(createEmptyValues(fields));
    setError('');
  };

  const startEdit = (record: CatalogueRecord) => {
    setEditingId(record.id);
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

  return (
    <section className="catalogue-page">
      <div className="page-heading">
        <h2>{resource[0].toUpperCase() + resource.slice(1)}</h2>
        <button type="button" onClick={startCreate}>
          New
        </button>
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

      {error ? <p className="error">{error}</p> : null}

      <div className="catalogue-grid">
        <div>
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
                  <tr
                    key={record.id}
                    className={[
                      resource === 'books' ? 'clickable-row' : '',
                      resource === 'books' && editingId === record.id ? 'selected-row' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={resource === 'books' ? () => startEdit(record) : undefined}
                  >
                    <td>{getRecordLabel(resource, record)}</td>
                    <td className="actions">
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          startEdit(record);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={(event) => {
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
        </div>

        <form className="entity-form" onSubmit={submit}>
          <h3>{editingId ? 'Edit' : 'Create'}</h3>
          {fields.map((field) => {
            const value =
              values[field.key] ??
              (field.type === 'multiselect' || field.type === 'list' ? [] : '');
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
                      const nextValue =
                        field.type === 'multiselect'
                          ? Array.from(event.target.selectedOptions).map((option) => option.value)
                          : event.target.value;
                      setValues((current) => ({ ...current, [field.key]: nextValue }));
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
      </div>
    </section>
  );
};
