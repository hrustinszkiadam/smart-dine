import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { type Demo, maxDemos } from '@smartdine/contracts';
import { schema } from '@smartdine/db';
import { eq, inArray, isNotNull, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';
import { CleanupService } from '../src/maintenance/cleanup.service.js';
import { type Client, createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { testEnv } from './env.js';
import { addRestaurant, newRestaurant } from './restaurant.js';

const { restaurants, tabs, ticketItems, tickets } = schema;

let app: INestApplication;
let database: TestDatabase;
let visitor: Client;

beforeAll(async () => {
  database = await createTestDatabase();
  app = await createApp(testEnv({ DATABASE_URL: database.url }));
  await app.init();
});
afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(async () => {
  await database.db.delete(restaurants);
  visitor = createClient(app);
  await visitor.signIn();
});

async function openDemo(client = visitor, path = '/api/v1/demo') {
  const { body } = await client.post(path, { locale: 'en' }).expect(200);
  return body.demo as Demo;
}
const currentDemo = async () =>
  (await visitor.get('/api/v1/demo').expect(200)).body.demo as Demo | null;

it('opens a busy restaurant with its kiosks unlocked', async () => {
  expect(await currentDemo()).toBeNull();
  const demo = await openDemo();
  expect(await currentDemo()).toEqual(demo);

  const base = `/api/v1/restaurants/${demo.restaurantId}`;
  const { body: floor } = await visitor.get(`${base}/floor`).expect(200);
  expect(floor.tables).toHaveLength(15);
  expect(floor.visits).toHaveLength(5);
  expect(floor.arrivals).toHaveLength(4);
  const { body: kitchen } = await visitor.get(`${base}/kitchen`).expect(200);
  expect(kitchen.tickets).toHaveLength(3);
  for (const { name, pin } of demo.employees) {
    const { body } = await visitor.post(`${base}/kiosk/unlock`, { pin });
    expect(body.employee.name).toBe(name);
  }
});

it('gives a visitor one demo, however often they ask', async () => {
  const demos = await Promise.all([openDemo(), openDemo(), openDemo()]);
  expect(new Set(demos.map(({ slug }) => slug)).size).toBe(1);
  expect(await database.db.$count(restaurants)).toBe(1);
});

it('is private to its visitor', async () => {
  const { slug, restaurantId } = await openDemo();
  const stranger = createClient(app);
  await stranger.signIn();
  for (const client of [stranger, createClient(app)]) {
    await client.get(`/api/v1/restaurants/${slug}`).expect(404);
    await client.get(`/api/v1/restaurants/${restaurantId}/menu`).expect(404);
  }
  await stranger.get(`/api/v1/restaurants/${restaurantId}/floor`).expect(403);
  for (const client of [stranger, visitor]) {
    const { body } = await client.get('/api/v1/restaurants');
    expect(body.items).toEqual([]);
  }
  await visitor.get(`/api/v1/restaurants/${slug}`).expect(200);
});

it('follows what the visitor does', async () => {
  const { slug, restaurantId, table, done } = await openDemo();
  expect(done).toEqual([]);

  const { body: restaurant } = await visitor.get(`/api/v1/restaurants/${slug}`);
  const tomorrow = Temporal.Now.plainDateISO('Europe/Budapest').add({
    days: 1,
  });
  const { body: day } = await visitor.get(
    `/api/v1/restaurants/${restaurantId}/availability?date=${tomorrow}`,
  );
  const slot = day.slots.at(-1);
  const { body: held } = await visitor
    .post(`/api/v1/restaurants/${restaurantId}/reservations`, {
      tableId: restaurant.tables[2].id,
      startsAt: slot.startsAt,
      partySize: 2,
      locale: 'en',
    })
    .set('Idempotency-Key', randomUUID())
    .expect(201);
  expect((await currentDemo())!.done).toEqual([]);
  await visitor
    .post(`/api/v1/reservations/${held.id}/confirm`, {
      name: 'A Visitor',
      email: 'visitor@example.com',
      phone: '+36 30 000 0000',
    })
    .expect(200);
  expect((await currentDemo())!.done).toEqual(['booked']);

  const phone = createClient(app);
  const { body: menu } = await phone
    .get('/api/v1/table-session/menu')
    .set('X-Table-Token', table.token)
    .expect(200);
  await phone
    .post('/api/v1/table-session/tickets', {
      items: [{ menuItemId: menu.categories[0].items[0].id, quantity: 1 }],
    })
    .set('X-Table-Token', table.token)
    .set('Idempotency-Key', randomUUID())
    .expect(201);
  expect((await currentDemo())!.done).toEqual(['booked', 'ordered']);

  const ordered = database.db
    .select({ id: tickets.id })
    .from(tickets)
    .where(eq(tickets.source, 'guest'));
  await database.db
    .update(ticketItems)
    .set({ status: 'ready' })
    .where(inArray(ticketItems.ticketId, ordered));
  expect((await currentDemo())!.done).toEqual(['booked', 'ordered', 'cooked']);

  await database.db
    .update(ticketItems)
    .set({ status: 'voided' })
    .where(inArray(ticketItems.ticketId, ordered));
  expect((await currentDemo())!.done).toEqual(['booked']);
});

it('starts again from the beginning', async () => {
  const kept = await addRestaurant(database, 'kept');
  const first = await openDemo();
  await database.db.delete(ticketItems);
  const second = await openDemo(visitor, '/api/v1/demo/reset');
  expect(second.slug).not.toBe(first.slug);
  expect(await database.db.$count(ticketItems)).toBeGreaterThan(0);
  const left = await database.db.select().from(restaurants);
  expect(left.map(({ id }) => id).toSorted()).toEqual(
    [kept.id, second.restaurantId].toSorted(),
  );
});

it('says when too many demos are open', async () => {
  await database.db.insert(restaurants).values(
    Array.from({ length: maxDemos }, (_, index) =>
      newRestaurant(`demo-${index}`, {
        isPublished: false,
        demoExpiresAt: new Date(Date.now() + 60_000),
      }),
    ),
  );
  const { status, body } = await visitor.post('/api/v1/demo', { locale: 'en' });
  expect([status, body.code]).toEqual([503, 'DEMO_BUSY']);
});

it('makes room for a new demo when others have expired', async () => {
  await database.db.insert(restaurants).values(
    Array.from({ length: maxDemos }, (_, index) =>
      newRestaurant(`demo-${index}`, {
        isPublished: false,
        demoExpiresAt: new Date(Date.now() - 60_000),
      }),
    ),
  );
  await openDemo();
  expect(await database.db.$count(restaurants)).toBe(1);
});

it('goes away together with the account', async () => {
  const kept = await addRestaurant(database, 'kept');
  await openDemo();
  await visitor.post('/api/auth/delete-user').expect(200);
  const left = await database.db.select().from(restaurants);
  expect(left.map(({ id }) => id)).toEqual([kept.id]);
});

it('says when the bill of its table is closed', async () => {
  const { restaurantId, table } = await openDemo();
  expect(table.isOpen).toBe(true);
  await database.db
    .update(tabs)
    .set({ status: 'closed', closedAt: new Date(), payingSince: null })
    .where(eq(tabs.restaurantId, restaurantId));
  expect((await currentDemo())!.table.isOpen).toBe(false);
});

it('ends after a day, and the cleanup removes everything', async () => {
  const kept = await addRestaurant(database, 'kept');
  const { restaurantId } = await openDemo();
  const cleanup = app.get(CleanupService);
  await cleanup.run();
  expect(await database.db.$count(restaurants)).toBe(2);

  await database.db
    .update(restaurants)
    .set({ demoExpiresAt: sql`now() - interval '1 second'` })
    .where(isNotNull(restaurants.demoExpiresAt));
  expect(await currentDemo()).toBeNull();
  await cleanup.run();
  const left = await database.db.select().from(restaurants);
  expect(left.map(({ id }) => id)).toEqual([kept.id]);
  expect(
    await database.db.$count(tabs, eq(tabs.restaurantId, restaurantId)),
  ).toBe(0);
});
