import { useEffect, useState } from 'react';
import { CataloguePage } from '../features/catalogue/catalogue-page';
import type { CatalogueResource } from '../services/catalogue-api';
import './App.css';

const RESOURCES: CatalogueResource[] = ['books', 'authors', 'publishers', 'categories', 'tags'];

const getResourceFromPath = (): CatalogueResource | null => {
  const segment = window.location.pathname.split('/').filter(Boolean)[0];
  return RESOURCES.find((resource) => resource === segment) ?? null;
};

export const App = () => {
  const [resource, setResource] = useState<CatalogueResource | null>(getResourceFromPath);

  useEffect(() => {
    const handlePopState = () => setResource(getResourceFromPath());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (nextResource: CatalogueResource | null) => {
    window.history.pushState({}, '', nextResource ? `/${nextResource}` : '/');
    setResource(nextResource);
  };

  return (
    <div className="app">
      <header>
        <h1>Books App</h1>
        <nav>
          <button type="button" onClick={() => navigate(null)}>
            Home
          </button>
          {RESOURCES.map((item) => (
            <button type="button" key={item} onClick={() => navigate(item)}>
              {item[0].toUpperCase() + item.slice(1)}
            </button>
          ))}
        </nav>
      </header>
      <main>
        {resource ? (
          <CataloguePage key={resource} resource={resource} />
        ) : (
          <section>
            <h2>Welcome</h2>
            <p>Personal literary library application</p>
            <p>Choose a catalogue section to browse or edit records.</p>
          </section>
        )}
      </main>
    </div>
  );
};
