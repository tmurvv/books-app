import { getRecordLabel } from '../catalogue-config';
import type { CatalogueRecord } from '../../../services/catalogue-api';
import { BookDetailTabs, type BookDetailTab } from './book-detail-tabs';
import { ReadingPanel } from './reading-panel';

type BookDetailPageProps = {
  selectedBook: CatalogueRecord | null;
  authorNames: string[];
  categoryNames: string[];
  tagNames: string[];
  publisherName: string;
  activeTab: BookDetailTab;
  onChangeTab: (tab: BookDetailTab) => void;
};

const getStringValue = (record: CatalogueRecord, key: string): string => {
  const value = record[key];
  return typeof value === 'string' ? value : '';
};

const getAlternateTitles = (record: CatalogueRecord): string[] => {
  const value = record.alternateTitles;
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string' && item.length > 0);
};

const renderTabPanelContent = (tab: BookDetailTab, selectedBook: CatalogueRecord, tagNames: string[]) => {
  if (tab === 'My Notes') {
    return (
      <article className="book-detail-panel">
        <h4>My Notes</h4>
        <p>Personal notes are not available yet. You will be able to save annotations here.</p>
      </article>
    );
  }

  if (tab === 'Discussions') {
    return (
      <article className="book-detail-panel">
        <h4>Discussions</h4>
        <p>AI and reader discussions for this title will appear here when available.</p>
      </article>
    );
  }

  if (tab === 'Journal Entries') {
    return (
      <article className="book-detail-panel">
        <h4>Journal Entries</h4>
        <p>Reading journal entries are not available yet. Add userEngagement data to populate this area.</p>
      </article>
    );
  }

  const description = getStringValue(selectedBook, 'description');
  const alternateTitles = getAlternateTitles(selectedBook);

  return (
    <article className="book-detail-panel book-detail-panel--overview">
      <h4>About the Book</h4>
      <p>{description || 'No overview has been added for this title.'}</p>
      <h4>Alternate Titles</h4>
      <p>{alternateTitles.length > 0 ? alternateTitles.join(', ') : 'None'}</p>
      <h4>Tags</h4>
      <div className="book-tag-list">
        {tagNames.length > 0 ? (
          tagNames.map((tagName) => <span className="book-tag-chip" key={tagName}>{tagName}</span>)
        ) : (
          <span className="book-tag-chip book-tag-chip--muted">No tags</span>
        )}
      </div>
    </article>
  );
};

const renderNoSelectionState = () => {
  return (
    <article className="book-detail-empty">
      <h3>Select a book</h3>
      <p>Choose a title from the catalogue grid to open its detailed view.</p>
    </article>
  );
};

export const BookDetailPage = ({
  selectedBook,
  authorNames,
  categoryNames,
  tagNames,
  publisherName,
  activeTab,
  onChangeTab,
}: BookDetailPageProps) => {
  if (!selectedBook) {
    return renderNoSelectionState();
  }

  const title = getRecordLabel('books', selectedBook);
  const subtitle = getStringValue(selectedBook, 'subtitle');
  const imageUrl = getStringValue(selectedBook, 'imageUrl');
  const primaryFormat = getStringValue(selectedBook, 'primaryFormat');
  const originYear = selectedBook.originYear;

  return (
    <article className="book-detail-page">
      <div className="book-detail-hero">
        <div className="book-detail-main">
          <div className="book-detail-main__cover">
            {imageUrl ? <img src={imageUrl} alt={title} /> : <span>No Cover</span>}
          </div>
          <div className="book-detail-main__content">
            <h3>{title}</h3>
            {subtitle ? <p className="book-detail-main__subtitle">{subtitle}</p> : null}
            <p className="book-detail-main__author">{authorNames.join(', ') || 'Unknown author'}</p>
            <dl className="book-detail-main__meta">
              <div>
                <dt>Publisher</dt>
                <dd>{publisherName || '—'}</dd>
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
          </div>
        </div>
        <ReadingPanel
          selectedBook={selectedBook}
          authorNames={authorNames}
          categoryNames={categoryNames}
        />
      </div>
      <BookDetailTabs activeTab={activeTab} onChangeTab={onChangeTab} />
      {renderTabPanelContent(activeTab, selectedBook, tagNames)}
    </article>
  );
};
