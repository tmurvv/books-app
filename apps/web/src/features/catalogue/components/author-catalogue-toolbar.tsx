type AuthorSortMode = 'name' | 'birthYear' | 'deathYear' | 'random';

type AuthorCatalogueToolbarProps = {
  search: string;
  selectedSort: AuthorSortMode;
  selectedSortDirection: 'asc' | 'desc';
  selectedNationality: string;
  selectedHistoricalPeriod: string;
  nationalityOptions: string[];
  historicalPeriodOptions: string[];
  onSearchChange: (value: string) => void;
  onSelectedSortChange: (value: AuthorSortMode) => void;
  onSelectedSortDirectionChange: (value: 'asc' | 'desc') => void;
  onSelectedNationalityChange: (value: string) => void;
  onSelectedHistoricalPeriodChange: (value: string) => void;
  onSearchSubmit: () => void;
  onNewAuthor: () => void;
};

export const AuthorCatalogueToolbar = ({
  search,
  selectedSort,
  selectedSortDirection,
  selectedNationality,
  selectedHistoricalPeriod,
  nationalityOptions,
  historicalPeriodOptions,
  onSearchChange,
  onSelectedSortChange,
  onSelectedSortDirectionChange,
  onSelectedNationalityChange,
  onSelectedHistoricalPeriodChange,
  onSearchSubmit,
  onNewAuthor,
}: AuthorCatalogueToolbarProps) => {
  return (
    <div className="catalogue-toolbar">
      <div className="catalogue-toolbar__controls">
        <div className="catalogue-toolbar__controls-row">
          <button type="button" onClick={onNewAuthor}>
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
            placeholder="Search first name, last name, or alternate names"
            aria-label="Search authors"
          />
          <select
            className="catalogue-toolbar__compact-select"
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

              if (nextSort === 'random') {
                onSelectedSortChange('random');
                return;
              }

              onSelectedSortChange('name');
            }}
            aria-label="Sort authors"
          >
            <option value="name">Sort: Author Name</option>
            <option value="birthYear">Sort: Birth Year</option>
            <option value="deathYear">Sort: Death Year</option>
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
        <div className="catalogue-toolbar__controls-row catalogue-toolbar__controls-row--dropdowns">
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
