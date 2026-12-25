import { useEffect, useMemo, useState } from 'react';
import {
  listCatalogueRecords,
  listUserEngagementRecords,
  type CatalogueRecord,
  type UserEngagementRecord,
} from '../../../services/catalogue-api';

type QuarterKey = {
  year: number;
  quarter: 1 | 2 | 3 | 4;
};

type QuarterPoint = {
  key: string;
  label: string;
  quarter: QuarterKey;
  finishedCount: number;
  cumulativeFinishedCount: number;
  percentRead: number;
  cumulativeFinishedTitles: string[];
};

type QuarterlyProgressData = {
  chartPoints: QuarterPoint[];
  summaryPoints: QuarterPoint[];
};

type FormatPoint = {
  key: string;
  formatName: string;
  totalCount: number;
  finishedCount: number;
  finishedPercent: number;
};

type OwcQuarterlyProgressGraphProps = {
  onSelectFormat?: (formatName: string) => void;
};

const UNCERTAIN_FINISHED_DATE = new Date(1980, 0, 1);
const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const BLOOM_CANON_TAG_NAME = 'bloom canon';
const PERSONAL_COLLECTION_TAG_NAME = 'personal collection';

const getStringValue = (record: CatalogueRecord, key: string): string => {
  const value = record[key];
  return typeof value === 'string' ? value.trim() : '';
};

const getStringArrayValue = (record: CatalogueRecord, key: string): string[] => {
  const value = record[key];
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((item): item is string => typeof item === 'string');
};

const getTagName = (tag: CatalogueRecord): string => {
  const normalizedName = getStringValue(tag, 'normalizedName').toLowerCase();
  if (normalizedName) {
    return normalizedName;
  }

  return getStringValue(tag, 'name').toLowerCase();
};

const getDefaultSelectedTagIds = (tags: CatalogueRecord[]): Set<string> => {
  return new Set(
    tags
      .filter((tag) => {
        const tagName = getTagName(tag);
        return tagName === BLOOM_CANON_TAG_NAME || tagName === PERSONAL_COLLECTION_TAG_NAME;
      })
      .map((tag) => tag.id),
  );
};

const toQuarterKey = (date: Date): QuarterKey => {
  const monthIndex = date.getMonth();
  const quarter = (Math.floor(monthIndex / 3) + 1) as QuarterKey['quarter'];
  return { year: date.getFullYear(), quarter };
};

const toQuarterKeyFromYearAndMonth = (year: number, monthIndex: number): QuarterKey => {
  const quarter = (Math.floor(monthIndex / 3) + 1) as QuarterKey['quarter'];
  return { year, quarter };
};

