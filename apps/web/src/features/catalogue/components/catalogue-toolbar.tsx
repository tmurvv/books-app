type CatalogueToolbarProps = {
  search: string;
  selectedFormat: string;
  selectedCategory: string;
  selectedHistoricalPeriod: string;
  formatOptions: string[];
  categoryOptions: string[];
  historicalPeriodOptions: string[];
  selectedSort: 'title' | 'authorThenTitle' | 'originYearThenTitle' | 'random';
  selectedSortDirection: 'asc' | 'desc';
  onlyOwned: boolean;
  onlyWishlist: boolean;
  includeFuzzy: boolean;
  onSearchChange: (value: string) => void;
  onSelectedFormatChange: (value: string) => void;
  onSelectedCategoryChange: (value: string) => void;
  onSelectedHistoricalPeriodChange: (value: string) => void;
  onSelectedSortChange: (value: 'title' | 'authorThenTitle' | 'originYearThenTitle' | 'random') => void;
  onSelectedSortDirectionChange: (value: 'asc' | 'desc') => void;
  onOnlyOwnedChange: (value: boolean) => void;
  onOnlyWishlistChange: (value: boolean) => void;
  onIncludeFuzzyChange: (value: boolean) => void;
  onSearchSubmit: () => void;
};

export const CatalogueToolbar = ({
  search,
  selectedFormat,
  selectedCategory,
  selectedHistoricalPeriod,
  formatOptions,
  categoryOptions,
  historicalPeriodOptions,
  selectedSort,
  selectedSortDirection,
  onlyOwned,
  onlyWishlist,
  includeFuzzy,
  onSearchChange,
  onSelectedFormatChange,
  onSelectedCategoryChange,
  onSelectedHistoricalPeriodChange,
  onSelectedSortChange,
  onSelectedSortDirectionChange,
  onOnlyOwnedChange,
  onOnlyWishlistChange,
  onIncludeFuzzyChange,
  onSearchSubmit,
}: CatalogueToolbarProps) => {
  return (
    <div className="catalogue-toolbar">
      <div className="catalogue-toolbar__controls">
        <div className="catalogue-toolbar__controls-row">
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
            className="catalogue-toolbar__compact-select"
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

              if (nextSort === 'random') {
                onSelectedSortChange('random');
                return;
              }

              onSelectedSortChange('title');
            }}
            aria-label="Sort books"
          >
            <option value="authorThenTitle">Sort: Author and Title</option>
            <option value="title">Sort: Title</option>
            <option value="originYearThenTitle">Sort: Origin Year</option>
            <option value="random">Sort: Random</option>
          </select>
          <select
            className="catalogue-toolbar__compact-select"
            value={selectedSortDirection}
            onChange={(event) =>
              onSelectedSortDirectionChange(event.target.value === 'desc' ? 'desc' : 'asc')
            }
            aria-label="Sort order"
          >
            <option value="asc">Order: Ascending</option>
            <option value="desc">Order: Descending</option>
          </select>
          <button type="button" onClick={onSearchSubmit}>
            Search
          </button>
        </div>
        <div className="catalogue-toolbar__controls-row catalogue-toolbar__controls-row--toggles">
          <div className="catalogue-toolbar__toggle-group">
            <label className="catalogue-toolbar__toggle">
              Books I Own
              <button
                type="button"
                className={['catalogue-toolbar__toggle-switch', onlyOwned ? 'is-on' : '']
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
              Wishlist
              <button
                type="button"
                className={['catalogue-toolbar__toggle-switch', onlyWishlist ? 'is-on' : '']
                  .filter(Boolean)
                  .join(' ')}
                role="switch"
                aria-checked={onlyWishlist}
                aria-label="Wishlist"
                onClick={() => onOnlyWishlistChange(!onlyWishlist)}
              >
                <span className="catalogue-toolbar__toggle-thumb" />
              </button>
            </label>
            <label className="catalogue-toolbar__toggle">
              Include fuzzy matches
              <button
                type="button"
                className={['catalogue-toolbar__toggle-switch', includeFuzzy ? 'is-on' : '']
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
        </div>
        <div className="catalogue-toolbar__controls-row catalogue-toolbar__controls-row--dropdowns">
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
          <select
            value={selectedCategory}
            onChange={(event) => onSelectedCategoryChange(event.target.value)}
            aria-label="Filter by category"
          >
            <option value="">All categories</option>
            {categoryOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <select
            value={selectedHistoricalPeriod}
            onChange={(event) => onSelectedHistoricalPeriodChange(event.target.value)}
            aria-label="Filter by historical period"
          >
            <option value="">All historical periods</option>
            {historicalPeriodOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
};
