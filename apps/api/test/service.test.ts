import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { floorSchema, kitchenSchema } from '@smartdine/contracts';
import { schema } from '@smartdine/db';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { testEnv } from './env.js';
import { addRestaurant } from './restaurant.js';
import { addMenu, type Device, signInDevice } from './staff.js';

const {
  auditLog,
  employees,
  reservations,
  restaurants,
  tabs,
  ticketItems,
  tickets,
} = schema;

let app: INestApplication;
let database: TestDatabase;
let restaurant: Awaited<ReturnType<typeof addRestaurant>>;
let menu: Awaited<ReturnType<typeof addMenu>>;
let device: Device;

beforeAll(async () => {
  database = await createTestDatabase();
  app = await createApp(
    testEnv({ DATABASE_URL: database.url, CRON_SECRET: 'cron-secret' }),
  );
  await app.init();
});
afterAll(async () => {
  await app.close();
  await database.close();
});
beforeEach(async () => {
  restaurant = await addRestaurant(database, randomUUID());
  menu = await addMenu(database, restaurant.id);
  device = await signInDevice(app, database, restaurant.id);
  await device.addEmployee('Anna', '1234');
  await device.unlock('1234');
});

async function reserve(startsInMinutes: number, tableId = restaurant.forTwo) {
  const startsAt = new Date(Date.now() + startsInMinutes * 60_000);
  const [reservation] = await database.db
    .insert(reservations)
    .values({
      restaurantId: restaurant.id,
      tableId,
      status: 'confirmed',
      startsAt,
      endsAt: new Date(startsAt.getTime() + 120 * 60_000),
      partySize: 2,
      locale: 'en',
      guestName: 'Nagy Réka',
      note: 'High chair',
    })
    .returning();
  return reservation!.id;
}
const statusOf = async (id: string) =>
  (
    await database.db.select().from(reservations).where(eq(reservations.id, id))
  )[0]!.status;
const seat = (id: string) =>
  device.post(`${device.base}/reservations/${id}/seat`);
const noShow = (id: string) =>
  device.post(`${device.base}/reservations/${id}/no-show`);
/** Seats two guests and returns the id of their bill. */
async function openTab(tableId = restaurant.forTwo): Promise<string> {
  await device.seatWalkIn(tableId).expect(204);
  const { visits } = await device.floor();
  return visits.find((visit: { tableId: string }) => visit.tableId === tableId)
    .tab.id;
}
const move = (id: string, status: string, version: number) =>
  device.patch(`${device.base}/tickets/${id}`, { status, version });
const voidItem = (id: string) =>
  device.patch(`${device.base}/ticket-items/${id}`, { status: 'voided' });
const changeTab = (id: string, status: string) =>
  device.patch(`${device.base}/tabs/${id}`, { status });
const close = (id: string, paidWith: string | undefined, total: number) =>
  device.post(`${device.base}/tabs/${id}/close`, { paidWith, total });
const refusal = (response: { status: number; body: { code: string } }) => [
  response.status,
  response.body.code,
];

