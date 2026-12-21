const INITIAL_ARTICLE_PATTERN = /^(a|an|the)\s+(.+)$/i;

export const formatBookTitleForDisplay = (title: string): string => {
  const trimmedTitle = title.trim();
  const articleMatch = INITIAL_ARTICLE_PATTERN.exec(trimmedTitle);
  if (!articleMatch) {
    return trimmedTitle;
  }

  const article = articleMatch[1];
  const restOfTitle = articleMatch[2];
  return `${restOfTitle}, ${article}`;
};
