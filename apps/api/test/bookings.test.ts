import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import {
  type NewReservation,
  reservationListSchema,
  reservationSchema,
} from '@smartdine/contracts';
import { schema } from '@smartdine/db';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { type Client, createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { testEnv } from './env.js';
import { addRestaurant } from './restaurant.js';

const { idempotencyKeys, reservations, sessions, users } = schema;

let app: INestApplication;
let database: TestDatabase;
let restaurant: Awaited<ReturnType<typeof addRestaurant>>;
let hidden: Awaited<ReturnType<typeof addRestaurant>>;
let anna: Client;
let bela: Client;

const date = Temporal.Now.plainDateISO('Europe/Budapest').add({ days: 3 });
const at = (time: string, day = date) =>
  day
    .toZonedDateTime({ timeZone: 'Europe/Budapest', plainTime: time })
    .toInstant()
    .toString();
const guest = {
  name: 'Kovács Anna',
  email: 'anna@example.com',
  phone: '+36 30 123 4567',
};

const hold = (
  client: Client,
  changes: Partial<NewReservation> = {},
  key: string = randomUUID(),
) =>
  client
    .post(`/api/v1/restaurants/${restaurant.id}/reservations`, {
      tableId: restaurant.forTwo,
      startsAt: at('18:00'),
      partySize: 2,
      locale: 'en',
      ...changes,
    })
    .set('Idempotency-Key', key);
const confirm = (client: Client, id: string, details: object = guest) =>
  client.post(`/api/v1/reservations/${id}/confirm`, details);
const cancel = (client: Client, id: string) =>
  client.post(`/api/v1/reservations/${id}/cancel`);
const book = async (client: Client, changes?: Partial<NewReservation>) =>
  (await confirm(client, (await hold(client, changes)).body.id)).body;
const freeAt = async (client: Client, time: string) => {
  const { body } = await client.get(
    `/api/v1/restaurants/${restaurant.id}/availability?date=${date}`,
  );
  return body.slots.find((slot: { time: string }) => slot.time === time)
    .freeTableIds;
};
const runOutHolds = () =>
  database.db
    .update(reservations)
    .set({ holdExpiresAt: sql`now() - interval '1 second'` })
    .where(eq(reservations.status, 'held'));

async function newGuest() {
  const client = createClient(app);
  await client.signIn();
  return client;
}

const listOwn = async (query = '') =>
  reservationListSchema.parse(
    (await anna.get(`/api/v1/me/reservations${query}`)).body,
  );
const listedIds = async (query: string) =>
  (await listOwn(query)).items.map((item) => item.id);
const cleanUp = (secret: string) =>
  createClient(app)
    .post('/api/v1/maintenance/cleanup')
    .set('Authorization', `Bearer ${secret}`);

beforeAll(async () => {
  database = await createTestDatabase();
  restaurant = await addRestaurant(database, 'open');
  hidden = await addRestaurant(database, 'hidden', { isPublished: false });
  app = await createApp(
    testEnv({ DATABASE_URL: database.url, CRON_SECRET: 'cron-secret' }),
  );
  // Listening once lets a hundred requests share one server
  await app.listen(0);
});
beforeEach(async () => {
  await database.db.delete(reservations);
  anna = await newGuest();
  bela = await newGuest();
});
afterAll(async () => {
  await app.close();
  await database.close();
});

describe('availability', () => {
  it('lists the times that leave two hours before closing', async () => {
    const { status, body } = await createClient(app).get(
      `/api/v1/restaurants/${restaurant.id}/availability?date=${date}`,
    );
    expect(status).toBe(200);
    expect(body.slots).toHaveLength(17);
    expect(body.slots[0]).toEqual({
      startsAt: at('12:00'),
      time: '12:00',
      freeTableIds: expect.arrayContaining([
        restaurant.forTwo,
        restaurant.forFour,
        restaurant.forSix,
      ]),
    });
    expect(body.slots.at(-1).time).toBe('20:00');
  });

  it("hides others' tables but not the own hold", async () => {
    await hold(anna);
    expect(await freeAt(anna, '18:00')).toContain(restaurant.forTwo);
    expect(await freeAt(bela, '18:00')).not.toContain(restaurant.forTwo);
    expect(await freeAt(bela, '16:30')).not.toContain(restaurant.forTwo);
    expect(await freeAt(bela, '16:00')).toContain(restaurant.forTwo);
    expect(await freeAt(bela, '20:00')).toContain(restaurant.forTwo);
  });

  it('is empty in the past and beyond two weeks', async () => {
    for (const day of [date.subtract({ days: 5 }), date.add({ days: 11 })]) {
      const { body } = await anna.get(
        `/api/v1/restaurants/${restaurant.id}/availability?date=${day}`,
      );
      expect(body).toEqual({ date: day.toString(), slots: [] });
    }
  });

  it('is not there for a hidden restaurant', async () => {
    const { status } = await anna.get(
      `/api/v1/restaurants/${hidden.id}/availability?date=${date}`,
    );
    expect(status).toBe(404);
  });
});

describe('booking a table', () => {
  it('holds it for ten minutes, then confirms it', async () => {
    const held = await hold(anna);
    expect(held.status).toBe(201);
    const reservation = reservationSchema.parse(held.body);
    expect(reservation.status).toBe('held');
    const minutes =
      (Date.parse(reservation.holdExpiresAt!) - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(9.5);
    expect(minutes).toBeLessThan(10.5);
    expect(
      Date.parse(reservation.endsAt) - Date.parse(reservation.startsAt),
    ).toBe(2 * 60 * 60 * 1000);

    const confirmed = await confirm(anna, reservation.id);
    expect(confirmed.status).toBe(200);
    expect(confirmed.body).toMatchObject({
      id: reservation.id,
      status: 'confirmed',
      holdExpiresAt: null,
      table: { label: '2' },
      restaurant: { slug: 'open' },
    });
    expect((await confirm(anna, reservation.id)).body).toEqual(confirmed.body);
  });

  it('lets exactly one of a hundred guests have it', async () => {
    const guests = await Promise.all(Array.from({ length: 100 }, newGuest));

    const answers = await Promise.all(guests.map((client) => hold(client)));

    const statuses = Map.groupBy(answers, (answer) => answer.status);
    expect(statuses.get(201)).toHaveLength(1);
    expect(statuses.get(409)).toHaveLength(99);
    for (const { body } of statuses.get(409)!) {
      expect(body.code).toBe('TABLE_TAKEN');
    }
    const active = await database.db
      .select()
      .from(reservations)
      .where(inArray(reservations.status, ['held', 'confirmed']));
    expect(active).toHaveLength(1);
  });

  it('survives guests who keep swapping tables', async () => {
    const guests = await Promise.all(Array.from({ length: 12 }, newGuest));
    const choices = [restaurant.forTwo, restaurant.forFour, restaurant.forSix];
    for (let round = 0; round < 5; round++) {
      const answers = await Promise.all(
        guests.map((client, index) =>
          hold(client, {
            tableId: choices[(index + round) % 3]!,
            startsAt: at(index % 2 ? '18:00' : '18:30'),
          }),
        ),
      );
      for (const { status } of answers) expect([201, 409]).toContain(status);
    }
  });

  it('gives up the previous hold for the new one', async () => {
    const first = await hold(anna);
    await hold(anna, { tableId: restaurant.forFour });
    expect(await freeAt(bela, '18:00')).toContain(restaurant.forTwo);
    expect((await confirm(anna, first.body.id)).body.code).toBe('WRONG_STATUS');
  });

  it('keeps the previous hold when the new table is taken', async () => {
    await book(bela, { tableId: restaurant.forFour });
    const first = await hold(anna);
    const second = await hold(anna, { tableId: restaurant.forFour });
    expect(second.body.code).toBe('TABLE_TAKEN');
    expect((await confirm(anna, first.body.id)).status).toBe(200);
  });

  it.each<[string, () => Partial<NewReservation>]>([
    ['a party that does not fit', () => ({ partySize: 3 })],
    ['a time between slots', () => ({ startsAt: at('18:10') })],
    ['a stay past closing', () => ({ startsAt: at('20:30') })],
    ['the past', () => ({ startsAt: at('18:00', date.subtract({ days: 7 })) })],
    ['a far day', () => ({ startsAt: at('18:00', date.add({ days: 30 })) })],
    ["another restaurant's table", () => ({ tableId: hidden.forTwo })],
  ])('refuses %s', async (_name, changes) => {
    const response = await hold(anna, changes());
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('NOT_BOOKABLE');
  });

  it('refuses a hidden restaurant', async () => {
    const response = await anna
      .post(`/api/v1/restaurants/${hidden.id}/reservations`, {
        tableId: hidden.forTwo,
        startsAt: at('18:00'),
        partySize: 2,
        locale: 'en',
      })
      .set('Idempotency-Key', randomUUID());
    expect(response.status).toBe(404);
  });

  it('slows down someone who keeps trying', async () => {
    const answers = [];
    for (let attempt = 0; attempt < 21; attempt++) {
      answers.push(await hold(anna, { partySize: 3 }));
    }
    expect(answers.at(-2)!.status).toBe(409);
    expect(answers.at(-1)!.status).toBe(429);
    expect(answers.at(-1)!.body.code).toBe('RATE_LIMITED');
    expect(Number(answers.at(-1)!.get('Retry-After'))).toBeGreaterThan(0);
  });

  it('asks for complete details', async () => {
    const { body } = await hold(anna);
    const response = await confirm(anna, body.id, { ...guest, email: 'anna' });
    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { path: 'email', code: 'invalid_format' },
    ]);
  });
});

