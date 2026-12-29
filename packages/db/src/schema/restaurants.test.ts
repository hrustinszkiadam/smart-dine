import { getTableName } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../../test/database.js';
import { newRestaurant } from '../../test/restaurant.js';
import { addMember } from '../../test/user.js';
import { createDatabase } from '../client.js';
import { runMigrations } from '../migrate.js';
import { type Tenant, withTenant } from '../tenant.js';
import {
  closures,
  menuCategories,
  menuItems,
  openingHours,
  restaurants,
  tables,
} from './index.js';

let database: ReturnType<typeof createDatabase>;
let published: string;
let hidden: string;
let other: string;
let asPublished: Tenant;
let asHidden: Tenant;

const guest = { userId: null, restaurantId: null };
const children = [closures, menuItems, menuCategories, openingHours, tables];

async function addRestaurant(slug: string, isPublished: boolean) {
  const { db } = database;
  const [restaurant] = await db
    .insert(restaurants)
    .values(newRestaurant(slug, { isPublished }))
    .returning();
  const restaurantId = restaurant!.id;
  const [category] = await db
    .insert(menuCategories)
    .values({ restaurantId, name: { en: 'Mains' }, position: 0 })
    .returning();
  await db.insert(menuItems).values({
    restaurantId,
    categoryId: category!.id,
    name: { en: 'Stew' },
    position: 0,
    price: 1000,
    allergens: ['milk'],
  });
  await db
    .insert(openingHours)
    .values({ restaurantId, weekday: 1, opens: '10:00', closes: '22:00' });
  await db.insert(closures).values({ restaurantId, date: '2027-12-24' });
  await db.insert(tables).values({
    restaurantId,
    label: '1',
    seats: 2,
    shape: 'round',
    x: 0,
    y: 0,
    width: 80,
    height: 80,
  });
  return restaurantId;
}

beforeAll(async () => {
  const url = await createEmptyDatabase();
  await runMigrations(url);
  database = createDatabase(url);
  published = await addRestaurant('published', true);
  other = await addRestaurant('other', true);
  hidden = await addRestaurant('hidden', false);
  asPublished = await addMember(database.db, published);
  asHidden = await addMember(database.db, hidden);
});

afterAll(async () => {
  await database.close();
});

describe('row-level security', () => {
  it('covers every table with a restaurant_id', async () => {
    const { rows } = await database.pool.query(`
      SELECT c.relname FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
        AND (c.relname = 'restaurants' OR EXISTS (
          SELECT 1 FROM pg_attribute a
          WHERE a.attrelid = c.oid AND a.attname = 'restaurant_id'))
        AND NOT (c.relrowsecurity AND EXISTS (
          SELECT 1 FROM pg_policy p WHERE p.polrelid = c.oid))`);

    expect(rows).toEqual([]);
  });

  it('shows guests only published restaurants', async () => {
    const rows = await withTenant(database.db, guest, (tx) =>
      tx.select({ slug: restaurants.slug }).from(restaurants),
    );

    expect(rows.map(({ slug }) => slug).toSorted()).toEqual([
      'other',
      'published',
    ]);
  });

  it('shows a hidden restaurant to itself', async () => {
    const rows = await withTenant(database.db, asHidden, (tx) =>
      tx.select({ id: restaurants.id }).from(restaurants),
    );

    expect(rows).toContainEqual({ id: hidden });
  });

  it.each(children.map((table) => [getTableName(table), table] as const))(
    'protects %s',
    async (_name, table) => {
      const visible = await withTenant(database.db, guest, (tx) =>
        tx.select({ restaurantId: table.restaurantId }).from(table),
      );
      const changed = await withTenant(database.db, asPublished, (tx) =>
        tx.delete(table).returning({ restaurantId: table.restaurantId }),
      );

      expect(visible.map(({ restaurantId }) => restaurantId)).not.toContain(
        hidden,
      );
      expect(visible).toHaveLength(2);
      expect(new Set(changed.map(({ restaurantId }) => restaurantId))).toEqual(
        new Set([published]),
      );
    },
  );

  it('stops one restaurant from changing another', async () => {
    const rows = await withTenant(database.db, asPublished, (tx) =>
      tx
        .update(restaurants)
        .set({ name: 'Changed' })
        .returning({ id: restaurants.id }),
    );

    expect(rows).toEqual([{ id: published }]);
  });
});

const insert = (changes: Parameters<typeof newRestaurant>[1]) =>
  database.db.insert(restaurants).values(newRestaurant('broken', changes));

describe('constraints', () => {
  it('requires texts in the main language', async () => {
    await expect(insert({ defaultLocale: 'hu' })).rejects.toMatchObject({
      cause: { constraint: 'restaurants_main_language' },
    });
  });

  it('keeps demo restaurants private', async () => {
    await expect(
      insert({ isPublished: true, demoExpiresAt: new Date() }),
    ).rejects.toMatchObject({
      cause: { constraint: 'restaurants_demo_is_private' },
    });
  });

  it('keeps menu items in a category of their own restaurant', async () => {
    const [category] = await database.db
      .insert(menuCategories)
      .values({ restaurantId: other, name: { en: 'Soups' }, position: 1 })
      .returning();

    await expect(
      database.db.insert(menuItems).values({
        restaurantId: published,
        categoryId: category!.id,
        name: { en: 'Soup' },
        position: 0,
        price: 1,
        allergens: [],
      }),
    ).rejects.toMatchObject({
      cause: { constraint: 'menu_items_category_fk' },
    });
  });
});
