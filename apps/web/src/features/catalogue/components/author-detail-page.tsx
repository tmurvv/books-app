import { BookOpen, Globe2 } from 'lucide-react';
import type { CatalogueRecord } from '../../../services/catalogue-api';
import { getRecordLabel } from '../catalogue-config';
import type { AuthorDetailTab } from './author-detail-tabs';
import { AuthorDetailTabs } from './author-detail-tabs';
import { PlaceholderImage } from './placeholder-image';

type AuthorDetailPageProps = {
  author: CatalogueRecord | null;
  activeTab: AuthorDetailTab;
  onChangeTab: (tab: AuthorDetailTab) => void;
  onBackToAuthors: () => void;
  onEditAuthor: () => void;
  booksByAuthor: CatalogueRecord[];
  myReadingListBookIds: Set<string>;
  finishedBookIds: Set<string>;
  onSelectBook: (book: CatalogueRecord) => void;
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

const getHistoricalPeriod = (record: CatalogueRecord): string => {
  const birthYear = record.birthYear;
  const deathYear = record.deathYear;
  const anchorYear =
    typeof birthYear === 'number' && Number.isInteger(birthYear)
      ? birthYear
      : typeof deathYear === 'number' && Number.isInteger(deathYear)
        ? deathYear
        : null;

  if (anchorYear === null) {
    return '';
  }

  if (anchorYear < 500) {
    return 'Ancient';
  }

  if (anchorYear < 1500) {
    return 'Medieval';
  }

  if (anchorYear < 1800) {
    return 'Early Modern';
  }

  if (anchorYear < 1900) {
    return 'Nineteenth Century';
  }

  if (anchorYear < 1950) {
    return 'Early Twentieth Century';
  }

  return 'Contemporary';
};

const isMissingImageMarker = (value: string): boolean => {
  const normalizedValue = value.trim().toLowerCase();
  return (
    normalizedValue.endsWith('/no_image_available.svg') ||
    normalizedValue.endsWith('no_image_available.svg')
  );
};

const getAuthorPortraitUrl = (author: CatalogueRecord): string | null => {
  const imageUrl = getStringField(author, 'imageUrl').trim();
  if (!imageUrl || isMissingImageMarker(imageUrl)) {
    return null;
  }

  return imageUrl;
};

const getBookImageUrl = (book: CatalogueRecord): string | null => {
  const imageUrl = getStringField(book, 'imageUrl').trim();
  return imageUrl.length > 0 ? imageUrl : null;
};

const getBiographyParagraphs = (author: CatalogueRecord): string[] => {
  const biography = getStringField(author, 'biography').trim();
  if (!biography) {
    return [];
  }

  return biography
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length > 0);
};

const getBiographyIntro = (author: CatalogueRecord): string => {
  const [firstParagraph = ''] = getBiographyParagraphs(author);
  if (firstParagraph.length <= 280) {
    return firstParagraph;
  }

  const clampedText = firstParagraph.slice(0, 277).trimEnd();
  return `${clampedText}…`;
};

const renderReadingListRows = (
  books: CatalogueRecord[],
  finishedBookIds: Set<string>,
  authorName: string,
  onSelectBook: (book: CatalogueRecord) => void,
) => {
  if (books.length === 0) {
    return <p>No books in this list yet.</p>;
  }

  return (
    <div className="author-reading-list">
      {books.map((book) => {
        const isFinished = finishedBookIds.has(book.id);

        return (
          <button
            type="button"
            key={book.id}
            className="author-reading-item"
            onClick={() => onSelectBook(book)}
          >
            <div className="author-reading-item__cover">
              <PlaceholderImage
                src={getBookImageUrl(book)}
                alt={getRecordLabel('books', book)}
                placeholderSrc="/images/cover_placeholder.jpeg"
                loading="lazy"
              />
              {isFinished ? <span className="author-reading-item__finished">✓</span> : null}
            </div>
            <div className="author-reading-item__content">
              <p className="author-reading-item__title">{getRecordLabel('books', book)}</p>
              <p className="author-reading-item__author">{authorName}</p>
              {isFinished ? <span className="author-reading-item__status">✓ Read</span> : null}
            </div>
          </button>
        );
      })}
    </div>
  );
};

const renderMyReadingList = (
  booksByAuthor: CatalogueRecord[],
  myReadingListBookIds: Set<string>,
  finishedBookIds: Set<string>,
  authorName: string,
  onSelectBook: (book: CatalogueRecord) => void,
) => {
  const readingListBooks = booksByAuthor.filter((book) => myReadingListBookIds.has(book.id));
  const completedCount = readingListBooks.filter((book) => finishedBookIds.has(book.id)).length;
  const totalCount = readingListBooks.length;
  const completionPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);

  if (readingListBooks.length === 0) {
    return (
      <article className="book-detail-panel author-detail-panel">
        <div className="author-panel-header">
          <div>
            <h4>My Reading List</h4>
            <p>Books in your Oxford World&apos;s Classics reading goal.</p>
          </div>
          <div className="author-reading-progress">
            <p>0 of 0 read</p>
            <div className="author-reading-progress__track">
              <div className="author-reading-progress__fill" style={{ width: '0%' }} />
            </div>
            <span>0%</span>
          </div>
        </div>
        <p>No Oxford World&apos;s Classics books by this author are in your reading list yet.</p>
      </article>
    );
  }

  return (
    <article className="book-detail-panel author-detail-panel">
      <div className="author-panel-header">
        <div>
          <h4>My Reading List</h4>
          <p>Books in your Oxford World&apos;s Classics reading goal.</p>
        </div>
        <div className="author-reading-progress">
          <p>
            {completedCount} of {totalCount} read
          </p>
          <div className="author-reading-progress__track">
            <div
              className="author-reading-progress__fill"
              style={{ width: `${completionPercent}%` }}
            />
          </div>
          <span>{completionPercent}%</span>
        </div>
      </div>
      {renderReadingListRows(readingListBooks, finishedBookIds, authorName, onSelectBook)}
    </article>
  );
};

