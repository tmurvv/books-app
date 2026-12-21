type CatalogueStatsCardsProps = {
  totalTitles: number;
};

const statItems = [
  { key: 'total', label: 'Catalogue Titles' },
  { key: 'owned', label: 'Owned' },
  { key: 'reading', label: 'Reading' },
  { key: 'wishlist', label: 'Wishlist' },
] as const;

export const CatalogueStatsCards = ({ totalTitles }: CatalogueStatsCardsProps) => {
  const statValues: Record<(typeof statItems)[number]['key'], number> = {
    total: totalTitles,
    owned: 0,
    reading: 0,
    wishlist: 0,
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
