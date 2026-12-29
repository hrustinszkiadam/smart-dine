import type { schema } from '../src/index.js';

type NewRestaurant = typeof schema.restaurants.$inferInsert;

export function newRestaurant(
  slug: string,
  changes: Partial<NewRestaurant> = {},
): NewRestaurant {
  return {
    slug,
    name: slug,
    summary: { en: 'Summary' },
    description: { en: 'Description' },
    city: 'budapest',
    cuisine: 'bistro',
    priceLevel: 2,
    photo: { src: '/photos/dumplings.jpg', alt: { en: 'Dumplings' } },
    address: 'Teszt utca 1.',
    postalCode: '1000',
    country: 'HU',
    phone: '+36 1 555 0100',
    latitude: 47.5,
    longitude: 19,
    timeZone: 'Europe/Budapest',
    defaultLocale: 'en',
    currency: 'HUF',
    room: { outline: [], features: [] },
    ...changes,
  };
}
