import { randomUUID } from 'node:crypto';
import { type Money, menuSchema, restaurantSchema } from '@smartdine/contracts';
import * as schema from '../schema/index.js';
import type { Transaction } from '../tenant.js';
import type { SeedRestaurant } from './build.js';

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

/** Returns the new id, or null when the slug is taken. Needs the owner role. */
export async function insertRestaurant(
  tx: Pick<Transaction, 'insert'>,
  content: SeedRestaurant,
  state: { isPublished: true } | { isPublished: false; demoExpiresAt: Date },
): Promise<string | null> {
  const { restaurant, menu } = validated(content);
  const { id: restaurantId, openingHours, closures, tables } = restaurant;
  const inserted = await tx
    .insert(schema.restaurants)
    .values({
      ...restaurant,
      updatedAt: undefined,
      depositPerGuest: restaurant.depositPerGuest?.amount ?? null,
      ...state,
    })
    .onConflictDoNothing({ target: schema.restaurants.slug })
    .returning({ slug: schema.restaurants.slug });
  if (inserted.length === 0) return null;

  await tx
    .insert(schema.openingHours)
    .values(ownedBy(restaurantId, openingHours));
  if (closures.length > 0) {
    await tx.insert(schema.closures).values(ownedBy(restaurantId, closures));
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
  return restaurantId;
}
