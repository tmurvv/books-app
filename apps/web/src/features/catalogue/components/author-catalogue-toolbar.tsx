type AuthorSortMode = 'name' | 'birthYear' | 'deathYear';
type AuthorViewMode = 'grid' | 'list';

type AuthorCatalogueToolbarProps = {
  search: string;
  selectedSort: AuthorSortMode;
  selectedSortDirection: 'asc' | 'desc';
  selectedViewMode: AuthorViewMode;
  selectedNationality: string;
  selectedHistoricalPeriod: string;
  nationalityOptions: string[];
  historicalPeriodOptions: string[];
  onSearchChange: (value: string) => void;
  onSelectedSortChange: (value: AuthorSortMode) => void;
  onSelectedSortDirectionChange: (value: 'asc' | 'desc') => void;
  onSelectedViewModeChange: (value: AuthorViewMode) => void;
  onSelectedNationalityChange: (value: string) => void;
  onSelectedHistoricalPeriodChange: (value: string) => void;
  onSearchSubmit: () => void;
  onManageAuthors: () => void;
};

export const AuthorCatalogueToolbar = ({
  search,
  selectedSort,
  selectedSortDirection,
  selectedViewMode,
  selectedNationality,
  selectedHistoricalPeriod,
  nationalityOptions,
  historicalPeriodOptions,
  onSearchChange,
  onSelectedSortChange,
  onSelectedSortDirectionChange,
  onSelectedViewModeChange,
  onSelectedNationalityChange,
  onSelectedHistoricalPeriodChange,
  onSearchSubmit,
  onManageAuthors,
}: AuthorCatalogueToolbarProps) => {
  return (
    <div className="catalogue-toolbar">
      <h3>Authors Catalogue</h3>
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
            placeholder="Search first name, last name, or alternate names"
            aria-label="Search authors"
          />
          <button type="button" onClick={onSearchSubmit}>
            Search
          </button>
          <button type="button" onClick={onManageAuthors}>
            Manage Authors
          </button>
          <label className="catalogue-toolbar__toggle">
            Grid View
            <button
              type="button"
              className={[
                'catalogue-toolbar__toggle-switch',
                selectedViewMode === 'grid' ? 'is-on' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              role="switch"
              aria-checked={selectedViewMode === 'grid'}
              aria-label="Toggle grid view"
              onClick={() =>
                onSelectedViewModeChange(selectedViewMode === 'grid' ? 'list' : 'grid')
              }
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
              if (nextSort === 'birthYear') {
                onSelectedSortChange('birthYear');
                return;
              }

              if (nextSort === 'deathYear') {
                onSelectedSortChange('deathYear');
                return;
              }

              onSelectedSortChange('name');
            }}
            aria-label="Sort authors"
          >
            <option value="name">Sort By: Author Name</option>
            <option value="birthYear">Sort By: Birth Year</option>
            <option value="deathYear">Sort By: Death Year</option>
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
          <select
            value={selectedNationality}
            onChange={(event) => onSelectedNationalityChange(event.target.value)}
            aria-label="Filter by nationality"
          >
            <option value="">All traditions</option>
            {nationalityOptions.map((option) => (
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
