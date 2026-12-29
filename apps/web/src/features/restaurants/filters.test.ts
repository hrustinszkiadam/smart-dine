import { describe, expect, it } from 'vitest';
import { readCursor, readFilters, restaurantsPath } from './filters';

describe('readFilters', () => {
  it('reads what the form sends, with empty fields', () => {
    expect(readFilters({ q: ' pasta ', city: 'gyor', cuisine: '' })).toEqual({
      q: 'pasta',
      city: 'gyor',
      cuisine: undefined,
    });
  });

  it('leaves out values that no filter has', () => {
    expect(
      readFilters({ q: '\0 ', city: 'atlantis', cuisine: ['asian', 'bistro'] }),
    ).toEqual({ q: undefined, city: undefined, cuisine: 'asian' });
  });

  it('shortens a search that the API would refuse', () => {
    expect(readFilters({ q: 'a'.repeat(200) }).q).toHaveLength(80);
  });
});

it('ignores a cursor that cannot be a slug', () => {
  expect(readCursor({ cursor: 'nonna-berta' })).toBe('nonna-berta');
  expect(readCursor({ cursor: '../x' })).toBeUndefined();
});

it('keeps the filters in the address of the next page', () => {
  expect(restaurantsPath({ q: 'sör & bor', city: 'vienna' }, 'kleine')).toBe(
    '/restaurants?q=s%C3%B6r+%26+bor&city=vienna&cursor=kleine',
  );
  expect(restaurantsPath({})).toBe('/restaurants');
});
