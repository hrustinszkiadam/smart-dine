import type { City, Cuisine } from '@smartdine/contracts';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { sitemapEntries } from './sitemap-entries';

beforeEach(() => vi.stubEnv('APP_URL', 'https://example.test'));
afterEach(() => vi.unstubAllEnvs());

const place = (
  slug: string,
  city: City,
  cuisine: Cuisine,
  updatedAt: string,
) => ({ slug, city, cuisine, updatedAt });

const entries = () =>
  sitemapEntries([
    place('a', 'szeged', 'asian', '2026-12-01T00:00:00.000Z'),
    place('b', 'szeged', 'italian', '2026-12-03T00:00:00.000Z'),
    place('c', 'szeged', 'bistro', '2026-12-02T00:00:00.000Z'),
    place('d', 'vienna', 'bistro', '2026-12-04T00:00:00.000Z'),
  ]);

const find = (url: string) => entries().find((entry) => entry.url === url);

it('lists every page in both languages, with links to the other one', () => {
  const languages = {
    en: 'https://example.test/r/a',
    hu: 'https://example.test/hu/r/a',
    'x-default': 'https://example.test/r/a',
  };
  expect(find(languages.en)?.alternates).toEqual({ languages });
  expect(find(languages.hu)?.alternates).toEqual({ languages });
});

it('leaves out city and cuisine pages that are not published', () => {
  const places = entries()
    .map(({ url }) => url)
    .filter((url) => /\/restaurants\/./.test(url));
  expect(places).toEqual([
    'https://example.test/restaurants/in/szeged',
    'https://example.test/hu/restaurants/in/szeged',
  ]);
});

const dateOf = (path: string) =>
  find(`https://example.test${path}`)?.lastModified;

it('dates a page by the last change to what it shows', () => {
  expect(dateOf('/r/a')).toBe('2026-12-01T00:00:00.000Z');
  expect(dateOf('/restaurants/in/szeged')).toBe('2026-12-03T00:00:00.000Z');
  expect(dateOf('/restaurants')).toBe('2026-12-04T00:00:00.000Z');
  expect(dateOf('/about')).toBeUndefined();
});