describe('seating', () => {
  it('moves a reservation to its table and ends it with the bill', async () => {
    const id = await reserve(10);
    let floor = floorSchema.parse(await device.floor());
    expect(floor.arrivals).toEqual([
      expect.objectContaining({
        reservationId: id,
        tableId: restaurant.forTwo,
        name: 'Nagy Réka',
        note: 'High chair',
      }),
    ]);

    await seat(id).expect(204);
    floor = floorSchema.parse(await device.floor());
    expect(floor.arrivals).toEqual([]);
    expect(floor.visits).toEqual([
      expect.objectContaining({
        tableId: restaurant.forTwo,
        guests: 2,
        guestName: 'Nagy Réka',
      }),
    ]);
    expect(refusal(await seat(id))).toEqual([409, 'WRONG_STATUS']);

    await close(floor.visits[0]!.tab.id, undefined, 0).expect(204);
    expect(await statusOf(id)).toBe('completed');
    expect((await device.floor()).visits).toEqual([]);
  });

  it('ends a walk-in before the next reservation', async () => {
    const next = await reserve(45);
    await openTab();
    const rows = await database.db
      .select()
      .from(reservations)
      .where(eq(reservations.tableId, restaurant.forTwo));
    const walkIn = rows.find(({ id }) => id !== next)!;
    expect(walkIn.endsAt).toEqual(rows.find(({ id }) => id === next)!.startsAt);
  });

  it('gives a table to one party, however many ask at once', async () => {
    const answers = await Promise.all(
      Array.from({ length: 8 }, () => device.seatWalkIn(restaurant.forTwo)),
    );
    expect(answers.map(({ status }) => status).toSorted()).toEqual([
      204,
      ...Array<number>(7).fill(409),
    ]);
  });

  it('refuses a walk-in at a table whose guests are late', async () => {
    await reserve(-10);
    expect(refusal(await device.seatWalkIn(restaurant.forTwo))).toEqual([
      409,
      'TABLE_TAKEN',
    ]);
  });

  it('refuses a reservation while others still sit at its table', async () => {
    await openTab();
    const id = await reserve(125);
    expect(refusal(await seat(id))).toEqual([409, 'TABLE_TAKEN']);
    expect(await statusOf(id)).toBe('confirmed');
  });

  it('records a no-show only once they are late, and frees the table', async () => {
    const early = await reserve(10, restaurant.forFour);
    expect(refusal(await noShow(early))).toEqual([409, 'WRONG_STATUS']);

    const late = await reserve(-10);
    await noShow(late).expect(204);
    expect(await statusOf(late)).toBe('no_show');
    await device.seatWalkIn(restaurant.forTwo).expect(204);
  });
});

describe('orders', () => {
  it('copies the name and price, and counts the rounds', async () => {
    const tab = await openTab();
    const first = await device.order(tab, [
      { menuItemId: menu.stew, quantity: 2, note: ' No onions ' },
      { menuItemId: menu.soup, quantity: 1, note: 'Nuts', hasAllergy: true },
    ]);
    expect([first.status, first.body.round]).toEqual([201, 1]);
    await database.db
      .update(schema.menuItems)
      .set({ price: 9999 })
      .where(eq(schema.menuItems.id, menu.stew));
    const second = await device.order(tab, [
      { menuItemId: menu.soup, quantity: 1 },
    ]);
    expect(second.body.round).toBe(2);

    const { visits } = floorSchema.parse(await device.floor());
    expect(visits[0]!.tab.total).toEqual({ amount: 9000, currency: 'HUF' });
    const kitchen = kitchenSchema.parse(await device.kitchen());
    expect(kitchen.tickets).toEqual([
      expect.objectContaining({ table: '2', round: 1, status: 'queued' }),
      expect.objectContaining({ table: '2', round: 2, status: 'queued' }),
    ]);
    expect(kitchen.tickets[0]!.items).toEqual([
      expect.objectContaining({ quantity: 2, note: 'No onions' }),
      expect.objectContaining({ note: 'Nuts', hasAllergy: true }),
    ]);
    expect(kitchen.lastOrderAt).toBe(kitchen.tickets[1]!.orderedAt);
  });

  it('sends a repeated request to the kitchen once', async () => {
    const tab = await openTab();
    const key = randomUUID();
    const items = [{ menuItemId: menu.stew, quantity: 1 }];
    const answers = await Promise.all(
      [1, 2, 3].map(() => device.order(tab, items, key)),
    );
    expect(new Set(answers.map(({ body }) => body.ticketId)).size).toBe(1);
    expect((await device.kitchen()).tickets).toHaveLength(1);
  });

  it('numbers rounds that arrive at once', async () => {
    const tab = await openTab();
    const answers = await Promise.all(
      [1, 2, 3, 4].map(() =>
        device.order(tab, [{ menuItemId: menu.stew, quantity: 1 }]),
      ),
    );
    expect(answers.map(({ body }) => body.round).toSorted()).toEqual([
      1, 2, 3, 4,
    ]);
  });

  it('refuses what is sold out or belongs to another restaurant', async () => {
    const other = await addRestaurant(database, randomUUID());
    const foreign = await addMenu(database, other.id);
    const tab = await openTab();
    for (const menuItemId of [menu.soldOut, foreign.stew, randomUUID()]) {
      const response = await device.order(tab, [
        { menuItemId: menu.stew, quantity: 1 },
        { menuItemId, quantity: 1 },
      ]);
      expect(refusal(response)).toEqual([409, 'ITEM_UNAVAILABLE']);
    }
    expect((await device.kitchen()).tickets).toEqual([]);
  });
});

