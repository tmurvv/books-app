type AuthorCatalogueStatsCardsProps = {
  totalAuthors: number;
  representedAuthors: number;
  authorsWithBiographicalDetails: number;
};

const statItems = [
  { key: 'total', label: 'Total Authors' },
  { key: 'represented', label: 'Represented in My Catalogue' },
  { key: 'biographical', label: 'With Biographical Details' },
] as const;

export const AuthorCatalogueStatsCards = ({
  totalAuthors,
  representedAuthors,
  authorsWithBiographicalDetails,
}: AuthorCatalogueStatsCardsProps) => {
  const statValues: Record<(typeof statItems)[number]['key'], number> = {
    total: totalAuthors,
    represented: representedAuthors,
    biographical: authorsWithBiographicalDetails,
  };

  return (
    <div className="catalogue-stats catalogue-stats--authors">
      {statItems.map((item) => (
        <article className="catalogue-stat-card" key={item.key}>
          <p className="catalogue-stat-card__value">{statValues[item.key]}</p>
          <p className="catalogue-stat-card__label">{item.label}</p>
        </article>
      ))}
    </div>
  );
};
