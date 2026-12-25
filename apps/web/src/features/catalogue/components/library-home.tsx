import type { CatalogueResource } from '../../../services/catalogue-api';

type LibraryHomeProps = {
  onNavigate: (resource: CatalogueResource) => void;
};

const resourceCards: Array<{ resource: CatalogueResource; title: string; description: string }> = [
  {
    resource: 'books',
    title: 'Books',
    description: 'Browse the full catalogue and open detailed book records.',
  },
  {
    resource: 'authors',
    title: 'Authors',
    description: 'Maintain author profiles, biographies, and alternate names.',
  },
  {
    resource: 'publishers',
    title: 'Publishers',
    description: 'Curate publishing houses and their naming conventions.',
  },
  {
    resource: 'categories',
    title: 'Categories',
    description: 'Shape the classification system used throughout the library.',
  },
  {
    resource: 'tags',
    title: 'Tags',
    description: 'Manage thematic labels applied across your catalogue.',
  },
];

export const LibraryHome = ({ onNavigate }: LibraryHomeProps) => {
  return (
    <section className="library-home">
      <header className="library-home__hero">
        <p className="library-home__eyebrow">My Literary Collection</p>
        <h2>A Personal Library</h2>
        <p>A catalogue of the books I read, collect, and explore.</p>
      </header>

      <div className="library-home__grid">
        <article className="library-home-panel">
          <h3>Catalogue Sections</h3>
          <div className="library-home-cards">
            {resourceCards.map((card) => (
              <button
                type="button"
                key={card.resource}
                className="library-home-card"
                onClick={() => onNavigate(card.resource)}
              >
                <span className="library-home-card__title">{card.title}</span>
                <span className="library-home-card__description">{card.description}</span>
              </button>
            ))}
          </div>
        </article>

        <article className="library-home-panel">
          <h3>Reading Progress</h3>
          <p>
            Reading progress and acquisition status will appear here once userEngagement records are
            added.
          </p>
          <div className="reading-placeholder-list">
            <p>Reading: 0</p>
            <p>Paused: 0</p>
            <p>Finished: 0</p>
            <p>Wishlist: 0</p>
          </div>
        </article>
      </div>
    </section>
  );
};
