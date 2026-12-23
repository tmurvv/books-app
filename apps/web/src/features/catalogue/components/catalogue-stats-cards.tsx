type CatalogueStatsCardsProps = {
  totalTitles: number;
  ownedCount: number;
  readingCount: number;
  wishlistCount: number;
};

const statItems = [
  { key: 'total', label: 'Catalogue Titles' },
  { key: 'owned', label: 'Owned' },
  { key: 'reading', label: 'Reading' },
  { key: 'wishlist', label: 'Wishlist' },
] as const;

export const CatalogueStatsCards = ({
  totalTitles,
  ownedCount,
  readingCount,
  wishlistCount,
}: CatalogueStatsCardsProps) => {
  const statValues: Record<(typeof statItems)[number]['key'], number> = {
    total: totalTitles,
    owned: ownedCount,
    reading: readingCount,
    wishlist: wishlistCount,
  };

  return (
    <div className="catalogue-stats">
      {statItems.map((item) => (
        <article className="catalogue-stat-card" key={item.key}>
          <p className="catalogue-stat-card__value">{statValues[item.key]}</p>
          <p className="catalogue-stat-card__label">{item.label}</p>
        </article>
      ))}
    </div>
  );
};