const renderCompleteWorks = (
  booksByAuthor: CatalogueRecord[],
  myReadingListBookIds: Set<string>,
  finishedBookIds: Set<string>,
  authorName: string,
  onSelectBook: (book: CatalogueRecord) => void,
) => {
  const representedBooks = booksByAuthor.filter((book) => myReadingListBookIds.has(book.id));
  const otherBooks = booksByAuthor.filter((book) => !myReadingListBookIds.has(book.id));

  return (
    <article className="book-detail-panel author-detail-panel">
      <h4>Complete Works</h4>
      {representedBooks.length > 0 ? (
        <>
          <h5 className="author-detail-section-title">Represented in My Reading List</h5>
          {renderReadingListRows(representedBooks, finishedBookIds, authorName, onSelectBook)}
        </>
      ) : null}
      {otherBooks.length > 0 ? (
        <>
          <h5 className="author-detail-section-title">Other Works</h5>
          {renderReadingListRows(otherBooks, finishedBookIds, authorName, onSelectBook)}
        </>
      ) : null}
      {booksByAuthor.length === 0 ? (
        <p>No books by this author are currently in the catalogue.</p>
      ) : null}
    </article>
  );
};

const renderBiography = (author: CatalogueRecord) => {
  const biographyParagraphs = getBiographyParagraphs(author);

  return (
    <article className="book-detail-panel book-detail-panel--overview author-detail-panel">
      <h4>Biography</h4>
      {biographyParagraphs.length > 0 ? (
        <div className="author-biography">
          {biographyParagraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      ) : (
        <p>No biography has been added for this author yet.</p>
      )}
    </article>
  );
};

const renderNoSelectionState = () => (
  <article className="book-detail-empty">
    <h3>Select an author</h3>
    <p>Choose an author from the catalogue grid to open their detailed view.</p>
  </article>
);

export const AuthorDetailPage = ({
  author,
  activeTab,
  onChangeTab,
  onBackToAuthors,
  onEditAuthor,
  booksByAuthor,
  myReadingListBookIds,
  finishedBookIds,
  onSelectBook,
}: AuthorDetailPageProps) => {
  if (!author) {
    return renderNoSelectionState();
  }

  const authorName = getRecordLabel('authors', author);
  const portraitUrl = getAuthorPortraitUrl(author);
  const lifespan = getLifespanLabel(author);
  const nationality = getStringField(author, 'nationality').trim();
  const literaryPeriod = getHistoricalPeriod(author);
  const biographyIntro = getBiographyIntro(author);

  return (
    <article className="book-detail-page author-detail-page">
      <div className="book-detail-actions">
        <button type="button" className="book-detail-back" onClick={onBackToAuthors}>
          ← Back to Authors
        </button>
        <button type="button" className="book-detail-back" onClick={onEditAuthor}>
          Edit
        </button>
      </div>

      <div className="book-detail-hero author-detail-hero">
        <div className="book-detail-main author-detail-main">
          <div className="book-detail-main__cover author-detail-main__cover">
            <PlaceholderImage
              src={portraitUrl}
              alt={authorName}
              placeholderSrc="/images/author_placeholder.png"
              loading="eager"
            />
          </div>

          <div className="book-detail-main__content">
            <h3>{authorName}</h3>
            <p className="author-detail-main__dates">{lifespan}</p>
            <div className="author-detail-main__divider" />
            <div className="author-detail-main__meta-line">
              {nationality ? (
                <p className="author-detail-main__meta-item">
                  <Globe2 size={19} />
                  <span>Nationality: {nationality}</span>
                </p>
              ) : null}
              {literaryPeriod ? (
                <p className="author-detail-main__meta-item">
                  <BookOpen size={19} />
                  <span>Literary Period: {literaryPeriod}</span>
                </p>
              ) : null}
            </div>
            {biographyIntro ? <p className="author-detail-main__intro">{biographyIntro}</p> : null}
          </div>
        </div>
        <aside className="author-detail-illustration" aria-hidden="true">
          <img
            src="/images/author-detail-monastery.png"
            alt=""
            className="author-detail-illustration__image"
            loading="eager"
            decoding="async"
          />
        </aside>
      </div>

      <AuthorDetailTabs activeTab={activeTab} onChangeTab={onChangeTab} />

      {activeTab === 'My Reading List'
        ? renderMyReadingList(
            booksByAuthor,
            myReadingListBookIds,
            finishedBookIds,
            authorName,
            onSelectBook,
          )
        : null}
      {activeTab === 'Complete Works'
        ? renderCompleteWorks(
            booksByAuthor,
            myReadingListBookIds,
            finishedBookIds,
            authorName,
            onSelectBook,
          )
        : null}
      {activeTab === 'Biography' ? renderBiography(author) : null}
    </article>
  );
};