describe('the kitchen', () => {
  let ticketId: string;
  let tab: string;
  beforeEach(async () => {
    tab = await openTab();
    const { body } = await device.order(tab, [
      { menuItemId: menu.stew, quantity: 1 },
      { menuItemId: menu.soup, quantity: 1 },
    ]);
    ticketId = body.ticketId;
  });

  it('moves a ticket to the end and one step back', async () => {
    let version = 1;
    for (const status of ['preparing', 'ready', 'preparing', 'ready']) {
      const { body } = await move(ticketId, status, version).expect(200);
      expect(body.version).toBe(version + 1);
      version = body.version;
      expect((await device.kitchen()).tickets[0]).toMatchObject({
        status,
        version,
      });
    }
    await move(ticketId, 'served', version).expect(200);
    expect((await device.kitchen()).tickets).toEqual([]);
    await move(ticketId, 'ready', version + 1).expect(200);
    expect((await device.kitchen()).tickets).toHaveLength(1);
  });

  it('refuses a skipped step and a press on an outdated ticket', async () => {
    expect(refusal(await move(ticketId, 'ready', 1))).toEqual([
      409,
      'WRONG_STATUS',
    ]);
    const answers = await Promise.all(
      [1, 2, 3].map(() => move(ticketId, 'preparing', 1)),
    );
    expect(answers.map(({ status }) => status).toSorted()).toEqual([
      200, 409, 409,
    ]);
    expect(refusal(await move(ticketId, 'ready', 1))).toEqual([
      409,
      'OUTDATED',
    ]);
  });

  it('keeps showing a cancelled item until the ticket is done', async () => {
    const [ticket] = (await device.kitchen()).tickets;
    await voidItem(ticket.items[0].id).expect(204);
    const [changed] = (await device.kitchen()).tickets;
    expect(changed).toMatchObject({ status: 'queued', version: 2 });
    expect(changed.items[0].status).toBe('voided');
    expect(changed.items[1].status).toBe('queued');

    await voidItem(ticket.items[1].id).expect(204);
    expect((await device.kitchen()).tickets).toEqual([]);
  });

  it('refuses to cancel what is ready', async () => {
    await move(ticketId, 'preparing', 1);
    await move(ticketId, 'ready', 2);
    const [ticket] = (await device.kitchen()).tickets;
    expect(refusal(await voidItem(ticket.items[0].id))).toEqual([
      409,
      'WRONG_STATUS',
    ]);
  });
});

describe('the bill', () => {
  let tab: string;
  beforeEach(async () => {
    tab = await openTab();
    await device.order(tab, [
      { menuItemId: menu.stew, quantity: 2 },
      { menuItemId: menu.soup, quantity: 1 },
    ]);
  });
  const readTab = async () =>
    (await database.db.select().from(tabs).where(eq(tabs.id, tab)))[0]!;

  it('stays as it is while the guests are paying', async () => {
    const [{ items }] = (await device.kitchen()).tickets;
    await changeTab(tab, 'paying').expect(204);
    expect((await device.floor()).visits[0].tab).toMatchObject({
      status: 'paying',
      payingSince: expect.any(String),
    });
    for (const response of [
      await device.order(tab, [{ menuItemId: menu.stew, quantity: 1 }]),
      await voidItem(items[0].id),
      await changeTab(tab, 'paying'),
    ]) {
      expect(refusal(response)).toEqual([409, 'WRONG_STATUS']);
    }
    await changeTab(tab, 'open').expect(204);
    await device
      .order(tab, [{ menuItemId: menu.stew, quantity: 1 }])
      .expect(201);
  });

  it('leaves out cancelled items', async () => {
    const [{ items }] = (await device.kitchen()).tickets;
    await voidItem(items[1].id);
    await close(tab, 'card', 6000).expect(204);
    expect(await readTab()).toMatchObject({
      status: 'closed',
      paidWith: 'card',
    });
  });

  it('is closed only with the total that the cashier saw', async () => {
    expect(refusal(await close(tab, 'cash', 6000))).toEqual([409, 'OUTDATED']);
    expect(refusal(await close(tab, undefined, 7500))).toEqual([
      409,
      'OUTDATED',
    ]);
    const answers = await Promise.all(
      ['cash', 'card', 'cash'].map((method) => close(tab, method, 7500)),
    );
    expect(answers.map(({ status }) => status).toSorted()).toEqual([
      204, 409, 409,
    ]);
    await device.seatWalkIn(restaurant.forTwo).expect(204);
  });

  it('cannot be paid online by the cashier', async () => {
    expect((await close(tab, 'online', 7500)).status).toBe(400);
  });
});

