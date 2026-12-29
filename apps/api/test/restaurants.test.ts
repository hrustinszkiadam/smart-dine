import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import {
  menuSchema,
  problemSchema,
  restaurantFacetsSchema,
  restaurantListSchema,
  restaurantSchema,
} from '@smartdine/contracts';
import { createDatabase, schema } from '@smartdine/db';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { runMigrations } from '../../../packages/db/dist/migrate.js';
import { createDocument } from '../src/configure-app.js';
import { createApp } from './create-app.js';
import { testEnv } from './env.js';

type NewRestaurant = typeof schema.restaurants.$inferInsert;

const {
  closures,
  menuCategories,
  menuItems,
  openingHours,
  restaurants,
  tables,
} = schema;

const ownUpdate = new Date('2026-01-01T10:00:00.000Z');
const menuUpdate = new Date('2026-02-02T10:00:00.000Z');
const hidden = 'hidden-cellar';

function restaurant(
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
    updatedAt: ownUpdate,
    ...changes,
  };
}

let app: INestApplication;
const ids: Record<string, string> = {};

beforeAll(async () => {
  await runMigrations(inject('databaseUrl'));
  const database = createDatabase(inject('databaseUrl'));
  const { db } = database;

  const inserted = await db
    .insert(restaurants)
    .values([
      restaurant('alfold', {
        name: 'Alföld Kert',
        summary: { en: 'Stews by the river', hu: 'Pörkölt a folyónál' },
        depositPerGuest: 200000,
      }),
      restaurant('donau', {
        city: 'vienna',
        cuisine: 'wine-bar',
        currency: 'EUR',
      }),
      restaurant('gyor-pasta', {
        name: '100% Pasta_Bar',
        city: 'gyor',
        cuisine: 'italian',
      }),
      restaurant('tisza', { city: 'szeged', cuisine: 'hungarian' }),
      restaurant(hidden, {
        name: 'Alföld Hidden',
        city: 'vienna',
        cuisine: 'asian',
        isPublished: false,
      }),
    ])
    .returning({ id: restaurants.id, slug: restaurants.slug });
  for (const { id, slug } of inserted) ids[slug] = id;

  for (const slug of ['alfold', hidden]) {
    const restaurantId = ids[slug]!;
    await db.insert(openingHours).values([
      { restaurantId, weekday: 5, opens: '18:00', closes: '01:00' },
      { restaurantId, weekday: 1, opens: '11:30', closes: '22:00' },
    ]);
    await db.insert(closures).values([
      { restaurantId, date: '2000-01-01' },
      { restaurantId, date: '2999-01-01', reason: { en: 'Holiday' } },
    ]);
    await db.insert(tables).values(
      ['10', '2', '1'].map((label) => ({
        restaurantId,
        label,
        seats: 4,
        shape: 'round' as const,
        x: 100,
        y: 100,
        width: 80,
        height: 80,
      })),
    );
    const [drinks, mains] = await db
      .insert(menuCategories)
      .values([
        { restaurantId, name: { en: 'Drinks' }, position: 2 },
        { restaurantId, name: { en: 'Mains' }, position: 1 },
      ])
      .returning({ id: menuCategories.id });
    const item = {
      restaurantId,
      categoryId: mains!.id,
      price: 450000,
      allergens: [],
      updatedAt: new Date('2025-01-01T00:00:00.000Z'),
    };
    await db.insert(menuItems).values([
      { ...item, name: { en: 'Second' }, position: 2 },
      {
        ...item,
        name: { en: 'First' },
        position: 1,
        allergens: ['gluten'],
        updatedAt: menuUpdate,
      },
      {
        ...item,
        categoryId: drinks!.id,
        name: { en: 'Water' },
        position: 1,
      },
    ]);
  }
  await database.close();

  app = await createApp(testEnv());
  await app.init();
});
afterAll(() => app.close());

const get = (path: string) =>
  request(app.getHttpServer()).get(`/api/v1/restaurants${path}`);

async function list(query: Record<string, string | number> = {}) {
  const response = await get('').query(query);
  expect(response.status).toBe(200);
  return restaurantListSchema.parse(response.body);
}

const slugs = async (query: Record<string, string>) =>
  (await list(query)).items.map((item) => item.slug);

