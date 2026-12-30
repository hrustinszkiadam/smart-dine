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

const { memberships, reservations } = schema;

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
    'getRestaurant',
    'getMenu',
  ],
  visitor: ['getMe', 'getAvailability'],
  user: ['holdTable', 'listMyReservations'],
  ownReservation: ['confirmReservation', 'cancelReservation'],
  staff: ['listDayReservations'],
  owner: [] as string[],
};

interface Operation {
  id: string;
  method: 'get' | 'post' | 'delete';
  path: string;
}

let app: INestApplication;
let database: TestDatabase;
let operations: Operation[];
let restaurantId: string;
let tableId: string;
let reservationId: string;
let guest: Client;
let otherGuest: Client;
let staff: Client;
let owner: Client;
let otherOwner: Client;

const today = Temporal.Now.plainDateISO('Europe/Budapest');
const date = today.add({ days: 2 });
const secrets = ['Kovács Anna', 'anna@example.com', '123 4567', 'Window seat'];

const inGroup = (group: keyof typeof groups) =>
  operations.filter(({ id }) => groups[group].includes(id));

function call(client: Client, { id, method, path }: Operation) {
  const url = path
    .replace('{restaurantId}', restaurantId)
    .replace('{slug}', 'mine')
    .replace(
      '{id}',
      path.includes('/reservations/{id}') ? reservationId : restaurantId,
    );
  const request = client[method](
    `${url}${/Availability|DayReservations/.test(id) ? `?date=${date}` : ''}`,
  );
  if (id === 'holdTable') {
    return request.set('Idempotency-Key', randomUUID()).send({
      tableId,
      startsAt: date
        .toZonedDateTime({ timeZone: 'Europe/Budapest', plainTime: '12:00' })
        .toInstant()
        .toString(),
      partySize: 2,
      locale: 'en',
    });
  }
  if (id === 'confirmReservation') {
    return request.send({
      name: 'Someone Else',
      email: 'else@example.com',
      phone: '+36 30 000 0000',
    });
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
    for (const operation of inGroup('ownReservation')) {
      const { status } = await call(client, operation);
      expect.soft(status, operation.id).toBe(404);
    }
    const { body } = await client.get('/api/v1/me/reservations');
    expect(body.items).toEqual([]);
  }
  expect(await readReservation()).toEqual(before);
});

it('opens the staff endpoints only to members of that restaurant', async () => {
  for (const operation of [...inGroup('staff'), ...inGroup('owner')]) {
    for (const client of [guest, otherGuest, otherOwner]) {
      const response = await call(client, operation);
      expect.soft(response.status, operation.id).toBe(403);
    }
    expect((await call(owner, operation)).status).toBe(200);
  }
  for (const operation of inGroup('staff')) {
    const response = await call(staff, operation);
    expect(response.status).toBe(200);
    expect(response.text).toContain('Kovács Anna');
  }
  for (const operation of inGroup('owner')) {
    expect((await call(staff, operation)).status).toBe(403);
  }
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
