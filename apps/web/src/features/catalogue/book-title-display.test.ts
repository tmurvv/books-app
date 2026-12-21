import { formatBookTitleForDisplay } from './book-title-display';

describe('formatBookTitleForDisplay', () => {
  it('moves an initial "A" article to the end', () => {
    expect(formatBookTitleForDisplay('A Tale of Two Cities')).toBe('Tale of Two Cities, A');
  });

  it('moves an initial "An" article to the end', () => {
    expect(formatBookTitleForDisplay('An American Tragedy')).toBe('American Tragedy, An');
  });

  it('moves an initial "The" article to the end', () => {
    expect(formatBookTitleForDisplay('The Great Gatsby')).toBe('Great Gatsby, The');
  });

  it('matches initial articles case-insensitively', () => {
    expect(formatBookTitleForDisplay('the Great Gatsby')).toBe('Great Gatsby, the');
  });

  it('leaves titles without initial articles unchanged', () => {
    expect(formatBookTitleForDisplay('Moby-Dick')).toBe('Moby-Dick');
  });

  it('does not move words that appear later in the title', () => {
    expect(formatBookTitleForDisplay('Love in the Time of Cholera')).toBe(
      'Love in the Time of Cholera',
    );
  });
});
