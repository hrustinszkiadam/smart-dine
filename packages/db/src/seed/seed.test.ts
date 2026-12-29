import {
  cities,
  cuisines,
  type Locale,
  minRestaurantsPerPage,
  type Translated,
} from '@smartdine/contracts';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../../test/database.js';
import {
  fitsInside,
  fixtureRectangle,
  gapBetween,
} from '../../test/geometry.js';
import { createDatabase } from '../client.js';
import { runMigrations } from '../migrate.js';
import * as schema from '../schema/index.js';
import { runSeed } from '../seed.js';
import type { SeedRestaurant } from './build.js';
import { seedRestaurants } from './restaurants.js';

const photosFolder = join(import.meta.dirname, '../../../../apps/web/public');

const each = seedRestaurants.map(
  (restaurant) => [restaurant.slug, restaurant] as const,
);

const countBy = (key: 'city' | 'cuisine', value: string) =>
  seedRestaurants.filter((restaurant) => restaurant[key] === value).length;

describe('runSeed', () => {
  let url: string;
  let database: ReturnType<typeof createDatabase>;

  beforeAll(async () => {
    url = await createEmptyDatabase();
    await runMigrations(url);
    database = createDatabase(url);
  });
  afterAll(() => database.close());

  const allRows = () =>
    Promise.all(
      [
        schema.restaurants,
        schema.openingHours,
        schema.closures,
        schema.tables,
        schema.menuCategories,
        schema.menuItems,
      ].map((table) => database.db.select().from(table).orderBy(asc(table.id))),
    );

  it('adds everything once and keeps later edits', async () => {
    const slugs = seedRestaurants.map(({ slug }) => slug);
    expect(await runSeed(url)).toEqual(slugs);

    await database.db
      .update(schema.restaurants)
      .set({ name: 'Changed by the owner' })
      .where(eq(schema.restaurants.slug, slugs[0]!));
    const before = await allRows();

    expect(await runSeed(url)).toEqual([]);
    expect(await allRows()).toEqual(before);
    expect(before.map((rows) => rows.length)).toEqual([
      15,
      seedRestaurants.flatMap(({ openingHours }) => openingHours).length,
      seedRestaurants.flatMap(({ closures }) => closures).length,
      seedRestaurants.flatMap(({ tables }) => tables).length,
      seedRestaurants.flatMap(({ menu }) => menu).length,
      seedRestaurants.flatMap(itemsOf).length,
    ]);
  });

  it('can run twice at the same time', async () => {
    const other = await createEmptyDatabase();
    await runMigrations(other);

    const added = await Promise.all([runSeed(other), runSeed(other)]);

    expect(added.flat().toSorted()).toEqual(
      seedRestaurants.map(({ slug }) => slug).toSorted(),
    );
  });
});

describe('restaurants', () => {
  it.each(cities)('has enough in %s', (city) => {
    expect(countBy('city', city)).toBeGreaterThanOrEqual(minRestaurantsPerPage);
  });

  it.each(cuisines)('has enough of %s', (cuisine) => {
    expect(countBy('cuisine', cuisine)).toBeGreaterThanOrEqual(
      minRestaurantsPerPage,
    );
  });

  it('gives each one its own main photo', () => {
    const sources = seedRestaurants.map(({ photo }) => photo.src);
    expect(new Set(sources).size).toBe(sources.length);
  });
});

const itemsOf = ({ menu }: SeedRestaurant) =>
  menu.flatMap(({ items }) => items);

function textsOf(restaurant: SeedRestaurant): Translated[] {
  const { summary, description, photo, closures, menu } = restaurant;
  const items = itemsOf(restaurant);
  return [
    summary,
    description,
    photo.alt,
    ...closures.map(({ reason }) => reason),
    ...menu.map(({ name }) => name),
    ...items.map(({ name }) => name),
    ...items.map((item) => item.description),
    ...items.map((item) => item.photo?.alt),
  ].filter((text) => text != null);
}

describe.each(each)('%s', (_slug, restaurant) => {
  const { room, tables } = restaurant;

  it('has every text in its main language', () => {
    const main: Locale = restaurant.defaultLocale;
    expect(textsOf(restaurant).filter((text) => !text[main])).toEqual([]);
  });

  it('uses photos that exist', () => {
    const used = [
      restaurant.photo,
      ...itemsOf(restaurant).flatMap(({ photo }) => photo ?? []),
    ];
    const missing = used.filter(
      ({ src }) => !existsSync(join(photosFolder, src)),
    );
    expect(missing).toEqual([]);
  });

  it('keeps tables inside the room, with space for chairs', () => {
    const outside = tables.filter(
      (table) => !fitsInside(room.outline, table, 45),
    );
    expect(outside.map(({ label }) => label)).toEqual([]);
  });

  it('keeps tables apart from each other and from fixtures', () => {
    const fixtures = room.features.filter(
      ({ kind }) => kind !== 'window' && kind !== 'door',
    );
    const tooClose = tables.flatMap((table, index) => [
      ...tables
        .slice(index + 1)
        .filter((other) => gapBetween(table, other) < 50)
        .map((other) => `${table.label} and ${other.label}`),
      ...fixtures
        .filter((fixture) => gapBetween(table, fixtureRectangle(fixture)) < 40)
        .map(({ kind }) => `${table.label} and the ${kind}`),
    ]);
    expect(tooClose).toEqual([]);
  });
});
