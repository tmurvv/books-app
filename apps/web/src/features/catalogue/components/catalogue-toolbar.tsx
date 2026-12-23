type CatalogueToolbarProps = {
  search: string;
  selectedFormat: string;
  formatOptions: string[];
  selectedSort: 'title' | 'authorThenTitle' | 'originYearThenTitle';
  selectedSortDirection: 'asc' | 'desc';
  onlyOwned: boolean;
  includeFuzzy: boolean;
  onSearchChange: (value: string) => void;
  onSelectedFormatChange: (value: string) => void;
  onSelectedSortChange: (value: 'title' | 'authorThenTitle' | 'originYearThenTitle') => void;
  onSelectedSortDirectionChange: (value: 'asc' | 'desc') => void;
  onOnlyOwnedChange: (value: boolean) => void;
  onIncludeFuzzyChange: (value: boolean) => void;
  onSearchSubmit: () => void;
  onNewBook: () => void;
};

export const CatalogueToolbar = ({
  search,
  selectedFormat,
  formatOptions,
  selectedSort,
  selectedSortDirection,
  onlyOwned,
  includeFuzzy,
  onSearchChange,
  onSelectedFormatChange,
  onSelectedSortChange,
  onSelectedSortDirectionChange,
  onOnlyOwnedChange,
  onIncludeFuzzyChange,
  onSearchSubmit,
  onNewBook,
}: CatalogueToolbarProps) => {
  return (
    <div className="catalogue-toolbar">
      <h3>My Catalogue</h3>
      <div className="catalogue-toolbar__controls">
        <div className="catalogue-toolbar__controls-row">
          <button type="button" onClick={onNewBook}>
            New
          </button>
          <input
            value={search}
            onChange={(event) => onSearchChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                onSearchSubmit();
              }
            }}
            placeholder="Search title, subtitle, or description"
            aria-label="Search catalogue"
          />
          <select
            value={selectedFormat}
            onChange={(event) => onSelectedFormatChange(event.target.value)}
            aria-label="Filter by literary format"
          >
            <option value="">All formats</option>
            {formatOptions.map((formatOption) => (
              <option key={formatOption} value={formatOption}>
                {formatOption}
              </option>
            ))}
          </select>
          <button type="button" onClick={onSearchSubmit}>
            Search
          </button>
          <label className="catalogue-toolbar__toggle">
            Books I Own
            <button
              type="button"
              className={[
                'catalogue-toolbar__toggle-switch',
                onlyOwned ? 'is-on' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              role="switch"
              aria-checked={onlyOwned}
              aria-label="Books I Own"
              onClick={() => onOnlyOwnedChange(!onlyOwned)}
            >
              <span className="catalogue-toolbar__toggle-thumb" />
            </button>
          </label>
          <label className="catalogue-toolbar__toggle">
            Include fuzzy matches
            <button
              type="button"
              className={[
                'catalogue-toolbar__toggle-switch',
                includeFuzzy ? 'is-on' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              role="switch"
              aria-checked={includeFuzzy}
              aria-label="Include fuzzy matches"
              onClick={() => onIncludeFuzzyChange(!includeFuzzy)}
            >
              <span className="catalogue-toolbar__toggle-thumb" />
            </button>
          </label>
        </div>
        <div className="catalogue-toolbar__controls-row catalogue-toolbar__controls-row--sort">
          <select
            value={selectedSort}
            onChange={(event) => {
              const nextSort = event.target.value;
              if (nextSort === 'authorThenTitle') {
                onSelectedSortChange('authorThenTitle');
                return;
              }

              if (nextSort === 'originYearThenTitle') {
                onSelectedSortChange('originYearThenTitle');
                return;
              }

              onSelectedSortChange('title');
            }}
            aria-label="Sort books"
          >
            <option value="authorThenTitle">Sort By: Author and Title</option>
            <option value="title">Sort By: Title</option>
            <option value="originYearThenTitle">Sort By: Origin Year</option>
          </select>
          <select
            value={selectedSortDirection}
            onChange={(event) =>
              onSelectedSortDirectionChange(event.target.value === 'desc' ? 'desc' : 'asc')
            }
            aria-label="Sort order"
          >
            <option value="asc">Order: Ascending</option>
            <option value="desc">Order: Descending</option>
          </select>
        </div>
      </div>
    </div>
  );
};
