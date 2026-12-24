import { getRecordLabel } from '../catalogue-config';
import type { CatalogueRecord } from '../../../services/catalogue-api';
import { BookDetailTabs, type BookDetailTab } from './book-detail-tabs';
import { PlaceholderImage } from './placeholder-image';
import { ReadingPanel } from './reading-panel';

type BookDetailPageProps = {
  selectedBook: CatalogueRecord | null;
  authorNames: string[];
  authorRecords: CatalogueRecord[];
  publisherName: string;
  categoryNames: string[];
  tagNames: string[];
  activeTab: BookDetailTab;
  onChangeTab: (tab: BookDetailTab) => void;
  onBackToBooks: () => void;
  onEditBook: () => void;
  onDeleteBook: () => void | Promise<void>;
  onReadingProgressSaved?: () => void;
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

  return value.filter(
      (item): item is string =>
          typeof item === 'string' && item.length > 0
  );
};

const renderTabPanelContent = (
    tab: BookDetailTab,
    selectedBook: CatalogueRecord,
    tagNames: string[]
) => {
  if (tab === 'My Notes') {
    return (
        <article className="book-detail-panel">
          <h4>My Notes</h4>
          <p>
            Personal notes are not available yet. You will be able to save
            annotations here.
          </p>
        </article>
    );
  }

  if (tab === 'Discussions') {
    return (
        <article className="book-detail-panel">
          <h4>Discussions</h4>
          <p>
            AI and reader discussions for this title will appear here when
            available.
          </p>
        </article>
    );
  }

  if (tab === 'Journal Entries') {
    return (
        <article className="book-detail-panel">
          <h4>Journal Entries</h4>
          <p>
            Reading journal entries are not available yet. Add userEngagement
            data to populate this area.
          </p>
        </article>
    );
  }

  const description = getStringValue(selectedBook, 'description');
  const alternateTitles = getAlternateTitles(selectedBook);

  return (
      <article className="book-detail-panel book-detail-panel--overview">
        <h4>About the Book</h4>
        <p>{description || 'No overview has been added for this title.'}</p>

        {alternateTitles.length > 0 ? (
            <>
              <h4>Alternate Titles</h4>
              <p>{alternateTitles.join(', ')}</p>
            </>
        ) : null}

        <h4>Tags</h4>
        <div className="book-tag-list">
          {tagNames.length > 0 ? (
              tagNames.map((tagName) => (
                  <span className="book-tag-chip" key={tagName}>
              {tagName}
            </span>
              ))
          ) : (
              <span className="book-tag-chip book-tag-chip--muted">
            No tags
          </span>
          )}
        </div>
      </article>
  );
};

const renderNoSelectionState = () => (
    <article className="book-detail-empty">
      <h3>Select a book</h3>
      <p>Choose a title from the catalogue grid to open its detailed view.</p>
    </article>
);

export const BookDetailPage = ({
                                 selectedBook,
                                 authorNames,
                                 authorRecords,
                                 publisherName,
                                 categoryNames,
                                 tagNames,
                                 activeTab,
                                 onChangeTab,
                                 onBackToBooks,
                                 onEditBook,
                                 onDeleteBook,
                                 onReadingProgressSaved,
                               }: BookDetailPageProps) => {
  if (!selectedBook) {
    return renderNoSelectionState();
  }

  const title = getRecordLabel('books', selectedBook);
  const subtitle = getStringValue(selectedBook, 'subtitle');
  const imageUrl = getStringValue(selectedBook, 'imageUrl');
  const primaryFormat = getStringValue(selectedBook, 'primaryFormat');
  const originYear = selectedBook.originYear;
  const originYearAdditionalContext = getStringValue(selectedBook, 'originYearAdditionalContext');

  const firstAuthor = authorRecords[0];

  const authorBiography =
      firstAuthor && typeof firstAuthor.biography === 'string'
          ? firstAuthor.biography
          : '';

  const authorImageUrl =
      firstAuthor && typeof firstAuthor.imageUrl === 'string'
          ? firstAuthor.imageUrl
          : '';

  return (
      <article className="book-detail-page">
        <div className="book-detail-actions">
          <button type="button" className="book-detail-back" onClick={onBackToBooks}>
            ← Back to Books
          </button>
          <button type="button" className="book-detail-back" onClick={onEditBook}>
            Edit
          </button>
          <button
            type="button"
            className="book-detail-back book-detail-back--danger"
            onClick={() => {
              void onDeleteBook();
            }}
          >
            Delete
          </button>
        </div>

        <div className="book-detail-hero">
          <div className="book-detail-main">
            <div className="book-detail-main__cover">
              <PlaceholderImage
                src={imageUrl || null}
                alt={title}
                placeholderSrc="/images/cover_placeholder.jpeg"
                loading="eager"
              />
            </div>

            <div className="book-detail-main__content">
              <h3>{title}</h3>

              {subtitle ? (
                  <p className="book-detail-main__subtitle">{subtitle}</p>
              ) : null}

              <div className="book-detail-author">
                <PlaceholderImage
                  src={authorImageUrl || null}
                  alt={authorNames[0] || 'Author'}
                  placeholderSrc="/images/author_placeholder.png"
                  className="book-detail-author__portrait"
                  loading="eager"
                />

                <div className="book-detail-author__text">
                  <p className="book-detail-main__author">
                    {authorNames.join(', ') || 'Unknown author'}
                  </p>

                  {authorBiography ? (
                      <p className="book-detail-author__biography">
                        {authorBiography}
                      </p>
                  ) : null}
                </div>
              </div>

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
                  <dd>
                    {categoryNames.length > 0
                        ? categoryNames.join(', ')
                        : '—'}
                  </dd>
                </div>

                <div>
                  <dt>Origin Year</dt>
                  <dd>
                    {typeof originYear === 'number' ? originYear : '—'}
                  </dd>
                </div>

                {originYearAdditionalContext ? (
                    <div>
                      <dt>Additional Context</dt>
                      <dd>{originYearAdditionalContext}</dd>
                    </div>
                ) : null}
              </dl>
            </div>
          </div>

          <ReadingPanel selectedBook={selectedBook} onSaved={onReadingProgressSaved} />
        </div>

        <BookDetailTabs
            activeTab={activeTab}
            onChangeTab={onChangeTab}
        />

        {renderTabPanelContent(activeTab, selectedBook, tagNames)}
      </article>
  );
};