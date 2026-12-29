import 'server-only';

import { io } from 'next/cache';
import { cache } from 'react';
import { getFacets, getRestaurant } from '@/lib/api/restaurants';

/** Five that differ in city, cuisine and price. The first one's plan is at the top of the page. */
const featured = [
  'fustos-kanal',
  'nonna-berta',
  'kleine-gabel',
  'setater-9',
  'teglagyar',
];

/** Null when the API fails: the rest of the home page doesn't need it. */
export const loadHome = cache(async () => {
  await io();
  try {
    const [facets, ...restaurants] = await Promise.all([
      getFacets(),
      ...featured.map(getRestaurant),
    ]);
    return {
      facets,
      restaurants: restaurants.filter((found) => found !== null),
    };
  } catch (error) {
    console.error('The home page could not load its restaurants', error);
    return null;
  }
});
