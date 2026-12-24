import { BookOpen, Library, UserCircle2 } from 'lucide-react';

export const authorDetailTabItems = ['My Reading List', 'Complete Works', 'Biography'] as const;
export type AuthorDetailTab = (typeof authorDetailTabItems)[number];

type AuthorDetailTabsProps = {
  activeTab: AuthorDetailTab;
  onChangeTab: (tab: AuthorDetailTab) => void;
};

export const AuthorDetailTabs = ({ activeTab, onChangeTab }: AuthorDetailTabsProps) => {
  const iconByTab: Record<AuthorDetailTab, typeof BookOpen> = {
    'My Reading List': BookOpen,
    'Complete Works': Library,
    Biography: UserCircle2,
  };

  return (
    <div
      className="book-detail-tabs author-detail-tabs"
      role="tablist"
      aria-label="Author detail sections"
    >
      {authorDetailTabItems.map((tab) => {
        const Icon = iconByTab[tab];

        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={activeTab === tab}
            className={activeTab === tab ? 'is-active' : ''}
            onClick={() => onChangeTab(tab)}
          >
            <Icon size={18} />
            <span>{tab}</span>
          </button>
        );
      })}
    </div>
  );
};