const toQuarterKeyFromDateValue = (value: string): QuarterKey | null => {
  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(value);
  if (dateOnlyMatch) {
    const year = Number.parseInt(dateOnlyMatch[1], 10);
    const month = Number.parseInt(dateOnlyMatch[2], 10);
    if (Number.isInteger(year) && month >= 1 && month <= 12) {
      return toQuarterKeyFromYearAndMonth(year, month - 1);
    }
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return toQuarterKeyFromYearAndMonth(date.getUTCFullYear(), date.getUTCMonth());
};

const quarterKeyToNumber = (quarter: QuarterKey): number => {
  return quarter.year * 4 + quarter.quarter;
};

const addQuarters = (quarter: QuarterKey, quarterOffset: number): QuarterKey => {
  return numberToQuarterKey(quarterKeyToNumber(quarter) + quarterOffset);
};

const numberToQuarterKey = (value: number): QuarterKey => {
  const quarter = ((value - 1) % 4) + 1;
  const year = Math.floor((value - 1) / 4);
  return { year, quarter: quarter as QuarterKey['quarter'] };
};

const formatQuarterLabel = (quarter: QuarterKey): string => {
  return `Q${quarter.quarter} ${quarter.year}`;
};

const getCurrentQuarter = (): QuarterKey => {
  return toQuarterKey(new Date());
};

const getQuarterRange = (start: QuarterKey, end: QuarterKey): QuarterKey[] => {
  const startValue = quarterKeyToNumber(start);
  const endValue = quarterKeyToNumber(end);
  const quarterCount = Math.max(endValue - startValue + 1, 1);

  return Array.from({ length: quarterCount }, (_, index) => {
    return numberToQuarterKey(startValue + index);
  });
};

const getQuarterForFinishedRecord = (record: UserEngagementRecord): QuarterKey | null => {
  if (record.readingStatus !== 'Finished') {
    return null;
  }

  if (record.dateReadUncertain === true || !record.dateFinished) {
    return toQuarterKey(UNCERTAIN_FINISHED_DATE);
  }

  return toQuarterKeyFromDateValue(record.dateFinished) ?? toQuarterKey(UNCERTAIN_FINISHED_DATE);
};

const buildQuarterPoints = (
  startQuarter: QuarterKey,
  endQuarter: QuarterKey,
  finishedQuarterCounts: Map<number, number>,
  finishedBooksByQuarter: Array<{ quarterNumber: number; title: string }>,
  totalOwcBooks: number,
): QuarterPoint[] => {
  const quarterRange = getQuarterRange(startQuarter, endQuarter);
  const startQuarterNumber = quarterKeyToNumber(startQuarter);
  const cumulativeBeforeStart = Array.from(finishedQuarterCounts.entries()).reduce(
    (total, [quarterNumber, count]) => {
      return quarterNumber < startQuarterNumber ? total + count : total;
    },
    0,
  );
  let runningFinishedTotal = cumulativeBeforeStart;

  return quarterRange.map((quarter) => {
    const quarterNumber = quarterKeyToNumber(quarter);
    const finishedCount = finishedQuarterCounts.get(quarterNumber) ?? 0;
    runningFinishedTotal += finishedCount;
    const percentRead = Math.min((runningFinishedTotal / totalOwcBooks) * 100, 100);
    const cumulativeFinishedTitles = finishedBooksByQuarter
      .filter((book) => book.quarterNumber <= quarterNumber)
      .map((book) => book.title);

    return {
      key: `${quarter.year}-Q${quarter.quarter}`,
      label: formatQuarterLabel(quarter),
      quarter,
      finishedCount,
      cumulativeFinishedCount: runningFinishedTotal,
      percentRead,
      cumulativeFinishedTitles,
    };
  });
};

const buildQuarterlyProgressData = (
  selectedBooks: CatalogueRecord[],
  engagementRecords: UserEngagementRecord[],
): QuarterlyProgressData => {
  if (selectedBooks.length === 0) {
    return { chartPoints: [], summaryPoints: [] };
  }
  const selectedBookIds = new Set(selectedBooks.map((book) => book.id));
  const selectedBookTitleById = new Map(
    selectedBooks.map((book) => [book.id, getStringValue(book, 'title') || book.id]),
  );
  const totalSelectedBooks = selectedBooks.length;

  const finishedQuarterByBookId = engagementRecords
    .filter((record) => selectedBookIds.has(record.bookId))
    .reduce<Map<string, number>>((quarterByBookId, record) => {
      const quarter = getQuarterForFinishedRecord(record);
      if (!quarter) {
        return quarterByBookId;
      }

      const quarterNumber = quarterKeyToNumber(quarter);
      const existingQuarterNumber = quarterByBookId.get(record.bookId);
      if (typeof existingQuarterNumber === 'number' && existingQuarterNumber <= quarterNumber) {
        return quarterByBookId;
      }

      quarterByBookId.set(record.bookId, quarterNumber);
      return quarterByBookId;
    }, new Map<string, number>());
  const finishedQuarterCounts = Array.from(finishedQuarterByBookId.values()).reduce<
    Map<number, number>
  >((countsByQuarter, quarterNumber) => {
    const currentCount = countsByQuarter.get(quarterNumber) ?? 0;
    countsByQuarter.set(quarterNumber, currentCount + 1);
    return countsByQuarter;
  }, new Map<number, number>());
  const finishedBooksByQuarter = Array.from(finishedQuarterByBookId.entries())
    .map(([bookId, quarterNumber]) => ({
      quarterNumber,
      title: selectedBookTitleById.get(bookId) ?? bookId,
    }))
    .sort((left, right) => {
      if (left.quarterNumber !== right.quarterNumber) {
        return left.quarterNumber - right.quarterNumber;
      }
      return left.title.localeCompare(right.title);
    });

  const currentQuarter = getCurrentQuarter();
  const windowStartQuarter = addQuarters(currentQuarter, -5);
  const chartPoints = buildQuarterPoints(
    windowStartQuarter,
    currentQuarter,
    finishedQuarterCounts,
    finishedBooksByQuarter,
    totalSelectedBooks,
  );

  const summaryQuarterNumbers = Array.from(finishedQuarterCounts.keys()).sort(
    (left, right) => left - right,
  );
  if (summaryQuarterNumbers.length === 0) {
    return { chartPoints, summaryPoints: [] };
  }

  const summaryStartQuarter = numberToQuarterKey(summaryQuarterNumbers[0]!);
  const summaryEndQuarter = numberToQuarterKey(
    summaryQuarterNumbers[summaryQuarterNumbers.length - 1]!,
  );
  const summaryPoints = buildQuarterPoints(
    summaryStartQuarter,
    summaryEndQuarter,
    finishedQuarterCounts,
    finishedBooksByQuarter,
    totalSelectedBooks,
  );

  return { chartPoints, summaryPoints };
};

const buildFormatPoints = (
  selectedBooks: CatalogueRecord[],
  engagementRecords: UserEngagementRecord[],
): FormatPoint[] => {
  if (selectedBooks.length === 0) {
    return [];
  }

  const finishedBookIds = new Set(
    engagementRecords
      .filter((record) => record.readingStatus === 'Finished')
      .map((record) => record.bookId),
  );
  const countsByFormat = new Map<string, { totalCount: number; finishedCount: number }>();

  selectedBooks.forEach((book) => {
    const formatName = getStringValue(book, 'primaryFormat') || 'Unspecified';
    const current = countsByFormat.get(formatName) ?? { totalCount: 0, finishedCount: 0 };
    current.totalCount += 1;
    if (finishedBookIds.has(book.id)) {
      current.finishedCount += 1;
    }
    countsByFormat.set(formatName, current);
  });

  return Array.from(countsByFormat.entries())
    .map(([formatName, counts]) => {
      const finishedPercent =
        counts.totalCount > 0 ? (counts.finishedCount / counts.totalCount) * 100 : 0;
      return {
        key: formatName.toLowerCase(),
        formatName,
        totalCount: counts.totalCount,
        finishedCount: counts.finishedCount,
        finishedPercent,
      };
    })
    .sort((left, right) => {
      if (right.totalCount !== left.totalCount) {
        return right.totalCount - left.totalCount;
      }
      return left.formatName.localeCompare(right.formatName);
    });
};

const getPathD = (points: Array<{ x: number; y: number }>): string => {
  if (points.length === 0) {
    return '';
  }

  return points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');
};

export const OwcQuarterlyProgressGraph = ({ onSelectFormat }: OwcQuarterlyProgressGraphProps) => {
  const [books, setBooks] = useState<CatalogueRecord[]>([]);
  const [tags, setTags] = useState<CatalogueRecord[]>([]);
  const [engagementRecords, setEngagementRecords] = useState<UserEngagementRecord[]>([]);
  const [selectedTagIds, setSelectedTagIds] = useState<Set<string>>(new Set());
  const [hasInitializedTagSelection, setHasInitializedTagSelection] = useState(false);
  const [useLogProgressYAxis, setUseLogProgressYAxis] = useState(false);
  const [useLogFormatYAxis, setUseLogFormatYAxis] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const requestState = { cancelled: false };

    const loadData = async () => {
      setLoading(true);
      setError('');

      try {
        const loadedBooks = await listCatalogueRecords('books');
        const loadedTags = await listCatalogueRecords('tags');
        const loadedEngagementRecords = await listUserEngagementRecords();

        if (requestState.cancelled) {
          return;
        }

        setBooks(loadedBooks);
        setTags(loadedTags);
        setEngagementRecords(loadedEngagementRecords);
      } catch (loadError) {
        if (requestState.cancelled) {
          return;
        }

        setError(loadError instanceof Error ? loadError.message : 'Unable to load graph data');
      } finally {
        if (!requestState.cancelled) {
          setLoading(false);
        }
      }
    };

    void loadData();

    return () => {
      requestState.cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (hasInitializedTagSelection || tags.length === 0) {
      return;
    }

    setSelectedTagIds(getDefaultSelectedTagIds(tags));
    setHasInitializedTagSelection(true);
  }, [hasInitializedTagSelection, tags]);

  const selectedBooks = useMemo(() => {
    if (selectedTagIds.size === 0) {
      return [];
    }

    return books.filter((book) => {
      return getStringArrayValue(book, 'tagIds').some((tagId) => selectedTagIds.has(tagId));
    });
  }, [books, selectedTagIds]);
  const selectedBooksCount = selectedBooks.length;
  const selectedTags = useMemo(() => {
    return tags.filter((tag) => selectedTagIds.has(tag.id));
  }, [selectedTagIds, tags]);
  const selectedTagLabel = useMemo(() => {
    if (selectedTags.length === 0) {
      return 'No tags selected';
    }

    return selectedTags
      .map((tag) => getStringValue(tag, 'name') || getStringValue(tag, 'normalizedName') || tag.id)
      .join(', ');
  }, [selectedTags]);

  const quarterlyData = useMemo(() => {
    return buildQuarterlyProgressData(selectedBooks, engagementRecords);
  }, [engagementRecords, selectedBooks]);
  const formatPoints = useMemo(() => {
    return buildFormatPoints(selectedBooks, engagementRecords);
  }, [engagementRecords, selectedBooks]);
  const points = quarterlyData.chartPoints;
  const summaryPoints = quarterlyData.summaryPoints;

  const chartModel = useMemo(() => {
    const width = 900;
    const height = 320;
    const paddingLeft = 54;
    const paddingRight = 16;
    const paddingTop = 16;
    const paddingBottom = 54;
    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const segmentCount = Math.max(points.length - 1, 1);

    const getYForPercent = (percent: number): number => {
      if (!useLogProgressYAxis) {
        return paddingTop + (1 - percent / 100) * plotHeight;
      }

      if (percent <= 0) {
        return paddingTop + plotHeight;
      }

      return paddingTop + (1 - Math.log10(percent) / Math.log10(100)) * plotHeight;
    };
    const linePoints = points.map((point, index) => {
      const x = paddingLeft + (index / segmentCount) * plotWidth;
      const y = getYForPercent(point.percentRead);
      return { x, y };
    });
    const axisTickValues = useLogProgressYAxis
      ? [0, 1, 2, 5, 10, 20, 50, 100]
      : [0, 25, 50, 75, 100];
    const axisTicks = axisTickValues.map((value) => {
      const y = getYForPercent(value);
      return { value, y };
    });

    return {
      width,
      height,
      paddingLeft,
      paddingTop,
      plotWidth,
      plotHeight,
      linePoints,
      axisTicks,
      linePath: getPathD(linePoints),
    };
  }, [points, useLogProgressYAxis]);

  const formatChartModel = useMemo(() => {
    if (formatPoints.length === 0) {
      return null;
    }

    const width = Math.max(900, 140 + formatPoints.length * 86);
    const height = 360;
    const paddingLeft = 58;
    const paddingRight = 20;
    const paddingTop = 16;
    const paddingBottom = 130;
    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const maxCount = Math.max(...formatPoints.map((point) => point.totalCount), 1);
    const useLogScale = useLogFormatYAxis && maxCount > 1;
    const barSlotWidth = plotWidth / formatPoints.length;
    const barWidth = Math.max(Math.min(barSlotWidth * 0.62, 52), 24);
    const getYForCount = (count: number): number => {
      if (!useLogScale) {
        return paddingTop + (1 - count / maxCount) * plotHeight;
      }

      const safeCount = Math.max(count, 1);
      return paddingTop + (1 - Math.log10(safeCount) / Math.log10(maxCount)) * plotHeight;
    };

    const bars = formatPoints.map((point, index) => {
      const centerX = paddingLeft + (index + 0.5) * barSlotWidth;
      const totalTopY = getYForCount(point.totalCount);
      const totalBarHeight = paddingTop + plotHeight - totalTopY;
      const fillBarHeight = totalBarHeight * (point.finishedPercent / 100);
      const fillTopY = totalTopY + (totalBarHeight - fillBarHeight);

      return {
        ...point,
        centerX,
        barX: centerX - barWidth / 2,
        barWidth,
        totalTopY,
        totalBarHeight,
        fillTopY,
        fillBarHeight,
      };
    });

    const ticks: number[] = [];
    if (!useLogScale) {
      ticks.push(0, maxCount);
    } else {
      let scale = 1;
      while (scale <= maxCount) {
        for (const multiplier of [1, 2, 5]) {
          const value = multiplier * scale;
          if (value <= maxCount) {
            ticks.push(value);
          }
        }
        scale *= 10;
      }
      if (!ticks.includes(maxCount)) {
        ticks.push(maxCount);
      }
    }
    const uniqueTicks = Array.from(new Set(ticks)).sort((left, right) => left - right);

    return {
      width,
      height,
      paddingLeft,
      paddingTop,
      plotWidth,
      plotHeight,
      maxCount,
      useLogScale,
      bars,
      ticks: uniqueTicks,
      getYForCount,
    };
  }, [formatPoints, useLogFormatYAxis]);

  return (
    <section className="library-home owc-graph-page">
      <header className="library-home__hero">
        <p className="library-home__eyebrow">My Literary Collection</p>
        <h2>Graphs</h2>
        <p>Bloom Canon reading progress for the current quarter and previous five quarters.</p>
      </header>

      <div className="owc-graph-layout">
        <aside className="library-home-panel owc-graph-tags-panel">
          <div className="owc-graph-tags-header">
            <h3>Tag Filters</h3>
            <div className="owc-graph-tags-header-actions">
              <span className="owc-graph-tags-count">
                {selectedTagIds.size} tag{selectedTagIds.size === 1 ? '' : 's'} selected
              </span>
              <button
                type="button"
                className="owc-graph-tags-clear-button"
                onClick={() => setSelectedTagIds(new Set())}
                disabled={selectedTagIds.size === 0}
              >
                Clear
              </button>
            </div>
          </div>
          <p>Books with any checked tag are included once in the graphs.</p>
          <div className="owc-graph-tags-list">
            {tags
              .slice()
              .sort((left, right) =>
                getStringValue(left, 'name').localeCompare(getStringValue(right, 'name')),
              )
              .map((tag) => {
                const checked = selectedTagIds.has(tag.id);
                const name =
                  getStringValue(tag, 'name') || getStringValue(tag, 'normalizedName') || tag.id;
                return (
                  <label
                    key={tag.id}
                    className={['owc-graph-tag-option', checked ? 'is-selected' : '']
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(event) => {
                        setSelectedTagIds((current) => {
                          const next = new Set(current);
                          if (event.target.checked) {
                            next.add(tag.id);
                          } else {
                            next.delete(tag.id);
                          }
                          return next;
                        });
                      }}
                    />
                    <span>{name}</span>
                  </label>
                );
              })}
          </div>
        </aside>

        <div className="owc-graph-results">
          <article className="library-home-panel owc-graph-panel">
            <h3>Books Read Over Time</h3>
            <p>
                Selected tags: <strong>{selectedTagLabel}</strong> ({selectedBooksCount} books)
            </p>
            <div
                className="owc-graph-scale-toggle"
                role="group"
                aria-label="Progress chart y-axis scale"
            >
                <span>Y-axis:</span>
                <button
                  type="button"
                  className={!useLogProgressYAxis ? 'is-active' : ''}
                  onClick={() => setUseLogProgressYAxis(false)}
                >
                  Linear
                </button>
                <button
                  type="button"
                  className={useLogProgressYAxis ? 'is-active' : ''}
                  onClick={() => setUseLogProgressYAxis(true)}
                >
                  Log
                </button>
            </div>

            {loading ? <p>Loading…</p> : null}
            {!loading && error ? <p className="error">{error}</p> : null}
            {!loading && !error && points.length === 0 ? (
                <p>Not enough selected-tag data to chart yet.</p>
            ) : null}

            {!loading && !error && points.length > 0 ? (
                <>
                  <div
                    className="owc-graph-chart-wrap"
                    role="img"
                    aria-label="Selected-tag percent read by quarter"
                  >
                    <svg
                      className="owc-graph-chart"
                      viewBox={`0 0 ${chartModel.width} ${chartModel.height}`}
                      preserveAspectRatio="xMidYMid meet"
                    >
                      {chartModel.axisTicks.map((tick) => (
                        <g key={tick.value}>
                          <line
                            x1={chartModel.paddingLeft}
                            y1={tick.y}
                            x2={chartModel.paddingLeft + chartModel.plotWidth}
                            y2={tick.y}
                            className="owc-graph-grid-line"
                          />
                          <text
                            x={chartModel.paddingLeft - 8}
                            y={tick.y + 4}
                            className="owc-graph-axis-label"
                            textAnchor="end"
                          >
                            {tick.value}%
                          </text>
                        </g>
                      ))}

                      <line
                        x1={chartModel.paddingLeft}
                        y1={chartModel.paddingTop}
                        x2={chartModel.paddingLeft}
                        y2={chartModel.paddingTop + chartModel.plotHeight}
                        className="owc-graph-axis-line"
                      />
                      <line
                        x1={chartModel.paddingLeft}
                        y1={chartModel.paddingTop + chartModel.plotHeight}
                        x2={chartModel.paddingLeft + chartModel.plotWidth}
                        y2={chartModel.paddingTop + chartModel.plotHeight}
                        className="owc-graph-axis-line"
                      />
                      <text
                        x="16"
                        y={chartModel.paddingTop + chartModel.plotHeight / 2}
                        transform={`rotate(-90 16 ${chartModel.paddingTop + chartModel.plotHeight / 2})`}
                        className="owc-graph-axis-label"
                      >
                        Percent read {useLogProgressYAxis ? '(log scale)' : ''}
                      </text>
                      <text
                        x={chartModel.paddingLeft + chartModel.plotWidth / 2}
                        y={chartModel.height - 10}
                        className="owc-graph-axis-label"
                        textAnchor="middle"
                      >
                        Time (quarters)
                      </text>

                      <path d={chartModel.linePath} className="owc-graph-line" />

                      {points.map((quarter, index) => {
                        const point = chartModel.linePoints[index];
                        if (!point) {
                          return null;
                        }

                        const maxTitlesToShow = 6;
                        const shownTitles = quarter.cumulativeFinishedTitles.slice(0, maxTitlesToShow);
                        const hiddenTitleCount = quarter.cumulativeFinishedTitles.length - shownTitles.length;
                        const tooltipLines = [
                          `${quarter.cumulativeFinishedCount} books read`,
                          ...shownTitles,
                          ...(hiddenTitleCount > 0 ? [`+${hiddenTitleCount} more`] : []),
                        ];
                        const longestLineLength = tooltipLines.reduce((maxLength, line) => {
                          return Math.max(maxLength, line.length);
                        }, 0);
                        const tooltipWidth = Math.max(longestLineLength * 6.4 + 16, 110);
                        const tooltipHeight = tooltipLines.length * 12 + 10;

                        return (
                          <g key={quarter.key} className="owc-graph-point-group">
                            <circle cx={point.x} cy={point.y} r="4" className="owc-graph-point" />
                            <g
                              className="owc-graph-tooltip"
                              transform={`translate(${point.x}, ${point.y - 12})`}
                            >
                              <rect
                                x={-tooltipWidth / 2}
                                y={-tooltipHeight - 8}
                                rx="4"
                                ry="4"
                                width={tooltipWidth}
                                height={tooltipHeight}
                                className="owc-graph-tooltip-bg"
                              />
                              <text x="0" y={-tooltipHeight + 4} className="owc-graph-tooltip-text" textAnchor="middle">
                                {tooltipLines.map((line, lineIndex) => (
                                  <tspan key={`${quarter.key}-${lineIndex}`} x="0" dy={lineIndex === 0 ? 0 : 12}>
                                    {line}
                                  </tspan>
                                ))}
                              </text>
                            </g>
                            <text
                              x={point.x}
                              y={chartModel.paddingTop + chartModel.plotHeight + 20}
                              className="owc-graph-axis-label"
                              textAnchor="middle"
                            >
                              {quarter.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {summaryPoints.some((point) => point.finishedCount > 0) ? (
                    <div className="owc-graph-summary">
                      <p>
                        <strong>Note:</strong> Entries marked as unsure for finished date are plotted
                        as 1980-01-01 (Q1 1980).
                      </p>
                      {summaryPoints
                        .filter((point) => point.finishedCount > 0)
                        .map((point) => (
                          <p key={point.key}>
                            <strong>{point.label}:</strong> {point.percentRead.toFixed(1)}% (
                            {point.cumulativeFinishedCount} finished, +{point.finishedCount} this
                            quarter)
                          </p>
                        ))}
                    </div>
                  ) : null}
                </>
            ) : null}
          </article>

          <article className="library-home-panel owc-graph-panel">
            <h3>Literary Formats</h3>
            <p>Bar height = books in format; fill = percent finished.</p>
            <div
                className="owc-graph-scale-toggle"
                role="group"
                aria-label="Format chart y-axis scale"
            >
                <span>Y-axis:</span>
                <button
                  type="button"
                  className={!useLogFormatYAxis ? 'is-active' : ''}
                  onClick={() => setUseLogFormatYAxis(false)}
                >
                  Linear
                </button>
                <button
                  type="button"
                  className={useLogFormatYAxis ? 'is-active' : ''}
                  onClick={() => setUseLogFormatYAxis(true)}
                >
                  Log
                </button>
            </div>

            {loading ? <p>Loading…</p> : null}
            {!loading && error ? <p className="error">{error}</p> : null}
            {!loading && !error && !formatChartModel ? (
                <p>No selected-tag format data available.</p>
            ) : null}

            {!loading && !error && formatChartModel ? (
                <div
                  className="owc-graph-chart-wrap"
                  role="img"
                  aria-label="Selected-tag books by literary format with finished percentage fill"
                >
                  <svg
                    className="owc-graph-chart"
                    viewBox={`0 0 ${formatChartModel.width} ${formatChartModel.height}`}
                    preserveAspectRatio="xMinYMid meet"
                  >
                    {formatChartModel.ticks.map((tickValue) => {
                      const y = formatChartModel.getYForCount(tickValue);
                      return (
                        <g key={tickValue}>
                          <line
                            x1={formatChartModel.paddingLeft}
                            y1={y}
                            x2={formatChartModel.paddingLeft + formatChartModel.plotWidth}
                            y2={y}
                            className="owc-graph-grid-line"
                          />
                          <text
                            x={formatChartModel.paddingLeft - 8}
                            y={y + 4}
                            className="owc-graph-axis-label"
                            textAnchor="end"
                          >
                            {tickValue}
                          </text>
                        </g>
                      );
                    })}

                    <line
                      x1={formatChartModel.paddingLeft}
                      y1={formatChartModel.paddingTop}
                      x2={formatChartModel.paddingLeft}
                      y2={formatChartModel.paddingTop + formatChartModel.plotHeight}
                      className="owc-graph-axis-line"
                    />
                    <line
                      x1={formatChartModel.paddingLeft}
                      y1={formatChartModel.paddingTop + formatChartModel.plotHeight}
                      x2={formatChartModel.paddingLeft + formatChartModel.plotWidth}
                      y2={formatChartModel.paddingTop + formatChartModel.plotHeight}
                      className="owc-graph-axis-line"
                    />
                    <text
                      x="16"
                      y={formatChartModel.paddingTop + formatChartModel.plotHeight / 2}
                      transform={`rotate(-90 16 ${formatChartModel.paddingTop + formatChartModel.plotHeight / 2})`}
                      className="owc-graph-axis-label"
                    >
                      Number of books {formatChartModel.useLogScale ? '(log scale)' : ''}
                    </text>
                    <text
                      x={formatChartModel.paddingLeft + formatChartModel.plotWidth / 2}
                      y={formatChartModel.height - 10}
                      className="owc-graph-axis-label"
                      textAnchor="middle"
                    >
                      Literary format
                    </text>

                    {formatChartModel.bars.map((bar) => (
                      <g
                        key={bar.key}
                        className={['owc-format-bar-group', onSelectFormat ? 'is-clickable' : '']
                          .filter(Boolean)
                          .join(' ')}
                        role={onSelectFormat ? 'button' : undefined}
                        tabIndex={onSelectFormat ? 0 : undefined}
                        aria-label={
                          onSelectFormat ? `Filter books by ${bar.formatName} format` : undefined
                        }
                        onClick={() => onSelectFormat?.(bar.formatName)}
                        onKeyDown={(event) => {
                          if (!onSelectFormat) {
                            return;
                          }

                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onSelectFormat(bar.formatName);
                          }
                        }}
                      >
                        <rect
                          x={bar.barX}
                          y={bar.totalTopY}
                          width={bar.barWidth}
                          height={bar.totalBarHeight}
                          className="owc-format-bar-shell"
                        />
                        <rect
                          x={bar.barX}
                          y={bar.fillTopY}
                          width={bar.barWidth}
                          height={bar.fillBarHeight}
                          className="owc-format-bar-fill"
                        />
                        <text
                          x={bar.centerX}
                          y={formatChartModel.paddingTop + formatChartModel.plotHeight + 44}
                          className="owc-graph-axis-label"
                          textAnchor="end"
                          transform={`rotate(-35 ${bar.centerX} ${formatChartModel.paddingTop + formatChartModel.plotHeight + 44})`}
                        >
                          {bar.formatName}
                        </text>
                        <title>
                          {`${bar.formatName}: ${bar.totalCount} books, ${bar.finishedCount} finished (${bar.finishedPercent.toFixed(1)}%)`}
                        </title>
                      </g>
                    ))}
                  </svg>
                </div>
            ) : null}
          </article>
        </div>
      </div>
    </section>
  );
};