const orderedItem = async () => {
  const id = await openTab();
  await device
    .order(id, [
      {
        menuItemId: menu.stew,
        quantity: 1,
        note: 'Anna, nut allergy',
        hasAllergy: true,
      },
    ])
    .expect(201);
  await close(id, 'cash', 3000).expect(204);
  return id;
};
const itemsOf = (tabId: string) =>
  database.db
    .select({ note: ticketItems.note, hasAllergy: ticketItems.hasAllergy })
    .from(ticketItems)
    .innerJoin(tickets, eq(tickets.id, ticketItems.ticketId))
    .where(eq(tickets.tabId, tabId));
const changeReservation = async (
  tabId: string,
  values: Partial<Record<'userId' | 'startsAt' | 'endsAt', unknown>>,
) => {
  const [tab] = await database.db.select().from(tabs).where(eq(tabs.id, tabId));
  await database.db
    .update(reservations)
    .set(values as object)
    .where(eq(reservations.id, tab!.reservationId));
};
const forgotten = [{ note: '', hasAllergy: false }];

describe('what an order says about its guest', () => {
  it('is forgotten after 30 days', async () => {
    const [recent, old] = [await orderedItem(), await orderedItem()];
    await changeReservation(old, {
      startsAt: sql`now() - interval '32 days'`,
      endsAt: sql`now() - interval '31 days'`,
    });
    await createClient(app)
      .post('/api/v1/maintenance/cleanup')
      .set('Authorization', 'Bearer cron-secret')
      .expect(204);
    expect(await itemsOf(old)).toEqual(forgotten);
    expect(await itemsOf(recent)).toEqual([
      { note: 'Anna, nut allergy', hasAllergy: true },
    ]);
  });

  it('is forgotten with their account', async () => {
    const tabId = await orderedItem();
    const guest = createClient(app);
    await changeReservation(tabId, { userId: await guest.signIn() });
    await guest.post('/api/auth/delete-user').expect(200);
    expect(await itemsOf(tabId)).toEqual(forgotten);
  });
});

describe('the kiosk', () => {
  it('opens for the employee with the PIN until it is locked', async () => {
    await device.addEmployee('Bela', '9876').expect(201);
    const kiosk = () => device.get(`${device.base}/kiosk`);
    expect((await kiosk()).body.employee.name).toBe('Anna');
    expect((await device.unlock('9876')).body.employee.name).toBe('Bela');
    expect((await kiosk()).body.employee.name).toBe('Bela');

    await device.post(`${device.base}/kiosk/lock`).expect(204);
    expect((await kiosk()).body).toEqual({ employee: null });
    for (const response of [
      await device.get(`${device.base}/floor`),
      await device.get(`${device.base}/kitchen`),
      await device.seatWalkIn(restaurant.forTwo),
    ]) {
      expect(refusal(response)).toEqual([403, 'KIOSK_LOCKED']);
    }
  });

  it('keeps the PIN away from everyone', async () => {
    const response = await device.addEmployee('Bela', '9876');
    expect(Object.keys(response.body).toSorted()).toEqual(['id', 'name']);
    // Random ids can contain any four digits
    const rows = await database.db
      .select({ name: employees.name, pinHash: employees.pinHash })
      .from(employees);
    expect(JSON.stringify(rows)).not.toContain('9876');
  });

  it('gives a PIN to one active employee', async () => {
    expect(refusal(await device.addEmployee('Bela', '1234'))).toEqual([
      409,
      'PIN_TAKEN',
    ]);
    for (const pin of ['123', '12345', 'abcd', '１２３４']) {
      expect((await device.addEmployee('Bela', pin)).status).toBe(400);
    }
  });

  it('closes at once for an employee who was deactivated', async () => {
    await database.db
      .update(employees)
      .set({ deactivatedAt: new Date() })
      .where(eq(employees.restaurantId, restaurant.id));
    expect(refusal(await device.seatWalkIn(restaurant.forTwo))).toEqual([
      403,
      'KIOSK_LOCKED',
    ]);
    expect(refusal(await device.unlock('1234'))).toEqual([403, 'WRONG_PIN']);
  });

  it('does not know a PIN from another restaurant', async () => {
    const other = await addRestaurant(database, randomUUID());
    const otherDevice = await signInDevice(app, database, other.id);
    expect(refusal(await otherDevice.unlock('1234'))).toEqual([
      403,
      'WRONG_PIN',
    ]);
  });

  it('stops guessing, also when the guesses arrive at once', async () => {
    for (let round = 0; round < 10; round += 1) {
      await device.unlock('1234').expect(200);
    }
    const answers = await Promise.all(
      Array.from({ length: 12 }, () => device.unlock('0000')),
    );
    const refused = (status: number) =>
      answers.filter((answer) => answer.status === status).length;
    expect([refused(403), refused(429)]).toEqual([8, 4]);
    expect((await device.unlock('1234')).status).toBe(429);
  });
});

