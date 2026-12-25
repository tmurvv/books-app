import { useEffect, useState } from 'react';
import { BarChart3, BookOpen, House, Landmark, Library, Tags, Users } from 'lucide-react';
import { CataloguePage } from '../features/catalogue/catalogue-page';
import { LibraryHome } from '../features/catalogue/components/library-home';
import { OwcQuarterlyProgressGraph } from '../features/catalogue/components/owc-quarterly-progress-graph';
import type { CatalogueResource } from '../services/catalogue-api';
import { LeftRailNavItem } from './left-rail-nav-item';
import './App.css';

const RESOURCES: CatalogueResource[] = ['books', 'authors', 'publishers', 'categories', 'tags'];

type AppSection = CatalogueResource | 'graphs' | null;

const isCatalogueResourceSection = (section: AppSection): section is CatalogueResource => {
  return section !== null && section !== 'graphs';
};

const getSectionFromPath = (): AppSection => {
  const segment = window.location.pathname.split('/').filter(Boolean)[0];
  if (segment === 'graphs') {
    return 'graphs';
  }

  return RESOURCES.find((resource) => resource === segment) ?? null;
};

type LeftRailNavItem = {
  key: CatalogueResource | 'home' | 'graphs';
  label: string;
  resource: AppSection;
  icon: typeof House;
};

const LEFT_RAIL_NAV_ITEMS: LeftRailNavItem[] = [
  { key: 'home', label: 'Home', resource: null, icon: House },
  { key: 'books', label: 'Books', resource: 'books', icon: BookOpen },
  { key: 'authors', label: 'Authors', resource: 'authors', icon: Users },
  { key: 'publishers', label: 'Publishers', resource: 'publishers', icon: Landmark },
  { key: 'categories', label: 'Categories', resource: 'categories', icon: Library },
  { key: 'tags', label: 'Tags', resource: 'tags', icon: Tags },
  { key: 'graphs', label: 'Graphs', resource: 'graphs', icon: BarChart3 },
];

const getCataloguePageKey = (
  section: CatalogueResource,
  booksViewVersion: number,
  authorsViewVersion: number,
): string => {
  if (section === 'books') {
    return `books-${booksViewVersion}`;
  }

  if (section === 'authors') {
    return `authors-${authorsViewVersion}`;
  }

  return section;
};

export const App = () => {
  const [section, setSection] = useState<AppSection>(getSectionFromPath);
  const [booksViewVersion, setBooksViewVersion] = useState(0);
  const [authorsViewVersion, setAuthorsViewVersion] = useState(0);

  useEffect(() => {
    const handlePopState = () => setSection(getSectionFromPath());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (
    nextSection: AppSection,
    queryParams?: Record<string, string | undefined>,
    options?: { resetBooksView?: boolean; resetAuthorsView?: boolean },
  ) => {
    if (options?.resetBooksView && nextSection === 'books') {
      setBooksViewVersion((currentVersion) => currentVersion + 1);
    }
    if (options?.resetAuthorsView && nextSection === 'authors') {
      setAuthorsViewVersion((currentVersion) => currentVersion + 1);
    }

    const path = nextSection ? `/${nextSection}` : '/';
    const searchParams = new URLSearchParams();
    if (queryParams) {
      Object.entries(queryParams).forEach(([key, value]) => {
        if (value) {
          searchParams.set(key, value);
        }
      });
    }

    const query = searchParams.toString();
    const url = query ? `${path}?${query}` : path;
    window.history.pushState({}, '', url);
    setSection(nextSection);
  };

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
                isActive={section === item.resource}
                onClick={() => {
                  if (item.resource === 'books') {
                    navigate('books', undefined, { resetBooksView: true });
                    return;
                  }
                  if (item.resource === 'authors') {
                    navigate('authors', undefined, { resetAuthorsView: true });
                    return;
                  }

                  navigate(item.resource);
                }}
              />
            );
          })}
        </nav>
        <div className="left-rail__divider" aria-hidden />
      </aside>

      <div className="content-shell">
        <header className="bookshelf-banner" aria-hidden="true">
          <img className="bookshelf-banner__image" src="/images/bookshelf_banner.png" alt="" />
          {section === 'graphs' ? (
            <img
              className="bookshelf-banner__sconce"
              src="/images/Golden%20Library%20Sconce%20with%20Ivy%20Vines.png"
              alt=""
              aria-hidden="true"
            />
          ) : null}
        </header>

        <main className="parchment-canvas">
          <div className="parchment-canvas__gold-leaf" aria-hidden="true" />
          <div className="parchment-canvas__content">
            {isCatalogueResourceSection(section) ? (
              <CataloguePage
                key={getCataloguePageKey(section, booksViewVersion, authorsViewVersion)}
                resource={section}
              />
            ) : section === 'graphs' ? (
              <OwcQuarterlyProgressGraph
                onSelectFormat={(formatName) => navigate('books', { format: formatName })}
              />
            ) : (
              <LibraryHome onNavigate={(nextResource) => navigate(nextResource)} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
};
