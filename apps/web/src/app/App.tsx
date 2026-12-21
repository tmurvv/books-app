import { useEffect, useState } from 'react';
import { BookOpen, House, Landmark, Library, Tags, Users } from 'lucide-react';
import { CataloguePage } from '../features/catalogue/catalogue-page';
import { LibraryHome } from '../features/catalogue/components/library-home';
import type { CatalogueResource } from '../services/catalogue-api';
import { LeftRailNavItem } from './left-rail-nav-item';
import './App.css';

const RESOURCES: CatalogueResource[] = ['books', 'authors', 'publishers', 'categories', 'tags'];

const getResourceFromPath = (): CatalogueResource | null => {
  const segment = window.location.pathname.split('/').filter(Boolean)[0];
  return RESOURCES.find((resource) => resource === segment) ?? null;
};

type LeftRailNavItem = {
  key: CatalogueResource | 'home';
  label: string;
  resource: CatalogueResource | null;
  icon: typeof House;
};

const LEFT_RAIL_NAV_ITEMS: LeftRailNavItem[] = [
  { key: 'home', label: 'Home', resource: null, icon: House },
  { key: 'books', label: 'Books', resource: 'books', icon: BookOpen },
  { key: 'authors', label: 'Authors', resource: 'authors', icon: Users },
  { key: 'publishers', label: 'Publishers', resource: 'publishers', icon: Landmark },
  { key: 'categories', label: 'Categories', resource: 'categories', icon: Library },
  { key: 'tags', label: 'Tags', resource: 'tags', icon: Tags },
];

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

  const topNavItems: CatalogueResource[] = ['books', 'authors', 'publishers', 'categories', 'tags'];

  return (
    <div className="app">
      <aside className="left-rail">
        <div className="left-rail__brand">
          <p className="left-rail__title">My Literary Collection</p>
        </div>
        <div className="left-rail__divider" aria-hidden />
        <nav className="left-rail__nav" aria-label="Primary">
          {LEFT_RAIL_NAV_ITEMS.map((item) => {
            return (
              <LeftRailNavItem
                key={item.key}
                label={item.label}
                icon={item.icon}
                isActive={resource === item.resource}
                onClick={() => navigate(item.resource)}
              />
            );
          })}
        </nav>
        <div className="left-rail__divider" aria-hidden />
      </aside>

      <div className="content-shell">
        <header className="top-bar">
          <nav className="top-bar__nav" aria-label="Sections">
            {topNavItems.map((item) => (
              <button
                type="button"
                key={item}
                className={resource === item ? 'is-active' : ''}
                onClick={() => navigate(item)}
              >
                {item[0].toUpperCase() + item.slice(1)}
              </button>
            ))}
          </nav>
          <div className="top-bar__actions">
            <span aria-hidden>⌕</span>
            <span aria-hidden>◦</span>
            <span aria-hidden>◦</span>
          </div>
        </header>

        <main className="parchment-canvas">
          {resource ? (
            <CataloguePage key={resource} resource={resource} />
          ) : (
            <LibraryHome onNavigate={navigate} />
          )}
        </main>
      </div>
    </div>
  );
};
