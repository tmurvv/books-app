import type { CatalogueRecord } from '../../../services/catalogue-api';
import { getRecordLabel } from '../catalogue-config';
import { PlaceholderImage } from './placeholder-image';

type BookGridProps = {
  records: CatalogueRecord[];
  authorLabelById: Map<string, string>;
  selectedBookId: string | null;
  onSelectBook: (record: CatalogueRecord) => void;
};

const getImageUrl = (record: CatalogueRecord): string | null => {
  const imageUrl = record.imageUrl;
  return typeof imageUrl === 'string' && imageUrl.trim().length > 0 ? imageUrl : null;
};

export const BookGrid = ({
  records,
  authorLabelById,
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

  return (
    <div className="book-grid">
      {records.map((record) => {
        const imageUrl = getImageUrl(record);
        const isSelected = selectedBookId === record.id;
        const authorNames = getAuthorNames(record);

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
            <p className="book-card__title">{getRecordLabel('books', record)}</p>
            <p className="book-card__author">{authorNames || 'Unknown author'}</p>
          </button>
        );
      })}
    </div>
  );
};