it('records who made every change', async () => {
  const late = await reserve(-10, restaurant.forSix);
  await noShow(late).expect(204);
  const arriving = await reserve(5, restaurant.forFour);
  await seat(arriving).expect(204);
  const tab = await openTab();
  const { body } = await device.order(tab, [
    { menuItemId: menu.stew, quantity: 1 },
    { menuItemId: menu.soup, quantity: 1 },
  ]);
  const [ticket] = (await device.kitchen()).tickets;
  await voidItem(ticket.items[1].id).expect(204);

  await device.addEmployee('Bela', '9876');
  await device.unlock('9876');
  await move(body.ticketId, 'preparing', 2).expect(200);
  await changeTab(tab, 'paying').expect(204);
  await close(tab, 'cash', 3000).expect(204);
  expect(refusal(await close(tab, 'cash', 3000))[0]).toBe(409);

  const rows = await database.db
    .select({
      action: auditLog.action,
      by: employees.name,
      userId: auditLog.userId,
      details: auditLog.details,
    })
    .from(auditLog)
    .leftJoin(employees, eq(employees.id, auditLog.employeeId))
    .where(eq(auditLog.restaurantId, restaurant.id))
    .orderBy(auditLog.createdAt);
  expect(rows.map(({ action, by }) => [action, by])).toEqual([
    ['employee.added', null],
    ['kiosk.unlocked', 'Anna'],
    ['reservation.no_show', 'Anna'],
    ['reservation.seated', 'Anna'],
    ['walk_in.seated', 'Anna'],
    ['order.placed', 'Anna'],
    ['item.voided', 'Anna'],
    ['employee.added', 'Anna'],
    ['kiosk.unlocked', 'Bela'],
    ['ticket.moved', 'Bela'],
    ['tab.changed', 'Bela'],
    ['tab.closed', 'Bela'],
  ]);
  expect(rows.every(({ userId }) => userId === device.userId)).toBe(true);
  expect(rows.at(-1)!.details).toEqual({
    paidWith: 'cash',
    total: 3000,
    currency: 'HUF',
  });
});

it('changes nothing when the change cannot be recorded', async () => {
  const tab = await openTab();
  await database.db.execute(
    sql`ALTER TABLE audit_log ADD CONSTRAINT broken CHECK (action <> 'order.placed') NOT VALID`,
  );
  try {
    const { status } = await device.order(tab, [
      { menuItemId: menu.stew, quantity: 1 },
    ]);
    expect(status).toBe(500);
    expect(
      await database.db
        .select()
        .from(tickets)
        .where(eq(tickets.restaurantId, restaurant.id)),
    ).toEqual([]);
  } finally {
    await database.db.execute(
      sql`ALTER TABLE audit_log DROP CONSTRAINT broken`,
    );
  }
});

it('shows a hidden restaurant to its own staff', async () => {
  await database.db
    .update(restaurants)
    .set({ isPublished: false })
    .where(eq(restaurants.id, restaurant.id));
  expect((await device.floor()).restaurant.id).toBe(restaurant.id);
  await device.seatWalkIn(restaurant.forTwo).expect(204);
});
