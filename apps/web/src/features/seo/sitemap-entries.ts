import {
  locales,
  minRestaurantsPerPage,
  type RestaurantSummary,
} from '@smartdine/contracts';
import type { MetadataRoute } from 'next';
import { privacyUpdatedAt } from '@/lib/page-dates';
import { languagesOf, pageUrl } from '@/lib/page-metadata';

type Listed = Pick<
  RestaurantSummary,
  'slug' | 'city' | 'cuisine' | 'updatedAt'
>;

/** Each address once per language. A page whose last change isn't recorded has no date. */
export function sitemapEntries(
  restaurants: readonly Listed[],
): MetadataRoute.Sitemap {
  const pages: { path: string; lastModified?: string | Date }[] = [
    { path: '/' },
    { path: '/restaurants', lastModified: latest(restaurants) },
    ...placePages(restaurants, 'city', '/restaurants/in'),
    ...placePages(restaurants, 'cuisine', '/restaurants/cuisine'),
    ...restaurants.map(({ slug, updatedAt }) => ({
      path: `/r/${slug}`,
      lastModified: updatedAt,
    })),
    { path: '/demo' },
    { path: '/about' },
    { path: '/privacy', lastModified: privacyUpdatedAt },
  ];

  return pages.flatMap(({ path, lastModified }) =>
    locales.map((locale) => ({
      url: pageUrl(path, locale),
      lastModified,
      alternates: { languages: languagesOf(path) },
    })),
  );
}

function placePages(
  restaurants: readonly Listed[],
  kind: 'city' | 'cuisine',
  base: string,
) {
  return [...Map.groupBy(restaurants, (restaurant) => restaurant[kind])]
    .filter(([, found]) => found.length >= minRestaurantsPerPage)
    .map(([place, found]) => ({
      path: `${base}/${place}`,
      lastModified: latest(found),
    }));
}

const latest = (restaurants: readonly Listed[]) =>
  restaurants
    .map(({ updatedAt }) => updatedAt)
    .toSorted()
    .at(-1);
