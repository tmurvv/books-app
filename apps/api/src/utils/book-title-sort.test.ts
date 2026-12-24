import { buildBookTitleSortKey, compareBookTitles } from './book-title-sort.js';

describe('buildBookTitleSortKey', () => {
  it('moves an initial "A" article to the end of the sort key', () => {
    expect(buildBookTitleSortKey('A Tale of Two Cities')).toBe('Tale of Two Cities, A');
  });

  it('moves an initial "An" article to the end of the sort key', () => {
    expect(buildBookTitleSortKey('An American Tragedy')).toBe('American Tragedy, An');
  });

  it('moves an initial "The" article to the end of the sort key', () => {
    expect(buildBookTitleSortKey('The Great Gatsby')).toBe('Great Gatsby, The');
  });

  it('matches initial articles case-insensitively', () => {
    expect(buildBookTitleSortKey('the Great Gatsby')).toBe('Great Gatsby, the');
  });

  it('leaves titles without initial articles unchanged', () => {
    expect(buildBookTitleSortKey('Moby-Dick')).toBe('Moby-Dick');
  });

  it('does not move words that appear later in the title', () => {
    expect(buildBookTitleSortKey('Love in the Time of Cholera')).toBe(
      'Love in the Time of Cholera',
    );
  });
});

describe('compareBookTitles', () => {
  it('sorts titles using the transformed sort key while preserving original titles', () => {
    const titles = [
      'The Great Gatsby',
      'A Tale of Two Cities',
      'Moby-Dick',
      'An American Tragedy',
      'Love in the Time of Cholera',
    ];

    const sortedTitles = [...titles].sort(compareBookTitles);

    expect(sortedTitles).toEqual([
      'An American Tragedy',
      'The Great Gatsby',
      'Love in the Time of Cholera',
      'Moby-Dick',
      'A Tale of Two Cities',
    ]);
  });
});
