type CatalogueToolbarProps = {
  search: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  onNewBook: () => void;
};

export const CatalogueToolbar = ({
  search,
  onSearchChange,
  onSearchSubmit,
  onNewBook,
}: CatalogueToolbarProps) => {
  return (
    <div className="catalogue-toolbar">
      <h3>My Catalogue</h3>
      <div className="catalogue-toolbar__controls">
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
        <button type="button" onClick={onSearchSubmit}>
          Search
        </button>
      </div>
    </div>
  );
};
