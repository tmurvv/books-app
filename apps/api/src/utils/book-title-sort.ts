const INITIAL_ARTICLE_PATTERN = /^(a|an|the)\s+(.+)$/i;

export const buildBookTitleSortKey = (title: string): string => {
  const trimmedTitle = title.trim();
  const articleMatch = INITIAL_ARTICLE_PATTERN.exec(trimmedTitle);
  if (!articleMatch) {
    return trimmedTitle;
  }

  const article = articleMatch[1];
  const restOfTitle = articleMatch[2];
  return `${restOfTitle}, ${article}`;
};

export const compareBookTitles = (leftTitle: string, rightTitle: string): number => {
  const leftSortKey = buildBookTitleSortKey(leftTitle);
  const rightSortKey = buildBookTitleSortKey(rightTitle);
  const keyComparison = leftSortKey.localeCompare(rightSortKey, undefined, { sensitivity: 'base' });
  if (keyComparison !== 0) {
    return keyComparison;
  }

  return leftTitle.localeCompare(rightTitle, undefined, { sensitivity: 'base' });
};