describe('GET /restaurants', () => {
  it('lists the published restaurants by slug', async () => {
    const result = await list();
    expect(result.items.map((item) => item.slug)).toEqual([
      'alfold',
      'donau',
      'gyor-pasta',
      'tisza',
    ]);
    expect(result.total).toBe(4);
    expect(result.nextCursor).toBeNull();
  });

  it('takes updatedAt from the newest of the restaurant and its menu', async () => {
    const { items } = await list();
    expect(items[0]!.updatedAt).toBe(menuUpdate.toISOString());
    expect(items[1]!.updatedAt).toBe(ownUpdate.toISOString());
  });

  it.each([
    ['ALFOLD', ['alfold']],
    ['porkolt a folyonal', ['alfold']],
    ['STEWS', ['alfold']],
    ['becs', ['donau']],
    ['Vienna', ['donau']],
    ['borbar', ['donau']],
    ['győr', ['gyor-pasta']],
    ['olasz', ['gyor-pasta']],
    ['%', ['gyor-pasta']],
    ['_', ['gyor-pasta']],
    ['\\', []],
    ['hidden', []],
    ['asian', []],
  ])('searches for %s', async (q, expected) => {
    expect(await slugs({ q })).toEqual(expected);
  });

  it('filters by city and cuisine', async () => {
    expect(await slugs({ city: 'vienna' })).toEqual(['donau']);
    expect(await slugs({ cuisine: 'italian' })).toEqual(['gyor-pasta']);
    expect(await slugs({ city: 'vienna', cuisine: 'italian' })).toEqual([]);
  });

  it('pages without gaps and keeps the total', async () => {
    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page = await list({ limit: 3, ...(cursor && { cursor }) });
      expect(page.total).toBe(4);
      seen.push(...page.items.map((item) => item.slug));
      cursor = page.nextCursor;
    } while (cursor);
    expect(seen).toEqual(['alfold', 'donau', 'gyor-pasta', 'tisza']);
  });

  it.each([{ limit: 51 }, { limit: 0 }, { city: 'paris' }])(
    'refuses %o',
    async (query) => {
      const response = await get('').query(query);
      expect(response.status).toBe(400);
      expect(response.type).toBe('application/problem+json');
      expect(problemSchema.parse(response.body).code).toBe('VALIDATION_FAILED');
    },
  );
});

describe('GET /restaurants/facets', () => {
  it('counts only published restaurants', async () => {
    const response = await get('/facets');
    expect(response.status).toBe(200);
    expect(restaurantFacetsSchema.parse(response.body)).toEqual({
      cities: ['budapest', 'gyor', 'szeged', 'vienna'].map((city) => ({
        city,
        count: 1,
      })),
      cuisines: ['bistro', 'hungarian', 'italian', 'wine-bar'].map(
        (cuisine) => ({ cuisine, count: 1 }),
      ),
    });
  });
});

describe('GET /restaurants/:slug', () => {
  it('returns hours, coming closures and tables in order', async () => {
    const response = await get('/alfold');
    expect(response.status).toBe(200);
    const body = restaurantSchema.parse(response.body);
    expect(body.openingHours).toEqual([
      { weekday: 1, opens: '11:30', closes: '22:00' },
      { weekday: 5, opens: '18:00', closes: '01:00' },
    ]);
    expect(body.closures).toEqual([
      { date: '2999-01-01', reason: { en: 'Holiday' } },
    ]);
    expect(body.tables.map((table) => table.label)).toEqual(['1', '2', '10']);
    expect(body.depositPerGuest).toEqual({ amount: 200000, currency: 'HUF' });
    expect(body.updatedAt).toBe(menuUpdate.toISOString());
  });

  it.each([hidden, 'missing'])('answers %s with 404', async (slug) => {
    const response = await get(`/${slug}`);
    expect(response.status).toBe(404);
    expect(problemSchema.parse(response.body).code).toBe('NOT_FOUND');
  });
});

describe('GET /restaurants/:id/menu', () => {
  it('returns categories and items by position', async () => {
    const response = await get(`/${ids['alfold']}/menu`);
    expect(response.status).toBe(200);
    const { categories } = menuSchema.parse(response.body);
    expect(
      categories.map(({ name, items }) => [
        name.en,
        items.map((item) => item.name.en),
      ]),
    ).toEqual([
      ['Mains', ['First', 'Second']],
      ['Drinks', ['Water']],
    ]);
    expect(categories[0]!.items[0]!.price).toEqual({
      amount: 450000,
      currency: 'HUF',
    });
  });

  it('answers an unpublished or missing restaurant with 404', async () => {
    for (const id of [ids[hidden], '00000000-0000-4000-8000-000000000000']) {
      const response = await get(`/${id}/menu`);
      expect(response.status).toBe(404);
      expect(problemSchema.parse(response.body).code).toBe('NOT_FOUND');
    }
  });

  it('refuses an id that is not a uuid', async () => {
    const response = await get('/alfold/menu');
    expect(response.status).toBe(400);
    expect(problemSchema.parse(response.body).code).toBe('VALIDATION_FAILED');
  });
});

describe('the document', () => {
  it('describes the query and the responses', () => {
    const operation = createDocument(app).paths['/api/v1/restaurants']!.get!;
    expect(
      operation.parameters?.map((parameter) =>
        'name' in parameter ? parameter.name : parameter.$ref,
      ),
    ).toEqual(['q', 'city', 'cuisine', 'cursor', 'limit']);
    expect(operation.responses['200']).toHaveProperty(
      'content.application/json.schema.properties.total',
    );
  });
});
