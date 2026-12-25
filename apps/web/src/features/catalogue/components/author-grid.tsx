import type { CatalogueRecord } from '../../../services/catalogue-api';
import { getRecordLabel } from '../catalogue-config';
import { PlaceholderImage } from './placeholder-image';

type AuthorViewMode = 'grid' | 'list';

type AuthorGridProps = {
  records: CatalogueRecord[];
  viewMode: AuthorViewMode;
  selectedAuthorId: string | null;
  onSelectAuthor: (record: CatalogueRecord) => void;
};

const getStringField = (record: CatalogueRecord, key: string): string => {
  const value = record[key];
  return typeof value === 'string' ? value : '';
};

const formatYearValue = (value: number): string => {
  if (value < 0) {
    return `${Math.abs(value)} BCE`;
  }

  return String(value);
};

const getYearField = (record: CatalogueRecord, key: 'birthYear' | 'deathYear'): string => {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return '';
  }

  const approximateKey = key === 'birthYear' ? 'birthYearIsApproximate' : 'deathYearIsApproximate';
  const isApproximate = record[approximateKey] === true;
  return `${isApproximate ? 'c.' : ''}${formatYearValue(value)}`;
};

const getLifespanLabel = (record: CatalogueRecord): string => {
  const birthYear = getYearField(record, 'birthYear');
  const deathYear = getYearField(record, 'deathYear');
  if (birthYear && deathYear) {
    return `${birthYear}-${deathYear}`;
  }

  if (birthYear) {
    return `${birthYear}-?`;
  }

  if (deathYear) {
    return `?-${deathYear}`;
  }

  return '—';
};

const isMissingImageMarker = (value: string): boolean => {
  const normalizedValue = value.trim().toLowerCase();
  return (
    normalizedValue.endsWith('/no_image_available.svg') ||
    normalizedValue.endsWith('no_image_available.svg')
  );
};

const getAuthorPortraitUrl = (record: CatalogueRecord): string | null => {
  const imageUrl = getStringField(record, 'imageUrl').trim();
  if (!imageUrl || isMissingImageMarker(imageUrl)) {
    return null;
  }

  return imageUrl;
};

export const AuthorGrid = ({
  records,
  viewMode,
  selectedAuthorId,
  onSelectAuthor,
}: AuthorGridProps) => {
  if (viewMode === 'list') {
    return (
      <div className="author-list">
        {records.map((record) => {
          const years = getLifespanLabel(record);
          const imageUrl = getAuthorPortraitUrl(record);
          const isSelected = selectedAuthorId === record.id;

          return (
            <button
              type="button"
              key={record.id}
              className={['author-list-item', isSelected ? 'is-selected' : '']
                .filter(Boolean)
                .join(' ')}
              onClick={() => onSelectAuthor(record)}
            >
              <div className="author-list-item__portrait">
                <PlaceholderImage
                  src={imageUrl}
                  alt={getRecordLabel('authors', record)}
                  placeholderSrc="/images/author_placeholder.png"
                  loading="lazy"
                />
              </div>
              <div className="author-list-item__content">
                <p className="author-list-item__name">{getRecordLabel('authors', record)}</p>
                <p className="author-list-item__meta">{years}</p>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="author-grid">
      {records.map((record) => {
        const years = getLifespanLabel(record);
        const imageUrl = getAuthorPortraitUrl(record);
        const isSelected = selectedAuthorId === record.id;

        return (
          <button
            type="button"
            key={record.id}
            className={['author-card', isSelected ? 'is-selected' : ''].filter(Boolean).join(' ')}
            onClick={() => onSelectAuthor(record)}
          >
            <div className="author-card__portrait">
              <PlaceholderImage
                src={imageUrl}
                alt={getRecordLabel('authors', record)}
                placeholderSrc="/images/author_placeholder.png"
                loading="lazy"
              />
            </div>
            <p className="author-card__name">{getRecordLabel('authors', record)}</p>
            <p className="author-card__years">{years}</p>
          </button>
        );
      })}
    </div>
  );
};
