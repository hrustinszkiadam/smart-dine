import { z } from 'zod';
import { floorTableSchema, roomSchema } from './floor.js';
import { locales } from './locale.js';
import { currencySchema, moneySchema } from './money.js';
import { cities, cuisines } from './places.js';
import { translatedSchema } from './translated.js';

export const citySchema = z.enum(cities);
export const cuisineSchema = z.enum(cuisines);

/** The 14 allergens that EU law requires on a menu. */
export const allergens = [
  'celery',
  'crustaceans',
  'eggs',
  'fish',
  'gluten',
  'lupin',
  'milk',
  'molluscs',
  'mustard',
  'nuts',
  'peanuts',
  'sesame',
  'soy',
  'sulphites',
] as const;
export const allergenSchema = z.enum(allergens);
export type Allergen = z.infer<typeof allergenSchema>;

export const photoSchema = z.object({
  src: z.string().startsWith('/'),
  alt: translatedSchema,
});
export type Photo = z.infer<typeof photoSchema>;

/** ISO weekdays: Monday is 1. A place that closes at or before it opens closes the next day. */
export const openingPeriodSchema = z.object({
  weekday: z.number().int().min(1).max(7),
  opens: z.iso.time({ precision: -1 }),
  closes: z.iso.time({ precision: -1 }),
});
export type OpeningPeriod = z.infer<typeof openingPeriodSchema>;

export const closureSchema = z.object({
  date: z.iso.date(),
  reason: translatedSchema.nullable(),
});
export type Closure = z.infer<typeof closureSchema>;

export const restaurantSummarySchema = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  summary: translatedSchema,
  city: citySchema,
  cuisine: cuisineSchema,
  priceLevel: z.number().int().min(1).max(3),
  photo: photoSchema,
  updatedAt: z.iso.datetime(),
});
export type RestaurantSummary = z.infer<typeof restaurantSummarySchema>;

export const restaurantSchema = restaurantSummarySchema.extend({
  description: translatedSchema,
  address: z.string(),
  postalCode: z.string(),
  country: z.string().length(2),
  phone: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  timeZone: z.string(),
  defaultLocale: z.enum(locales),
  currency: currencySchema,
  depositPerGuest: moneySchema.nullable(),
  openingHours: z.array(openingPeriodSchema),
  closures: z.array(closureSchema),
  room: roomSchema,
  tables: z.array(floorTableSchema),
});
export type Restaurant = z.infer<typeof restaurantSchema>;

/** What every staff screen needs to know about its restaurant. */
export const venueSchema = restaurantSchema.pick({
  id: true,
  name: true,
  timeZone: true,
  defaultLocale: true,
});
export type Venue = z.infer<typeof venueSchema>;

export const menuItemSchema = z.object({
  id: z.uuid(),
  name: translatedSchema,
  description: translatedSchema.nullable(),
  price: moneySchema,
  allergens: z.array(allergenSchema),
  photo: photoSchema.nullable(),
  isAvailable: z.boolean(),
});
export type MenuItem = z.infer<typeof menuItemSchema>;

export const menuSchema = z.object({
  categories: z.array(
    z.object({
      id: z.uuid(),
      name: translatedSchema,
      items: z.array(menuItemSchema),
    }),
  ),
});
export type Menu = z.infer<typeof menuSchema>;

export const restaurantQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  city: citySchema.optional(),
  cuisine: cuisineSchema.optional(),
  /** The slug of the last restaurant on the previous page. */
  cursor: z.string().max(80).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(24),
});
export type RestaurantQuery = z.infer<typeof restaurantQuerySchema>;

export const restaurantListSchema = z.object({
  items: z.array(restaurantSummarySchema),
  total: z.number().int(),
  nextCursor: z.string().nullable(),
});
export type RestaurantList = z.infer<typeof restaurantListSchema>;

/** How many published restaurants each city and cuisine has. Empty ones are left out. */
export const restaurantFacetsSchema = z.object({
  cities: z.array(z.object({ city: citySchema, count: z.number().int() })),
  cuisines: z.array(
    z.object({ cuisine: cuisineSchema, count: z.number().int() }),
  ),
});
export type RestaurantFacets = z.infer<typeof restaurantFacetsSchema>;
