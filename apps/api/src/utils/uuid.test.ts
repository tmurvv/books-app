import { describe, it, expect } from 'vitest';
import { generateId, isValidId, isValidPrimaryFormat, PRIMARY_FORMATS } from '@books-app/shared';

describe('UUID utilities', () => {
  it('generates valid UUIDs', () => {
    const id = generateId();
    expect(isValidId(id)).toBe(true);
  });

  it('generates unique UUIDs', () => {
    const id1 = generateId();
    const id2 = generateId();
    expect(id1).not.toBe(id2);
  });

  it('validates correct UUIDs', () => {
    const validIds = [
      '550e8400-e29b-41d4-a716-446655440000',
      '123e4567-e89b-12d3-a456-426614174000',
    ];
    validIds.forEach((id: string) => {
      expect(isValidId(id)).toBe(true);
    });
  });

  it('rejects invalid UUIDs', () => {
    const invalidIds = [
      'not-a-uuid',
      '550e8400-e29b-41d4-a716-44665544000',
      '550e8400-e29b-41d4-a716-446655440000-extra',
      '',
    ];
    invalidIds.forEach((id: string) => {
      expect(isValidId(id)).toBe(false);
    });
  });
});

describe('Primary formats', () => {
  it('has 11 primary formats', () => {
    expect(PRIMARY_FORMATS).toHaveLength(11);
  });

  it('validates correct formats', () => {
    PRIMARY_FORMATS.forEach((format: string) => {
      expect(isValidPrimaryFormat(format)).toBe(true);
    });
  });

  it('rejects invalid formats', () => {
    const invalidFormats = ['Comic', 'Audiobook', 'Unknown', ''];
    invalidFormats.forEach((format: string) => {
      expect(isValidPrimaryFormat(format)).toBe(false);
    });
  });

  it('contains expected values', () => {
    expect(PRIMARY_FORMATS).toContain('Novels and Novellas');
    expect(PRIMARY_FORMATS).toContain('Short Stories');
    expect(PRIMARY_FORMATS).toContain('Poetry');
    expect(PRIMARY_FORMATS).toContain('Drama');
    expect(PRIMARY_FORMATS).toContain('Essays & Criticism');
    expect(PRIMARY_FORMATS).toContain('Philosophy & Ideas');
    expect(PRIMARY_FORMATS).toContain('History');
    expect(PRIMARY_FORMATS).toContain('Biography & Memoir');
    expect(PRIMARY_FORMATS).toContain('Letters & Speeches');
    expect(PRIMARY_FORMATS).toContain('Religion & Mythology');
    expect(PRIMARY_FORMATS).toContain('Collections & Anthologies');
  });
});
