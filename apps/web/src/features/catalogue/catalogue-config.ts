import { PRIMARY_FORMATS } from '@books-app/shared';
import type { CatalogueRecord, CatalogueResource } from '../../services/catalogue-api';
import { formatBookTitleForDisplay } from './book-title-display';

export type FormValue = string | string[] | boolean;

export type SelectOption = {
  value: string;
  label: string;
};

export type FieldConfig = {
  key: string;
  label: string;
  type: 'text' | 'number' | 'textarea' | 'list' | 'select' | 'multiselect' | 'checkbox';
  required?: boolean;
  options?: SelectOption[];
};

export type ReferenceData = {
  authors: CatalogueRecord[];
  publishers: CatalogueRecord[];
  categories: CatalogueRecord[];
  tags: CatalogueRecord[];
};

const stringField = (record: CatalogueRecord, key: string): string => {
  return typeof record[key] === 'string' ? record[key] : '';
};

export const getRecordLabel = (resource: CatalogueResource, record: CatalogueRecord): string => {
  if (resource === 'authors') {
    return `${stringField(record, 'firstName')} ${stringField(record, 'lastName')}`.trim();
  }
  if (resource === 'books') {
    return formatBookTitleForDisplay(stringField(record, 'title'));
  }

  return stringField(record, 'name');
};

const recordOptions = (resource: CatalogueResource, records: CatalogueRecord[]): SelectOption[] => {
  return records.map((record) => ({ value: record.id, label: getRecordLabel(resource, record) }));
};

export const getFields = (
  resource: CatalogueResource,
  references: ReferenceData,
): FieldConfig[] => {
  if (resource === 'authors') {
    return [
      { key: 'firstName', label: 'First name', type: 'text' },
      { key: 'lastName', label: 'Last name', type: 'text', required: true },
      { key: 'alternateNames', label: 'Alternate names', type: 'list' },
      { key: 'birthYear', label: 'Birth year', type: 'number' },
      { key: 'birthYearIsApproximate', label: 'Birth year is approximate', type: 'checkbox' },
      { key: 'deathYear', label: 'Death year', type: 'number' },
      { key: 'deathYearIsApproximate', label: 'Death year is approximate', type: 'checkbox' },
      { key: 'nationality', label: 'Nationality', type: 'text' },
      { key: 'biography', label: 'Biography', type: 'textarea' },
      { key: 'imageUrl', label: 'Image URL', type: 'text' },
    ];
  }

  if (resource === 'books') {
    return [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'subtitle', label: 'Subtitle', type: 'text' },
      { key: 'alternateTitles', label: 'Alternate titles', type: 'list' },
      {
        key: 'authorIds',
        label: 'Authors',
        type: 'multiselect',
        required: true,
        options: recordOptions('authors', references.authors),
      },
      {
        key: 'publisherId',
        label: 'Publisher',
        type: 'select',
        options: recordOptions('publishers', references.publishers),
      },
      { key: 'originYear', label: 'Origin year', type: 'number' },
      { key: 'originYearAdditionalContext', label: 'Origin year context', type: 'textarea' },
      {
        key: 'primaryFormat',
        label: 'Primary format',
        type: 'select',
        required: true,
        options: PRIMARY_FORMATS.map((format) => ({ value: format, label: format })),
      },
      {
        key: 'secondaryCategoryIds',
        label: 'Secondary categories',
        type: 'multiselect',
        options: recordOptions('categories', references.categories),
      },
      {
        key: 'tagIds',
        label: 'Tags',
        type: 'multiselect',
        options: recordOptions('tags', references.tags),
      },
      { key: 'description', label: 'Description', type: 'textarea' },
      { key: 'imageUrl', label: 'Image URL', type: 'text' },
    ];
  }

  if (resource === 'publishers') {
    return [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'alternateNames', label: 'Alternate names', type: 'list' },
      { key: 'country', label: 'Country', type: 'text' },
    ];
  }

  if (resource === 'categories') {
    return [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'description', label: 'Description', type: 'textarea' },
    ];
  }

  return [{ key: 'name', label: 'Name', type: 'text', required: true }];
};

export const createEmptyValues = (fields: FieldConfig[]): Record<string, FormValue> => {
  return fields.reduce<Record<string, FormValue>>((values, field) => {
    values[field.key] =
      field.type === 'multiselect' || field.type === 'list'
        ? []
        : field.type === 'checkbox'
          ? false
          : '';
    return values;
  }, {});
};

export const recordToFormValues = (
  record: CatalogueRecord,
  fields: FieldConfig[],
): Record<string, FormValue> => {
  return fields.reduce<Record<string, FormValue>>((values, field) => {
    const value = record[field.key];
    if (field.type === 'multiselect' || field.type === 'list') {
      values[field.key] = Array.isArray(value)
        ? value.filter((item): item is string => typeof item === 'string')
        : [];
    } else if (field.type === 'checkbox') {
      values[field.key] = typeof value === 'boolean' ? value : false;
    } else {
      values[field.key] =
        typeof value === 'number' ? String(value) : typeof value === 'string' ? value : '';
    }
    return values;
  }, {});
};

export const formValuesToPayload = (
  values: Record<string, FormValue>,
  fields: FieldConfig[],
): Record<string, unknown> => {
  return fields.reduce<Record<string, unknown>>((payload, field) => {
    const value = values[field.key];
    if (field.type === 'number') {
      payload[field.key] = typeof value === 'string' && value ? Number(value) : undefined;
    } else if (field.type === 'list') {
      payload[field.key] = Array.isArray(value)
        ? value
            .filter((item): item is string => typeof item === 'string')
            .map((item) => item.trim())
            .filter((item) => item.length > 0)
        : [];
    } else if (field.type === 'checkbox') {
      payload[field.key] = typeof value === 'boolean' ? value : false;
    } else {
      payload[field.key] = value;
    }
    return payload;
  }, {});
};