describe('a hold that ran out', () => {
  it('can still be confirmed while the table is free', async () => {
    const { body } = await hold(anna);
    await runOutHolds();
    expect((await confirm(anna, body.id)).body.status).toBe('confirmed');
  });

  it('can still be confirmed after the cleanup has expired it', async () => {
    const { body } = await hold(anna);
    await runOutHolds();
    await cleanUp('cron-secret');
    expect((await confirm(anna, body.id)).body.status).toBe('confirmed');
  });

  it('takes corrected details when the confirmation is repeated', async () => {
    const { id } = await book(anna);
    const again = await confirm(anna, id, { ...guest, note: 'Nut allergy' });
    expect(again.status).toBe(200);
    const [row] = await database.db.select().from(reservations);
    expect(row).toMatchObject({ status: 'confirmed', note: 'Nut allergy' });
  });

  it('is lost once someone else takes the table', async () => {
    const { body } = await hold(anna);
    await runOutHolds();
    expect((await hold(bela)).status).toBe(201);
    const response = await confirm(anna, body.id);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('HOLD_EXPIRED');
  });

  it('goes to exactly one guest when both want it at once', async () => {
    for (let round = 0; round < 10; round++) {
      await database.db.delete(reservations);
      const { body } = await hold(anna);
      await runOutHolds();
      const [late, fresh] = await Promise.all([
        confirm(anna, body.id),
        hold(bela),
      ]);
      expect([late.status, fresh.status].toSorted()).toSatisfy(
        ([first, second]: number[]) =>
          (first === 200 && second === 409) ||
          (first === 201 && second === 409),
      );
    }
  });
});

