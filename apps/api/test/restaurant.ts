import { schema } from '@smartdine/db';
import type { TestDatabase } from './database.js';

type NewRestaurant = typeof schema.restaurants.$inferInsert;

const { openingHours, restaurants, tables } = schema;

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
    photo: { src: '/photos/a.jpg', alt: { en: 'A table' } },
    address: 'Test street 1',
    postalCode: '1000',
    country: 'HU',
    phone: '+36 1 555 0100',
    latitude: 47.5,
    longitude: 19,
    timeZone: 'Europe/Budapest',
    defaultLocale: 'en',
    currency: 'HUF',
    room: {
      outline: [
        { x: 0, y: 0 },
        { x: 500, y: 0 },
        { x: 500, y: 400 },
      ],
      features: [],
    },
    isPublished: true,
    ...changes,
  };
}

/** Open every day from 12:00 to 22:00, with tables for 2, 4 and 6. */
export async function addRestaurant(
  { db }: TestDatabase,
  slug: string,
  changes: Partial<NewRestaurant> = {},
) {
  const [restaurant] = await db
    .insert(restaurants)
    .values(newRestaurant(slug, changes))
    .returning();
  const restaurantId = restaurant!.id;
  await db.insert(openingHours).values(
    [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      restaurantId,
      weekday,
      opens: '12:00',
      closes: '22:00',
    })),
  );
  const added = await db
    .insert(tables)
    .values(
      [2, 4, 6].map((seats) => ({
        restaurantId,
        label: String(seats),
        seats,
        shape: 'round' as const,
        x: 100,
        y: 100,
        width: 80,
        height: 80,
      })),
    )
    .returning();
  const [forTwo, forFour, forSix] = added.map((table) => table.id);
  return {
    id: restaurantId,
    forTwo: forTwo!,
    forFour: forFour!,
    forSix: forSix!,
  };
}
