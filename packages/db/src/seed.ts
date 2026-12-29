import { randomUUID } from 'node:crypto';
import { type Money, menuSchema, restaurantSchema } from '@smartdine/contracts';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Client } from 'pg';
import * as schema from './schema/index.js';
import type { SeedRestaurant } from './seed/build.js';
import { seedRestaurants } from './seed/restaurants.js';

const withId = <T extends object>(value: T) => ({ id: randomUUID(), ...value });

const ownedBy = <T extends object>(restaurantId: string, rows: T[]) =>
  rows.map((row) => ({ ...row, restaurantId }));

function validated({ menu, ...content }: SeedRestaurant) {
  const money = (amount: number): Money => ({
    amount: Math.round(amount * 100),
    currency: content.currency,
  });

  return {
    restaurant: restaurantSchema.parse({
      ...withId(content),
      updatedAt: new Date().toISOString(),
      depositPerGuest:
        content.depositPerGuest === null
          ? null
          : money(content.depositPerGuest),
      tables: content.tables.map(withId),
    }),
    menu: menuSchema.parse({
      categories: menu.map(({ name, items }) =>
        withId({
          name,
          items: items.map((item) =>
            withId({ ...item, price: money(item.price) }),
          ),
        }),
      ),
    }),
  };
}

/** Adds the restaurants whose slug doesn't exist yet and returns those slugs. Existing ones are never changed. */
export async function runSeed(connectionString: string): Promise<string[]> {
  const contents = seedRestaurants.map(validated);
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const db = drizzle(client);
    const added: string[] = [];
    for (const { restaurant, menu } of contents) {
      const {
        id: restaurantId,
        slug,
        openingHours,
        closures,
        tables,
      } = restaurant;

      await db.transaction(async (tx) => {
        const inserted = await tx
          .insert(schema.restaurants)
          .values({
            ...restaurant,
            updatedAt: undefined,
            depositPerGuest: restaurant.depositPerGuest?.amount ?? null,
            isPublished: true,
          })
          .onConflictDoNothing({ target: schema.restaurants.slug })
          .returning({ slug: schema.restaurants.slug });
        if (inserted.length === 0) return;

        await tx
          .insert(schema.openingHours)
          .values(ownedBy(restaurantId, openingHours));
        if (closures.length > 0) {
          await tx
            .insert(schema.closures)
            .values(ownedBy(restaurantId, closures));
        }
        await tx.insert(schema.tables).values(ownedBy(restaurantId, tables));
        await tx.insert(schema.menuCategories).values(
          ownedBy(
            restaurantId,
            menu.categories.map(({ id, name }, position) => ({
              id,
              name,
              position,
            })),
          ),
        );
        await tx.insert(schema.menuItems).values(
          ownedBy(
            restaurantId,
            menu.categories.flatMap(({ id: categoryId, items }) =>
              items.map((item, position) => ({
                ...item,
                categoryId,
                position,
                price: item.price.amount,
              })),
            ),
          ),
        );
        added.push(slug);
      });
    }
    return added;
  } finally {
    await client.end();
  }
}

if (import.meta.main) {
  const url =
    process.env['DATABASE_URL_UNPOOLED'] || process.env['DATABASE_URL'];
  if (url) {
    const added = await runSeed(url);
    console.log(`Restaurants added: ${added.join(', ') || 'none'}.`);
  } else {
    console.error(
      'Set DATABASE_URL_UNPOOLED or DATABASE_URL to seed the database.',
    );
    process.exitCode = 1;
  }
}
