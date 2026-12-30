import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { schema } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Client, createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { testEnv } from './env.js';
import { addRestaurant } from './restaurant.js';
import { addMenu, type Device, signInDevice } from './staff.js';

const { restaurants, tableSessions, tickets } = schema;

let app: INestApplication;
let database: TestDatabase;
let restaurant: Awaited<ReturnType<typeof addRestaurant>>;
let menu: Awaited<ReturnType<typeof addMenu>>;
let device: Device;
let tabId: string;
let token: string;
let phone: Client;

beforeAll(async () => {
  database = await createTestDatabase();
  app = await createApp(testEnv({ DATABASE_URL: database.url }));
  await app.init();
});
afterAll(async () => {
  await app.close();
  await database.close();
});

async function openTab(tableId: string) {
  await device.seatWalkIn(tableId).expect(204);
  const { visits } = await device.floor();
  return visits.find((visit: { tableId: string }) => visit.tableId === tableId)
    .tab.id as string;
}

async function codeFor(id: string) {
  const { body } = await device
    .post(`${device.base}/table-sessions`, { tabId: id })
    .expect(201);
  return body.token as string;
}

const read = (path = '', code = token) =>
  phone.get(`/api/v1/table-session${path}`).set('X-Table-Token', code);
const order = (items: object[], key: string = randomUUID()) =>
  phone
    .post('/api/v1/table-session/tickets', { items })
    .set('X-Table-Token', token)
    .set('Idempotency-Key', key);
const savedTickets = () =>
  database.db.select().from(tickets).where(eq(tickets.tabId, tabId));

beforeEach(async () => {
  restaurant = await addRestaurant(database, randomUUID());
  menu = await addMenu(database, restaurant.id);
  device = await signInDevice(app, database, restaurant.id);
  await device.addEmployee('Anna', '1234');
  await device.unlock('1234');
  tabId = await openTab(restaurant.forTwo);
  token = await codeFor(tabId);
  phone = createClient(app);
});

it('saves only the hash of the token', async () => {
  const rows = await database.db
    .select()
    .from(tableSessions)
    .where(eq(tableSessions.tabId, tabId));
  expect(rows).toHaveLength(1);
  expect(JSON.stringify(rows)).not.toContain(token);
});

it('shows the phone its own table and nothing of the others', async () => {
  const other = await openTab(restaurant.forFour);
  await device.order(other, [{ menuItemId: menu.soup, quantity: 3 }]);
  const { body } = await read().expect(200);
  expect(body).toMatchObject({
    restaurant: { id: restaurant.id },
    table: '2',
    tab: { id: tabId, status: 'open', items: [], total: { amount: 0 } },
  });
});

it("sends an order to the kitchen at the menu's price", async () => {
  await order([
    { menuItemId: menu.stew, quantity: 2, note: 'No onion', price: 1 },
  ]).expect(201);

  const { tab } = (await read()).body;
  expect(tab.total).toEqual({ amount: 6000, currency: 'HUF' });
  const kitchen = await device.kitchen();
  expect(kitchen.tickets).toMatchObject([
    { table: '2', round: 1, items: [{ quantity: 2, note: 'No onion' }] },
  ]);

  const [{ id, version }] = kitchen.tickets;
  await device
    .patch(`${device.base}/tickets/${id}`, { status: 'preparing', version })
    .expect(200);
  expect((await read()).body.tab.items).toMatchObject([
    { status: 'preparing' },
  ]);
  expect(await savedTickets()).toMatchObject([{ source: 'guest' }]);
});

it('orders once when the request is repeated', async () => {
  const key = randomUUID();
  const items = [{ menuItemId: menu.stew, quantity: 1 }];
  const answers = await Promise.all([
    order(items, key),
    order(items, key),
    order(items, key),
  ]);
  expect(answers.map(({ status }) => status)).toEqual([201, 201, 201]);
  expect(new Set(answers.map(({ body }) => body.ticketId)).size).toBe(1);
  expect(await savedTickets()).toHaveLength(1);
});

it('refuses dishes that are sold out or from elsewhere', async () => {
  const elsewhere = await addRestaurant(database, randomUUID());
  const foreign = await addMenu(database, elsewhere.id);
  for (const menuItemId of [menu.soldOut, foreign.stew]) {
    const { status, body } = await order([{ menuItemId, quantity: 1 }]);
    expect([status, body.code]).toEqual([409, 'ITEM_UNAVAILABLE']);
  }
  expect(await savedTickets()).toEqual([]);
});

it('works at a restaurant that is not published', async () => {
  await database.db
    .update(restaurants)
    .set({ isPublished: false })
    .where(eq(restaurants.id, restaurant.id));
  await read().expect(200);
  const { body } = await read('/menu').expect(200);
  expect(body.categories[0].items).toHaveLength(3);
  await order([{ menuItemId: menu.stew, quantity: 1 }]).expect(201);
});

describe('once the guests want to pay', () => {
  it('takes no more orders but still shows the bill', async () => {
    await order([{ menuItemId: menu.stew, quantity: 1 }]);
    await device
      .patch(`${device.base}/tabs/${tabId}`, { status: 'paying' })
      .expect(204);
    const { status, body } = await order([
      { menuItemId: menu.stew, quantity: 1 },
    ]);
    expect([status, body.code]).toEqual([409, 'WRONG_STATUS']);
    expect((await read()).body.tab.status).toBe('paying');
  });

  it('stops working for good when the bill is closed', async () => {
    await device.post(`${device.base}/tabs/${tabId}/close`, { total: 0 });
    for (const answer of [
      await read(),
      await read('/menu'),
      await order([{ menuItemId: menu.stew, quantity: 1 }]),
    ]) {
      expect([answer.status, answer.body.code]).toEqual([401, 'TABLE_CLOSED']);
    }

    const next = await openTab(restaurant.forTwo);
    await read().expect(401);
    const { body } = await read('', await codeFor(next)).expect(200);
    expect(body.tab.id).toBe(next);
  });
});

it('makes no code for a closed bill', async () => {
  await device.post(`${device.base}/tabs/${tabId}/close`, { total: 0 });
  const { status, body } = await device.post(`${device.base}/table-sessions`, {
    tabId,
  });
  expect([status, body.code]).toEqual([409, 'WRONG_STATUS']);
});
