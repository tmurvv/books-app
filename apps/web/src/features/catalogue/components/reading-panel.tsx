import type { CatalogueRecord } from '../../../services/catalogue-api';

type ReadingPanelProps = {
  selectedBook: CatalogueRecord | null;
  authorNames: string[];
  categoryNames: string[];
};

const getStringValue = (record: CatalogueRecord, key: string): string => {
  const value = record[key];
  return typeof value === 'string' ? value : '';
};

export const ReadingPanel = ({ selectedBook, authorNames, categoryNames }: ReadingPanelProps) => {
  if (!selectedBook) {
    return (
      <aside className="reading-panel">
        <h3>My Reading</h3>
        <p>Select a book to view its details.</p>
        <p className="reading-panel__empty-state">
          userEngagement data is not loaded yet, so reading progress will appear here once records
          are created.
        </p>
      </aside>
    );
  }

  const subtitle = getStringValue(selectedBook, 'subtitle');
  const description = getStringValue(selectedBook, 'description');
  const primaryFormat = getStringValue(selectedBook, 'primaryFormat');
  const originYear = selectedBook.originYear;

  return (
    <aside className="reading-panel">
      <h3>{getStringValue(selectedBook, 'title')}</h3>
      {subtitle ? <p className="reading-panel__subtitle">{subtitle}</p> : null}
      <dl className="reading-panel__meta">
        <div>
          <dt>Author</dt>
          <dd>{authorNames.length > 0 ? authorNames.join(', ') : '—'}</dd>
        </div>
        <div>
          <dt>Primary Format</dt>
          <dd>{primaryFormat || '—'}</dd>
        </div>
        <div>
          <dt>Categories</dt>
          <dd>{categoryNames.length > 0 ? categoryNames.join(', ') : '—'}</dd>
        </div>
        <div>
          <dt>Publication</dt>
          <dd>{typeof originYear === 'number' ? originYear : '—'}</dd>
        </div>
      </dl>
      {description ? <p>{description}</p> : null}
      <div className="reading-panel__empty-state">
        <strong>Reading panel pending data:</strong> no userEngagement record yet for this book.
      </div>
    </aside>
  );
};
