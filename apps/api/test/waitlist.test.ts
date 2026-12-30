import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { schema } from '@smartdine/db';
import { startStandIns, type StandIns } from '@smartdine/stand-ins';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { moveBookings } from '../src/auth/move-bookings.js';
import { WaitlistService } from '../src/waitlist/waitlist.service.js';
import { type Client, createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { testEnv } from './env.js';
import { addRestaurant } from './restaurant.js';

const { reservations, restaurants, waitlistEntries } = schema;

const date = Temporal.Now.plainDateISO('Europe/Budapest').add({ days: 2 });
const at = (time: string) =>
  date
    .toZonedDateTime({ timeZone: 'Europe/Budapest', plainTime: time })
    .toInstant()
    .toString();

let app: INestApplication;
let database: TestDatabase;
let standIns: StandIns;
let restaurant: Awaited<ReturnType<typeof addRestaurant>>;
let booked: { client: Client; id: string };

beforeAll(async () => {
  standIns = await startStandIns({ webhookSecret: 'unused' });
  database = await createTestDatabase();
  app = await createApp(
    testEnv({
      DATABASE_URL: database.url,
      RESEND_API_KEY: 're_only_for_tests',
      RESEND_API_URL: standIns.url,
    }),
  );
  await app.init();
});
afterAll(async () => {
  await app.close();
  await database.close();
  await standIns.close();
});

async function newGuest() {
  const client = createClient(app);
  await client.signIn();
  return client;
}
const detailsOf = (email: string) => ({
  name: 'Kovács Anna',
  email,
  phone: '+36 30 123 4567',
});
async function book(tableId: string) {
  const client = await newGuest();
  const { body } = await client
    .post(`/api/v1/restaurants/${restaurant.id}/reservations`, {
      tableId,
      startsAt: at('18:00'),
      partySize: 2,
      locale: 'en',
    })
    .set('Idempotency-Key', randomUUID())
    .expect(201);
  await client
    .post(`/api/v1/reservations/${body.id}/confirm`, detailsOf('b@example.com'))
    .expect(200);
  return { client, id: body.id as string };
}
const join = (client: Client, email: string, partySize = 5) =>
  client.post(`/api/v1/restaurants/${restaurant.id}/waitlist`, {
    date: date.toString(),
    from: at('17:30'),
    until: at('18:30'),
    partySize,
    locale: 'en',
    details: detailsOf(email),
  });
async function waitFor(email = `${randomUUID()}@example.com`) {
  const client = await newGuest();
  await join(client, email).expect(201);
  return {
    client,
    email,
    entries: async () => (await client.get('/api/v1/me/waitlist')).body.items,
  };
}
const offerTo = (email: string) =>
  vi.waitFor(() => {
    const found = standIns.emails.find(({ to }) => to.includes(email));
    expect(found).toBeDefined();
    return /reservation\/(\S+)/.exec(found!.text)![1]!;
  });
const cancelBooked = () =>
  booked.client.post(`/api/v1/reservations/${booked.id}/cancel`).expect(200);

beforeEach(async () => {
  restaurant = await addRestaurant(database, randomUUID());
  // Only this table is large enough for five
  booked = await book(restaurant.forSix);
});

it('offers a table that becomes free, and the link accepts it', async () => {
  const waiting = await waitFor();
  expect(await waiting.entries()).toMatchObject([
    { status: 'waiting', partySize: 5, offerToken: null },
  ]);
  await cancelBooked();

  const token = await offerTo(waiting.email);
  expect(await waiting.entries()).toMatchObject([
    { status: 'offered', offerToken: token },
  ]);
  const { body } = await createClient(app)
    .post('/api/v1/linked-reservation/accept')
    .set('X-Reservation-Token', token)
    .expect(200);
  expect(body).toMatchObject({ status: 'confirmed', partySize: 5 });
  expect(await waiting.entries()).toEqual([]);
});

it('offers a free table right away', async () => {
  await cancelBooked();
  const waiting = await waitFor();
  await offerTo(waiting.email);
});

it('makes no offer for a hidden restaurant, but still for the others', async () => {
  const hidden = await waitFor();
  await database.db
    .update(restaurants)
    .set({ isPublished: false })
    .where(eq(restaurants.id, restaurant.id));
  await database.db
    .update(reservations)
    .set({ status: 'cancelled' })
    .where(eq(reservations.id, booked.id));

  restaurant = await addRestaurant(database, randomUUID());
  booked = await book(restaurant.forSix);
  const open = await waitFor();
  await database.db
    .update(reservations)
    .set({ status: 'cancelled' })
    .where(eq(reservations.id, booked.id));
  await app.get(WaitlistService).checkAll();
  await offerTo(open.email);
  expect(await hidden.entries()).toMatchObject([{ status: 'waiting' }]);
});

it('offers one table to one guest at a time', async () => {
  const first = await waitFor();
  const second = await waitFor();
  await cancelBooked();
  await offerTo(first.email);
  expect(await second.entries()).toMatchObject([{ status: 'waiting' }]);

  await database.db
    .update(reservations)
    .set({ holdExpiresAt: sql`now() - interval '1 minute'` })
    .where(
      sql`${reservations.restaurantId} = ${restaurant.id} AND ${reservations.status} = 'held'`,
    );
  await app.get(WaitlistService).checkAll();
  await offerTo(second.email);
  expect(await first.entries()).toEqual([]);
});

it('passes a declined offer on', async () => {
  const first = await waitFor();
  const second = await waitFor();
  await cancelBooked();
  await createClient(app)
    .post('/api/v1/linked-reservation/cancel')
    .set('X-Reservation-Token', await offerTo(first.email))
    .expect(200);
  await offerTo(second.email);
});

it('lets a guest wait once a day, and stop', async () => {
  const waiting = await waitFor();
  const again = await join(waiting.client, waiting.email);
  expect([again.status, again.body.code]).toEqual([409, 'ALREADY_WAITING']);

  const [{ id }] = await waiting.entries();
  const stranger = await newGuest();
  await stranger.post(`/api/v1/waitlist/${id}/cancel`).expect(404);
  await waiting.client.post(`/api/v1/waitlist/${id}/cancel`).expect(204);
  await waiting.client.post(`/api/v1/waitlist/${id}/cancel`).expect(204);
  expect(await waiting.entries()).toEqual([]);
  await join(waiting.client, waiting.email).expect(201);
});

it('answers a late guest while the next one is looked for', async () => {
  const first = await waitFor();
  const second = await waitFor();
  await cancelBooked();
  const token = await offerTo(first.email);
  await database.db
    .update(reservations)
    .set({ holdExpiresAt: sql`now() - interval '1 minute'` })
    .where(
      sql`${reservations.restaurantId} = ${restaurant.id} AND ${reservations.status} = 'held'`,
    );
  const [accepted] = await Promise.all([
    createClient(app)
      .post('/api/v1/linked-reservation/accept')
      .set('X-Reservation-Token', token),
    app.get(WaitlistService).checkAll(),
  ]);
  const isSecondWaiting = (await second.entries())[0].status === 'waiting';
  expect(accepted.status).toBe(isSecondWaiting ? 200 : 409);
});

it('keeps one entry a day when a visitor signs in to an account', async () => {
  const ownerOf = async (email: string) => {
    const [entry] = await database.db
      .select({ userId: waitlistEntries.userId })
      .from(waitlistEntries)
      .where(eq(waitlistEntries.guestEmail, email));
    return entry!.userId;
  };
  const visitor = await waitFor();
  const account = await waitFor();
  await cancelBooked();
  const token = await offerTo(visitor.email);
  await moveBookings(
    database.db,
    await ownerOf(visitor.email),
    await ownerOf(account.email),
  );
  expect(await account.entries()).toMatchObject([
    { status: 'offered', offerToken: token },
  ]);
});

it('refuses a party that no table can seat', async () => {
  const { status, body } = await join(await newGuest(), 'a@example.com', 7);
  expect([status, body.code]).toEqual([409, 'NOT_BOOKABLE']);
});

it('forgets the entries of a deleted account', async () => {
  const waiting = await waitFor();
  await waiting.client.post('/api/auth/delete-user').expect(200);
  const left = await database.db
    .select()
    .from(waitlistEntries)
    .where(eq(waitlistEntries.guestEmail, waiting.email));
  expect(left).toEqual([]);
});