describe('an idempotency key', () => {
  it('returns the first answer to a repeated request', async () => {
    const key = randomUUID();
    const answers = await Promise.all([
      hold(anna, {}, key),
      hold(anna, {}, key),
    ]);
    answers.push(await hold(anna, {}, key));
    for (const { status, body } of answers) {
      expect(status).toBe(201);
      expect(body).toEqual(answers[0]!.body);
    }
    expect(await database.db.select().from(reservations)).toHaveLength(1);
  });

  it('refuses to stand for another request', async () => {
    const key = randomUUID();
    await hold(anna, {}, key);
    const response = await hold(anna, { startsAt: at('19:00') }, key);
    expect(response.status).toBe(409);
    expect(response.body.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('may be tried again after a failure', async () => {
    const key = randomUUID();
    const { body } = await hold(bela);
    expect((await hold(anna, {}, key)).status).toBe(409);
    await cancel(bela, body.id);
    expect((await hold(anna, {}, key)).status).toBe(201);
  });

  it('is required, and belongs to one guest', async () => {
    const missing = await hold(anna).unset('Idempotency-Key');
    expect(missing.status).toBe(400);
    expect(missing.body.errors[0].path).toBe('idempotency-key');

    const key = randomUUID();
    const first = await hold(anna, {}, key);
    const second = await hold(bela, { startsAt: at('12:00') }, key);
    expect(second.status).toBe(201);
    expect(second.body.id).not.toBe(first.body.id);
  });
});

describe('cancelling', () => {
  it('frees the table, and may be repeated', async () => {
    const { id } = await book(anna);
    expect((await cancel(anna, id)).body.status).toBe('cancelled');
    expect((await cancel(anna, id)).status).toBe(200);
    expect((await hold(bela)).status).toBe(201);
  });

  it('is too late once the visit has begun', async () => {
    const { id } = await book(anna);
    await database.db
      .update(reservations)
      .set({
        startsAt: sql`now() - interval '1 minute'`,
        endsAt: sql`now() + interval '1 hour'`,
      })
      .where(eq(reservations.id, id));
    expect((await cancel(anna, id)).body.code).toBe('WRONG_STATUS');
  });
});

describe('my reservations', () => {
  it('separates upcoming from past and leaves out holds', async () => {
    const evening = await book(anna, { startsAt: at('20:00') });
    const noon = await book(anna, { startsAt: at('12:00') });
    const cancelled = await book(anna, { startsAt: at('15:00') });
    await cancel(anna, cancelled.id);
    const abandoned = await hold(anna, { startsAt: at('17:00') });
    await cancel(anna, abandoned.body.id);
    await hold(anna, { startsAt: at('17:00') });

    expect(await listedIds('')).toEqual([noon.id, evening.id]);
    expect(await listedIds('?when=past')).toEqual([cancelled.id]);
  });

  it('continues after the cursor', async () => {
    const booked = [];
    for (const time of ['12:00', '14:00', '16:00']) {
      booked.push((await book(anna, { startsAt: at(time) })).id);
    }
    const first = await listOwn('?limit=2');
    expect(first.nextCursor).toBe(booked[1]);
    const second = await listOwn(`?limit=2&cursor=${first.nextCursor}`);
    expect(second.nextCursor).toBeNull();
    expect([...first.items, ...second.items].map((item) => item.id)).toEqual(
      booked,
    );
  });

  it('starts empty for someone else', async () => {
    await book(anna);
    const { body } = await bela.get('/api/v1/me/reservations');
    expect(body).toEqual({ items: [], nextCursor: null });
  });
});

describe('the hourly cleanup', () => {
  it('removes the demo restaurants that are left', async () => {
    const { restaurants } = schema;
    const before = await database.db.$count(restaurants);
    await addRestaurant(database, 'demo', {
      isPublished: false,
      demoExpiresAt: new Date(Date.now() + 60_000),
    });
    await cleanUp('cron-secret');
    expect(await database.db.$count(restaurants)).toBe(before);
  });

  it('does not wait for a guest who is booking', async () => {
    await hold(anna);
    await runOutHolds();
    await database.db.transaction(async (tx) => {
      await tx.select().from(reservations).for('update');
      expect((await cleanUp('cron-secret')).status).toBe(204);
    });
  });

  it('only answers to its secret', async () => {
    expect((await cleanUp('wrong')).status).toBe(401);
    expect((await cleanUp('cron-secret')).status).toBe(204);
  });

  it('expires holds and forgets old details, keys and abandoned holds', async () => {
    const visit = await book(anna);
    await hold(anna);
    const abandoned = await hold(bela, { startsAt: at('12:00') });
    await cancel(bela, abandoned.body.id);
    await hold(bela, { startsAt: at('12:00') });
    await runOutHolds();
    await database.db
      .update(reservations)
      .set({ createdAt: sql`now() - interval '2 days'` })
      .where(eq(reservations.id, abandoned.body.id));
    await database.db
      .update(reservations)
      .set({
        startsAt: sql`now() - interval '32 days'`,
        endsAt: sql`now() - interval '31 days'`,
      })
      .where(eq(reservations.id, visit.id));
    await database.db
      .update(idempotencyKeys)
      .set({ createdAt: sql`now() - interval '2 days'` });

    await cleanUp('cron-secret');

    const rows = await database.db.select().from(reservations);
    expect(rows.map((row) => row.status).toSorted()).toEqual([
      'confirmed',
      'expired',
    ]);
    expect(rows.find((row) => row.id === visit.id)).toMatchObject({
      guestName: null,
      guestEmail: null,
      guestPhone: null,
      note: null,
    });
    expect(await database.db.select().from(idempotencyKeys)).toEqual([]);
  });

  it('removes guests whose session ended, unless they are still coming', async () => {
    const [gone, coming, current] = [
      createClient(app),
      createClient(app),
      createClient(app),
    ];
    const ids = {
      gone: await gone.signIn(),
      coming: await coming.signIn(),
      current: await current.signIn(),
    };
    await book(coming);
    const all = Object.values(ids);
    await database.db
      .update(users)
      .set({ createdAt: sql`now() - interval '2 days'` })
      .where(inArray(users.id, all));
    await database.db
      .update(sessions)
      .set({ expiresAt: new Date(0) })
      .where(inArray(sessions.userId, [ids.gone, ids.coming]));

    await cleanUp('cron-secret');

    const left = await database.db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.id, all));
    expect(left.map((user) => user.id).toSorted()).toEqual(
      [ids.coming, ids.current].toSorted(),
    );
    const [kept] = await database.db
      .select()
      .from(reservations)
      .where(
        and(
          eq(reservations.userId, ids.coming),
          eq(reservations.status, 'confirmed'),
        ),
      );
    expect(kept).toBeDefined();
  });
});
