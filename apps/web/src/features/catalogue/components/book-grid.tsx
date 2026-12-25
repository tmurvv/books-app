import type { CatalogueRecord } from '../../../services/catalogue-api';
import { getRecordLabel } from '../catalogue-config';
import { PlaceholderImage } from './placeholder-image';

type BookGridProps = {
  records: CatalogueRecord[];
  authorLabelById: Map<string, string>;
  selectedSort: 'title' | 'authorThenTitle' | 'originYearThenTitle';
  selectedBookId: string | null;
  onSelectBook: (record: CatalogueRecord) => void;
};

const getImageUrl = (record: CatalogueRecord): string | null => {
  const imageUrl = record.imageUrl;
  return typeof imageUrl === 'string' && imageUrl.trim().length > 0 ? imageUrl : null;
};

const getOriginYearLabel = (record: CatalogueRecord): string => {
  const originYear = record.originYear;
  if (typeof originYear !== 'number' || !Number.isInteger(originYear)) {
    return '';
  }

  if (originYear < 0) {
    return `${Math.abs(originYear)} BCE`;
  }

  return String(originYear);
};

export const BookGrid = ({
  records,
  authorLabelById,
  selectedSort,
  selectedBookId,
  onSelectBook,
}: BookGridProps) => {
  const getAuthorNames = (record: CatalogueRecord): string => {
    const authorIds = record.authorIds;
    if (!Array.isArray(authorIds)) {
      return '';
    }

    return authorIds
      .filter((authorId): authorId is string => typeof authorId === 'string')
      .map((authorId) => authorLabelById.get(authorId))
      .filter(
        (authorName): authorName is string =>
          typeof authorName === 'string' && authorName.length > 0,
      )
      .join(', ');
  };

  const renderCards = (bookRecords: CatalogueRecord[]) => {
    return (
      <div className="book-grid">
        {bookRecords.map((record) => {
          const imageUrl = getImageUrl(record);
          const isSelected = selectedBookId === record.id;
          const authorNames = getAuthorNames(record);
          const originYearLabel = getOriginYearLabel(record);

          return (
            <button
              type="button"
              key={record.id}
              className={['book-card', isSelected ? 'is-selected' : ''].filter(Boolean).join(' ')}
              onClick={() => onSelectBook(record)}
            >
              <div className="book-card__cover">
                <PlaceholderImage
                  src={imageUrl}
                  alt={getRecordLabel('books', record)}
                  placeholderSrc="/images/cover_placeholder.jpeg"
                  loading="lazy"
                />
              </div>
              <p className="book-card__title">
                <span>{getRecordLabel('books', record)}</span>
                {originYearLabel ? (
                  <span className="book-card__origin-year"> {originYearLabel}</span>
                ) : null}
              </p>
              <p className="book-card__author">{authorNames || 'Unknown author'}</p>
            </button>
          );
        })}
      </div>
    );
  };

  if (selectedSort !== 'originYearThenTitle') {
    return renderCards(records);
  }

  const recordsWithOriginYear = records.filter((record) => {
    return typeof record.originYear === 'number' && Number.isInteger(record.originYear);
  });
  const recordsWithoutOriginYear = records.filter((record) => {
    return typeof record.originYear !== 'number' || !Number.isInteger(record.originYear);
  });

  if (recordsWithoutOriginYear.length === 0 || recordsWithOriginYear.length === 0) {
    return renderCards(records);
  }

  return (
    <div className="book-grid-groups">
      {renderCards(recordsWithOriginYear)}
      <div className="book-grid-group book-grid-group--missing-origin-year">
        <p className="book-grid-group__label">Origin Year Not Found</p>
        {renderCards(recordsWithoutOriginYear)}
      </div>
    </div>
  );
};
