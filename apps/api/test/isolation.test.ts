import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { schema } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDocument } from '../src/configure-app.js';
import { type Client, createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { testEnv } from './env.js';
import { addRestaurant } from './restaurant.js';
import { addMenu, signInDevice } from './staff.js';

const {
  memberships,
  reservations,
  tabs,
  ticketItems,
  tickets,
  waitlistEntries,
} = schema;

/**
 * Every endpoint belongs in one of these groups. A new one fails the first test until it is
 * listed, and the tests of its group then cover it.
 */
const groups = {
  public: [
    'getHealth',
    'getReadiness',
    'listRestaurants',
    'getRestaurantFacets',
  ],
  visitor: ['getRestaurant', 'getMenu', 'getMe', 'getAvailability'],
  user: ['holdTable', 'listMyReservations', 'listMyWaitlist', 'joinWaitlist'],
  own: [
    'confirmReservation',
    'payDeposit',
    'cancelReservation',
    'leaveWaitlist',
  ],
  link: [
    'getLinkedReservation',
    'acceptOffer',
    'payLinkedDeposit',
    'cancelLinkedReservation',
  ],
  staff: ['getKiosk', 'unlockKiosk', 'lockKiosk'],
  kiosk: [
    'listDayReservations',
    'getFloor',
    'getKitchen',
    'seatReservation',
    'markNoShow',
    'seatWalkIn',
    'placeOrder',
    'moveTicket',
    'voidItem',
    'changeTab',
    'closeTab',
    'cancelCheckout',
    'createTableSession',
  ],
  owner: ['addEmployee'],
  table: [
    'getTableSession',
    'getTableMenu',
    'orderFromTable',
    'payBill',
    'stopPayingBill',
  ],
};

interface Operation {
  id: string;
  method: 'get' | 'post' | 'patch' | 'delete';
  path: string;
}

let app: INestApplication;
let database: TestDatabase;
let operations: Operation[];
let restaurantId: string;
let tableId: string;
let reservationId: string;
let entryId: string;
let menuItemId: string;
let tabId: string;
let ticketId: string;
let itemId: string;
let nextPin = 2000;
let guest: Client;
let otherGuest: Client;
let staff: Client;
let owner: Client;
let otherOwner: Client;

const today = Temporal.Now.plainDateISO('Europe/Budapest');
const date = today.add({ days: 2 });
const secrets = ['Kovács Anna', 'anna@example.com', '123 4567', 'Window seat'];

const someone = {
  name: 'Someone Else',
  email: 'else@example.com',
  phone: '+36 30 000 0000',
};
const at = (time: string) =>
  date
    .toZonedDateTime({ timeZone: 'Europe/Budapest', plainTime: time })
    .toInstant()
    .toString();
const wanted = {
  date: date.toString(),
  from: at('12:00'),
  until: at('13:00'),
  partySize: 2,
  locale: 'en' as const,
};

const inGroup = (group: keyof typeof groups) =>
  operations.filter(({ id }) => groups[group].includes(id));

const bodies = (): Record<string, object> => ({
  unlockKiosk: { pin: '1234' },
  addEmployee: { name: 'Someone', pin: String(nextPin++) },
  seatWalkIn: { tableId, partySize: 2 },
  placeOrder: { tabId, items: [{ menuItemId, quantity: 1 }] },
  moveTicket: { status: 'preparing', version: 1 },
  voidItem: { status: 'voided' },
  changeTab: { status: 'paying' },
  closeTab: { paidWith: 'cash', total: 3000 },
  createTableSession: { tabId },
  orderFromTable: { items: [{ menuItemId, quantity: 1 }] },
  payBill: { locale: 'en' },
  joinWaitlist: { ...wanted, details: someone },
});

function call(client: Client, { id, method, path }: Operation) {
  const url = path
    .replace('{restaurantId}', restaurantId)
    .replace('{slug}', 'mine')
    .replace('{reservationId}', reservationId)
    .replace('{ticketId}', ticketId)
    .replace('{itemId}', itemId)
    .replace('{tabId}', tabId)
    .replace(
      '{id}',
      path.includes('/reservations/{id}')
        ? reservationId
        : path.includes('/waitlist/{id}')
          ? entryId
          : restaurantId,
    );
  const request = client[method](
    `${url}${/Availability|DayReservations/.test(id) ? `?date=${date}` : ''}`,
  );
  if (id === 'holdTable') {
    return request.set('Idempotency-Key', randomUUID()).send({
      tableId,
      startsAt: at('12:00'),
      partySize: 2,
      locale: 'en',
    });
  }
  if (id in bodies()) {
    return request.set('Idempotency-Key', randomUUID()).send(bodies()[id]);
  }
  if (id === 'confirmReservation' || id === 'payDeposit') {
    return request.send(someone);
  }
  return request;
}
const readReservation = async () => {
  const [row] = await database.db
    .select()
    .from(reservations)
    .where(eq(reservations.id, reservationId));
  return row;
};

beforeAll(async () => {
  database = await createTestDatabase();
  const mine = await addRestaurant(database, 'mine');
  const other = await addRestaurant(database, 'other');
  restaurantId = mine.id;
  tableId = mine.forFour;
  app = await createApp(testEnv({ DATABASE_URL: database.url }));
  await app.init();
  operations = Object.entries(createDocument(app).paths).flatMap(
    ([path, methods]) =>
      Object.entries(methods).map(([method, operation]) => ({
        id: operation.operationId,
        method: method as Operation['method'],
        path,
      })),
  );

  [guest, otherGuest, staff, owner, otherOwner] = [1, 2, 3, 4, 5].map(() =>
    createClient(app),
  ) as [Client, Client, Client, Client, Client];
  const guestId = await guest.signIn();
  await otherGuest.signIn();
  await database.db.insert(memberships).values([
    { userId: await staff.signIn(), restaurantId, role: 'staff' },
    { userId: await owner.signIn(), restaurantId, role: 'owner' },
    {
      userId: await otherOwner.signIn(),
      restaurantId: other.id,
      role: 'owner',
    },
  ]);
  const start = date.toZonedDateTime({
    timeZone: 'Europe/Budapest',
    plainTime: '18:00',
  });
  const [reservation] = await database.db
    .insert(reservations)
    .values({
      restaurantId,
      tableId: mine.forTwo,
      userId: guestId,
      status: 'confirmed',
      startsAt: new Date(start.epochMilliseconds),
      endsAt: new Date(start.add({ hours: 2 }).epochMilliseconds),
      partySize: 2,
      locale: 'en',
      confirmedAt: new Date(),
      guestName: 'Kovács Anna',
      guestEmail: 'anna@example.com',
      guestPhone: '+36 30 123 4567',
      note: 'Window seat',
    })
    .returning();
  reservationId = reservation!.id;
  const [entry] = await database.db
    .insert(waitlistEntries)
    .values({
      restaurantId,
      userId: guestId,
      date: date.toString(),
      startsFrom: new Date(at('18:00')),
      startsUntil: new Date(at('19:00')),
      partySize: 2,
      locale: 'en',
      guestName: 'Kovács Anna',
      guestEmail: 'anna@example.com',
      guestPhone: '+36 30 123 4567',
      note: 'Window seat',
    })
    .returning();
  entryId = entry!.id;

  menuItemId = (await addMenu(database, restaurantId)).stew;
  const kiosk = await signInDevice(app, database, restaurantId);
  await kiosk.addEmployee('Anna', '1234');
  await kiosk.unlock('1234');
  await kiosk.seatWalkIn(mine.forSix);
  tabId = (await kiosk.floor()).visits[0].tab.id;
  await kiosk.order(tabId, [{ menuItemId, quantity: 1 }]);
  const [ticket] = (await kiosk.kitchen()).tickets;
  ticketId = ticket.id;
  itemId = ticket.items[0].id;
});
afterAll(async () => {
  await app.close();
  await database.close();
});

it('knows who may call every endpoint', () => {
  expect(operations.map(({ id }) => id).toSorted()).toEqual(
    Object.values(groups).flat().toSorted(),
  );
});

describe('without a session', () => {
  it('opens only the public endpoints and those for visitors', async () => {
    for (const operation of operations) {
      const { status } = await call(createClient(app), operation);
      const isOpen = [...inGroup('public'), ...inGroup('visitor')].includes(
        operation,
      );
      expect.soft(status, operation.id).toBe(isOpen ? 200 : 401);
    }
  });

  it('refuses a made-up or changed session', async () => {
    const [operation] = inGroup('user');
    for (const cookie of [
      'smartdine.session_token=made-up',
      `smartdine.session_token=${randomUUID()}.${randomUUID()}`,
    ]) {
      const response = await call(createClient(app), operation!).set(
        'Cookie',
        cookie,
      );
      expect(response.status).toBe(401);
    }
  });
});

it("hides one guest's reservation from other guests and from staff", async () => {
  const before = await readReservation();
  for (const client of [otherGuest, staff, owner, otherOwner]) {
    for (const operation of inGroup('own')) {
      const { status } = await call(client, operation);
      expect.soft(status, operation.id).toBe(404);
    }
    const { body } = await client.get('/api/v1/me/reservations');
    expect(body.items).toEqual([]);
    expect((await client.get('/api/v1/me/waitlist')).body.items).toEqual([]);
  }
  expect(await readReservation()).toEqual(before);
});

it('opens a linked reservation only with its signed token', async () => {
  const before = await readReservation();
  for (const client of [createClient(app), guest, owner]) {
    for (const operation of inGroup('link')) {
      for (const token of ['', reservationId, `${reservationId}.made-up`]) {
        const { status } = await call(client, operation).set(
          'X-Reservation-Token',
          token,
        );
        expect.soft(status, operation.id).toBe(401);
      }
    }
  }
  expect(await readReservation()).toEqual(before);
});

const readService = () =>
  Promise.all(
    [tabs, tickets, ticketItems].map((table) =>
      database.db.select().from(table),
    ),
  );

it('opens the endpoints of a restaurant only to its members', async () => {
  const before = await readService();
  const operationsOfMembers = [
    ...inGroup('staff'),
    ...inGroup('kiosk'),
    ...inGroup('owner'),
  ];
  for (const operation of operationsOfMembers) {
    for (const client of [guest, otherGuest, otherOwner]) {
      const { status, body } = await call(client, operation);
      expect
        .soft([status, body.code], operation.id)
        .toEqual([403, 'FORBIDDEN']);
    }
  }
  for (const operation of inGroup('owner')) {
    expect((await call(staff, operation)).status).toBe(403);
    expect((await call(owner, operation)).status).toBe(201);
  }
  expect(await readService()).toEqual(before);
});

it('opens the kiosk endpoints only with a PIN', async () => {
  const before = await readService();
  for (const operation of inGroup('kiosk')) {
    for (const client of [staff, owner]) {
      const { status, body } = await call(client, operation);
      expect
        .soft([status, body.code], operation.id)
        .toEqual([403, 'KIOSK_LOCKED']);
    }
  }
  expect(await readService()).toEqual(before);
});

it('shows staff the reservations of their day', async () => {
  const operation = operations.find(({ id }) => id === 'listDayReservations');
  const kiosk = `/api/v1/restaurants/${restaurantId}`;
  await owner.post(`${kiosk}/employees`, { name: 'Béla', pin: '9876' });
  for (const client of [staff, owner]) {
    await client.post(`${kiosk}/kiosk/unlock`, { pin: '9876' });
    const { status, text } = await call(client, operation!);
    expect(status).toBe(200);
    expect(text).toContain('Kovács Anna');
  }
});

it("does not find another restaurant's rows through one's own kiosk", async () => {
  const before = await readService();
  const other = await addRestaurant(database, 'third');
  const kiosk = await signInDevice(app, database, other.id);
  await kiosk.addEmployee('Bela', '1234');
  await kiosk.unlock('1234');
  for (const operation of inGroup('kiosk')) {
    const isRead = operation.method === 'get';
    const { status, text } = await call(kiosk, {
      ...operation,
      path: operation.path.replace('{restaurantId}', other.id),
    });
    expect.soft(status, operation.id).toBe(isRead ? 200 : 404);
    for (const secret of [...secrets, tabId, ticketId]) {
      expect.soft(text, operation.id).not.toContain(secret);
    }
  }
  expect(await readService()).toEqual(before);
});

it("never shows a guest's details outside the restaurant", async () => {
  for (const client of [createClient(app), otherGuest, otherOwner]) {
    for (const operation of operations) {
      const { text } = await call(client, operation);
      for (const secret of secrets) {
        expect.soft(text, operation.id).not.toContain(secret);
      }
    }
  }
});

it('refuses every change that another site sends', async () => {
  const before = await readReservation();
  for (const operation of operations.filter(({ method }) => method !== 'get')) {
    for (const origin of ['https://evil.example', 'null']) {
      const response = await call(guest, operation).set('Origin', origin);
      expect.soft(response.status, operation.id).toBe(403);
    }
    const response = await call(guest, operation).unset('Origin');
    expect.soft(response.status, operation.id).toBe(403);
  }
  expect(await readReservation()).toEqual(before);
});

it('opens a table only with the token of its QR code', async () => {
  const before = await readService();
  for (const client of [createClient(app), guest, staff, owner, otherOwner]) {
    for (const operation of inGroup('table')) {
      for (const token of ['', 'made-up', tabId]) {
        const { status, body } = await call(client, operation).set(
          'X-Table-Token',
          token,
        );
        expect
          .soft([status, body.code], operation.id)
          .toEqual([401, 'TABLE_CLOSED']);
      }
    }
  }
  expect(await readService()).toEqual(before);
});
