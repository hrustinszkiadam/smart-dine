import { z } from 'zod';
import type { Locale } from './locale.js';

type Name = Record<Locale, string>;

export const cityNames = {
  budapest: { en: 'Budapest', hu: 'Budapest' },
  szeged: { en: 'Szeged', hu: 'Szeged' },
  gyor: { en: 'Győr', hu: 'Győr' },
  vienna: { en: 'Vienna', hu: 'Bécs' },
} satisfies Record<string, Name>;

export const cuisineNames = {
  hungarian: { en: 'Hungarian', hu: 'Magyar' },
  italian: { en: 'Italian', hu: 'Olasz' },
  bistro: { en: 'Bistro', hu: 'Bisztró' },
  asian: { en: 'Asian', hu: 'Ázsiai' },
  'wine-bar': { en: 'Wine bar', hu: 'Borbár' },
} satisfies Record<string, Name>;

export type City = keyof typeof cityNames;
export type Cuisine = keyof typeof cuisineNames;

export const cities = Object.keys(cityNames) as [City, ...City[]];
export const cuisines = Object.keys(cuisineNames) as [Cuisine, ...Cuisine[]];

export const citySchema = z.enum(cities);
export const cuisineSchema = z.enum(cuisines);

/** City and cuisine pages with fewer restaurants are not published. */
export const minRestaurantsPerPage = 3;
