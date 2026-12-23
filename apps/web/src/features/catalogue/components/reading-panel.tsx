import { useEffect, useMemo, useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { CatalogueRecord } from '../../../services/catalogue-api';
import { getUserEngagement, updateUserEngagement } from '../../../services/catalogue-api';

type ReadingPanelProps = {
  selectedBook: CatalogueRecord;
  onSaved?: () => void;
};

const readingStatuses = ['Not Started', 'Reading', 'Paused', 'Finished'] as const;
const acquisitionStatuses = ['Not Yet', 'Owned', 'Borrowed', 'Wishlist', 'No', 'Not Interested'] as const;

const toDateInputValue = (value: string | null | undefined): string => {
  if (!value) {
    return '';
  }

  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) {
    return '';
  }

  return parsedDate.toISOString().slice(0, 10);
};

const toSafeString = (value: unknown): string => {
  return typeof value === 'string' ? value : '';
};

const toNonNegativeIntegerString = (value: unknown): string => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return '';
  }

  return String(value);
};

const toPositiveIntegerString = (value: unknown): string => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    return '';
  }

  return String(value);
};

export const ReadingPanel = ({ selectedBook, onSaved }: ReadingPanelProps) => {
  const [readingStatus, setReadingStatus] = useState('Not Started');
  const [acquisitionStatus, setAcquisitionStatus] = useState('Not Yet');
  const [pagesRead, setPagesRead] = useState('');
  const [totalPages, setTotalPages] = useState('');
  const [startedOn, setStartedOn] = useState('');
  const [finishedOn, setFinishedOn] = useState('');
  const [isDateUncertain, setIsDateUncertain] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [showSavedConfirmation, setShowSavedConfirmation] = useState(false);

  useEffect(() => {
    let isCancelled = false;
    setLoading(true);
    setErrorMessage('');
    setShowSavedConfirmation(false);

    void getUserEngagement(selectedBook.id)
        .then((userEngagement) => {
          if (isCancelled) {
            return;
          }

          if (!userEngagement) {
            setReadingStatus('Not Started');
            setAcquisitionStatus('Not Yet');
            setPagesRead('');
            setTotalPages('');
            setStartedOn('');
            setFinishedOn('');
            setIsDateUncertain(false);
            return;
          }

          const loadedReadingStatus = toSafeString(userEngagement.readingStatus) || 'Not Started';
          const loadedTotalPages = toPositiveIntegerString(userEngagement.totalPages);
          const loadedDateUncertain = userEngagement.dateReadUncertain === true;

          setReadingStatus(loadedReadingStatus);
          setAcquisitionStatus(toSafeString(userEngagement.acquisitionStatus) || 'Not Yet');
          setTotalPages(loadedTotalPages);
          setPagesRead(
              loadedReadingStatus === 'Finished' && !loadedTotalPages
                  ? ''
                  : toNonNegativeIntegerString(userEngagement.currentPage),
          );
          setStartedOn(toDateInputValue(userEngagement.dateStarted));
          setFinishedOn(toDateInputValue(userEngagement.dateFinished));
          setIsDateUncertain(loadedDateUncertain);
        })
        .catch((error: unknown) => {
          if (isCancelled) {
            return;
          }

          setErrorMessage(error instanceof Error ? error.message : 'Unable to load reading progress');
        })
        .finally(() => {
          if (!isCancelled) {
            setLoading(false);
          }
        });

    return () => {
      isCancelled = true;
    };
  }, [selectedBook.id]);

  const progress = useMemo(() => {
    if (readingStatus === 'Finished') {
      return 100;
    }

    const read = Number(pagesRead);
    const total = Number(totalPages);

    if (!pagesRead || !totalPages || !Number.isFinite(read) || !Number.isFinite(total) || total <= 0) {
      return 0;
    }

    return Math.min(100, Math.max(0, Math.round((read / total) * 100)));
  }, [pagesRead, readingStatus, totalPages]);

  const progressSummary = useMemo(() => {
    if (readingStatus === 'Finished') {
      if (totalPages) {
        return pagesRead ? `${pagesRead} of ${totalPages} pages` : `All of ${totalPages} pages`;
      }

      return 'All';
    }

    if (pagesRead && totalPages) {
      return `${pagesRead} of ${totalPages} pages`;
    }

    return 'Enter page count';
  }, [pagesRead, readingStatus, totalPages]);

  const shouldShowAllPagesRead = readingStatus === 'Finished' && !totalPages;

  const handlePagesReadChange = (value: string) => {
    const nextValue = value === '' ? '' : String(Math.max(0, Math.floor(Number(value))));
    setPagesRead(nextValue);
    setShowSavedConfirmation(false);
    setErrorMessage('');
  };

  const handleTotalPagesChange = (value: string) => {
    const nextTotal = value === '' ? '' : String(Math.max(1, Math.floor(Number(value))));
    setTotalPages(nextTotal);

    if (nextTotal && pagesRead && Number(pagesRead) > Number(nextTotal)) {
      setPagesRead(nextTotal);
    }

    setShowSavedConfirmation(false);
    setErrorMessage('');
  };

  const saveProgress = () => {
    const currentPage = pagesRead ? Number(pagesRead) : 0;
    const pageTotal = totalPages ? Number(totalPages) : 0;

    if (!Number.isInteger(currentPage) || currentPage < 0) {
      setErrorMessage('Pages read must be a non-negative whole number.');
      return;
    }

    if (!Number.isInteger(pageTotal) || pageTotal < 0) {
      setErrorMessage('Total pages must be a non-negative whole number.');
      return;
    }

    if (pageTotal > 0 && currentPage > pageTotal) {
      setErrorMessage('Pages read cannot be greater than total pages.');
      return;
    }

    setSaving(true);
    setErrorMessage('');
    setShowSavedConfirmation(false);

    void updateUserEngagement(selectedBook.id, {
      acquisitionStatus,
      readingStatus,
      currentPage,
      totalPages: pageTotal,
      dateReadUncertain: isDateUncertain,
      dateStarted: isDateUncertain ? null : startedOn || null,
      dateFinished: isDateUncertain ? null : finishedOn || null,
    })
        .then(() => {
          setShowSavedConfirmation(true);
          onSaved?.();
        })
        .catch((error: unknown) => {
          setErrorMessage(error instanceof Error ? error.message : 'Unable to save reading progress');
        })
        .finally(() => {
          setSaving(false);
        });
  };

  return (
      <aside className="reading-panel" aria-labelledby="reading-panel-title">
        <h3 id="reading-panel-title" className="reading-panel__heading">
          <BookOpen aria-hidden="true" />
          My Reading
        </h3>

        <div className="reading-panel__field-grid">
          <label className="reading-panel__field">
            <span>Reading Status</span>
            <select
                value={readingStatus}
                onChange={(event) => {
                  setReadingStatus(event.target.value);
                  setShowSavedConfirmation(false);
                }}
            >
              {readingStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
              ))}
            </select>
          </label>

          <label className="reading-panel__field">
            <span>Acquisition Status</span>
            <select
                value={acquisitionStatus}
                onChange={(event) => {
                  setAcquisitionStatus(event.target.value);
                  setShowSavedConfirmation(false);
                }}
            >
              {acquisitionStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
              ))}
            </select>
          </label>
        </div>

        <div className="reading-panel__progress">
          <div className="reading-panel__progress-labels">
            <strong>Progress</strong>
            <span>{progressSummary}</span>
          </div>

          <div
              className="reading-panel__progress-track"
              role="progressbar"
              aria-label="Reading progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
          >
            <span style={{ width: `${progress}%` }} />
          </div>

          <span className="reading-panel__percentage">{progress}%</span>

          <div className="reading-panel__page-inputs">
            <label className="reading-panel__field">
              <span>Pages read</span>
              {shouldShowAllPagesRead ? (
                  <input type="text" value="All" readOnly aria-readonly="true" />
              ) : (
                  <input
                      type="number"
                      min="0"
                      max={totalPages || undefined}
                      value={pagesRead}
                      onChange={(event) => handlePagesReadChange(event.target.value)}
                      placeholder="0"
                  />
              )}
            </label>

            <label className="reading-panel__field">
              <span>Total pages</span>
              <input
                  type="number"
                  min="1"
                  value={totalPages}
                  onChange={(event) => handleTotalPagesChange(event.target.value)}
                  placeholder="—"
              />
            </label>
          </div>
        </div>

        <section className="reading-panel__dates" aria-labelledby="reading-dates-title">
          <div className="reading-panel__dates-header">
            <h4 id="reading-dates-title" className="reading-panel__dates-title">
              Reading Dates
            </h4>

            <div className="reading-panel__uncertain-toggle">
              <span>Not sure</span>
              <button
                  type="button"
                  className={[
                    'reading-panel__toggle-switch',
                    isDateUncertain ? 'is-on' : '',
                  ].filter(Boolean).join(' ')}
                  role="switch"
                  aria-checked={isDateUncertain}
                  aria-label="Not sure about the reading dates"
                  onClick={() => {
                    setIsDateUncertain((current) => !current);
                    setShowSavedConfirmation(false);
                    setErrorMessage('');
                  }}
              >
                <span className="reading-panel__toggle-thumb" />
              </button>
            </div>
          </div>

          {isDateUncertain ? (
            <img
              className="reading-panel__not-sure-image"
              src="/images/not_sure.png"
              alt="Date uncertain"
            />
          ) : (
              <>
                <label className="reading-panel__date-field">
                  <span>Started</span>
                  <input
                      type="date"
                      value={startedOn}
                      onChange={(event) => {
                        setStartedOn(event.target.value);
                        setShowSavedConfirmation(false);
                      }}
                  />
                </label>

                <label className="reading-panel__date-field">
                  <span>Finished</span>
                  <input
                      type="date"
                      value={finishedOn}
                      onChange={(event) => {
                        setFinishedOn(event.target.value);
                        setShowSavedConfirmation(false);
                      }}
                  />
                </label>
              </>
          )}
        </section>

        <button
            className="reading-panel__update"
            type="button"
            onClick={saveProgress}
            disabled={loading || saving}
        >
          {loading ? 'Loading…' : saving ? 'Saving…' : 'Update Progress'}
        </button>

        {errorMessage ? (
            <p className="reading-panel__local-note" role="status">
              {errorMessage}
            </p>
        ) : null}

        {showSavedConfirmation && !errorMessage ? (
            <p className="reading-panel__local-note" role="status">
              Reading progress saved.
            </p>
        ) : null}
      </aside>
  );
};