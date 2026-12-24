export const bookDetailTabItems = [
  'Overview',
  'My Notes',
  'Discussions',
  'Journal Entries',
] as const;
export type BookDetailTab = (typeof bookDetailTabItems)[number];

type BookDetailTabsProps = {
  activeTab: BookDetailTab;
  onChangeTab: (tab: BookDetailTab) => void;
};

export const BookDetailTabs = ({ activeTab, onChangeTab }: BookDetailTabsProps) => {
  return (
    <div className="book-detail-tabs" role="tablist" aria-label="Book detail sections">
      {bookDetailTabItems.map((tab) => (
        <button
          key={tab}
          type="button"
          role="tab"
          aria-selected={activeTab === tab}
          className={activeTab === tab ? 'is-active' : ''}
          onClick={() => onChangeTab(tab)}
        >
          {tab}
        </button>
      ))}
    </div>
  );
};
