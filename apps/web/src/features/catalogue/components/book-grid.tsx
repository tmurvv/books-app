import type { CatalogueRecord } from '../../../services/catalogue-api';
import { getRecordLabel } from '../catalogue-config';

type BookGridProps = {
  records: CatalogueRecord[];
  selectedBookId: string | null;
  onSelectBook: (record: CatalogueRecord) => void;
};

const getImageUrl = (record: CatalogueRecord): string | null => {
  const imageUrl = record.imageUrl;
  return typeof imageUrl === 'string' && imageUrl.trim().length > 0 ? imageUrl : null;
};

export const BookGrid = ({ records, selectedBookId, onSelectBook }: BookGridProps) => {
  return (
    <div className="book-grid">
      {records.map((record) => {
        const imageUrl = getImageUrl(record);
        const isSelected = selectedBookId === record.id;

        return (
          <button
            type="button"
            key={record.id}
            className={['book-card', isSelected ? 'is-selected' : ''].filter(Boolean).join(' ')}
            onClick={() => onSelectBook(record)}
          >
            <div className="book-card__cover">
              {imageUrl ? <img src={imageUrl} alt={getRecordLabel('books', record)} /> : <span>No Cover</span>}
            </div>
            <p className="book-card__title">{getRecordLabel('books', record)}</p>
          </button>
        );
      })}
    </div>
  );
};
