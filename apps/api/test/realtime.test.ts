import 'reflect-metadata';
import { randomInt, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { setTimeout } from 'node:timers/promises';
import type { INestApplication } from '@nestjs/common';
import { type LiveEvent, liveEvents } from '@smartdine/contracts';
import { schema } from '@smartdine/db';
import { eq, sql } from 'drizzle-orm';
import { io, type Socket } from 'socket.io-client';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import type { Env } from '../src/config/env.js';
import { OutboxService } from '../src/outbox/outbox.service.js';
import { createClient } from './client.js';
import { createApp } from './create-app.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { appOrigin, testEnv } from './env.js';
import { addRestaurant } from './restaurant.js';
import { addMenu, type Device, signInDevice } from './staff.js';

const { outbox } = schema;

interface Instance {
  app: INestApplication;
  url: string;
}
interface Screen {
  socket: Socket;
  events: LiveEvent[];
}

let database: TestDatabase;
let first: Instance;
let second: Instance;
let restaurant: Awaited<ReturnType<typeof addRestaurant>>;
let menuItemId: string;
let device: Device;
let cookie: string;

async function startInstance(env: Partial<Env> = {}): Promise<Instance> {
  const app = await createApp(testEnv({ DATABASE_URL: database.url, ...env }));
  await app.listen(0, '127.0.0.1');
  const server: { address(): AddressInfo } = app.getHttpServer();
  return { app, url: `http://127.0.0.1:${server.address().port}` };
}

const sockets: Socket[] = [];

function connect(
  { url }: Instance,
  {
    origin = appOrigin,
    restaurantId = restaurant.id,
    session = cookie,
    auth = { restaurantId },
  }: {
    origin?: string;
    restaurantId?: string;
    session?: string;
    auth?: object;
  } = {},
): Promise<Screen> {
  const socket = io(`${url}/live`, {
    path: '/api/socket.io',
    addTrailingSlash: false,
    transports: ['websocket'],
    extraHeaders: { origin, cookie: session },
    auth,
    reconnection: false,
    forceNew: true,
  });
  sockets.push(socket);
  const events: LiveEvent[] = [];
  for (const event of liveEvents) socket.on(event, () => events.push(event));
  return new Promise((resolve, reject) => {
    socket.once('connect', () => resolve({ socket, events }));
    socket.once('connect_error', reject);
  });
}

/** Signs in on the first instance and keeps the cookie for its sockets. */
async function cookieOf(instance: Instance, restaurantId?: string) {
  const response = await fetch(`${instance.url}/api/auth/sign-in/anonymous`, {
    method: 'POST',
    headers: {
      origin: appOrigin,
      'content-type': 'application/json',
      'x-forwarded-for': `10.1.${randomInt(256)}.${randomInt(1, 255)}`,
    },
    body: '{}',
  });
  const { user } = (await response.json()) as { user: { id: string } };
  if (restaurantId) {
    await database.db
      .insert(schema.memberships)
      .values({ userId: user.id, restaurantId, role: 'staff' });
  }
  return response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
}

beforeAll(async () => {
  database = await createTestDatabase();
  first = await startInstance();
  second = await startInstance();
});
beforeEach(async () => {
  restaurant = await addRestaurant(database, randomUUID());
  menuItemId = (await addMenu(database, restaurant.id)).stew;
  device = await signInDevice(first.app, database, restaurant.id);
  await device.addEmployee('Anna', '1234');
  await device.unlock('1234');
  cookie = await cookieOf(first, restaurant.id);
});
afterEach(() => {
  for (const socket of sockets.splice(0)) socket.disconnect();
});
afterAll(async () => {
  await first.app.close();
  await second.app.close();
  await database.close();
});

async function placeOrder() {
  const [visit] = (await device.floor()).visits;
  await device.order(visit.tab.id, [{ menuItemId, quantity: 1 }]).expect(201);
}

describe('live screens', () => {
  it('hear on one instance what happens on another', async () => {
    const screen = await connect(second);
    await device.seatWalkIn(restaurant.forTwo).expect(204);
    await expect.poll(() => screen.events).toEqual(['tables.changed']);
    await placeOrder();
    await expect
      .poll(() => screen.events)
      .toEqual(['tables.changed', 'tickets.changed']);
  });

  it('find an order that arrived while they were away', async () => {
    await device.seatWalkIn(restaurant.forTwo).expect(204);
    const { socket } = await connect(second);
    socket.disconnect();
    await placeOrder();

    const { events } = await connect(second);
    expect((await device.kitchen()).tickets).toHaveLength(1);
    expect(events).toEqual([]);
  });

  it('hear about bookings that guests make and cancel', async () => {
    const screen = await connect(second);
    const guest = createClient(first.app);
    await guest.signIn();
    const startsAt = Temporal.Now.plainDateISO('Europe/Budapest')
      .add({ days: 2 })
      .toZonedDateTime({ timeZone: 'Europe/Budapest', plainTime: '18:00' })
      .toInstant()
      .toString();
    const { body } = await guest
      .post(`/api/v1/restaurants/${restaurant.id}/reservations`, {
        tableId: restaurant.forTwo,
        startsAt,
        partySize: 2,
        locale: 'en',
      })
      .set('Idempotency-Key', randomUUID());
    await guest.post(`/api/v1/reservations/${body.id}/confirm`, {
      name: 'Kovács Anna',
      email: 'anna@example.com',
      phone: '+36 30 123 4567',
    });
    await expect.poll(() => screen.events).toEqual(['tables.changed']);
    await guest.post(`/api/v1/reservations/${body.id}/cancel`);
    await expect.poll(() => screen.events).toHaveLength(2);
  });

  it('hear that a guest who deleted their account is not coming', async () => {
    const guest = createClient(first.app);
    const userId = await guest.signIn();
    await database.db.insert(schema.reservations).values({
      restaurantId: restaurant.id,
      tableId: restaurant.forTwo,
      userId,
      status: 'confirmed',
      startsAt: sql`now() + interval '1 hour'`,
      endsAt: sql`now() + interval '3 hours'`,
      partySize: 2,
      locale: 'en',
    });
    const screen = await connect(second);
    await guest.post('/api/auth/delete-user').expect(200);
    await expect.poll(() => screen.events).toEqual(['tables.changed']);
  });

  it('hear nothing from other restaurants or previews', async () => {
    const other = await addRestaurant(database, randomUUID());
    const preview = await startInstance({
      VERCEL_ENV: 'preview',
      VERCEL_GIT_COMMIT_REF: 'feat/other',
    });
    try {
      const outsider = await connect(second, {
        restaurantId: other.id,
        session: await cookieOf(first, other.id),
      });
      const elsewhere = await connect(preview);
      const screen = await connect(second);
      await device.seatWalkIn(restaurant.forTwo).expect(204);
      await expect.poll(() => screen.events).toHaveLength(1);
      await setTimeout(300);
      expect([outsider.events, elsewhere.events]).toEqual([[], []]);
    } finally {
      await preview.app.close();
    }
  });

  it('open for a phone at a table until its bill is closed', async () => {
    await device.seatWalkIn(restaurant.forTwo).expect(204);
    const tabId = (await device.floor()).visits[0].tab.id;
    const { body } = await device.post(`${device.base}/table-sessions`, {
      tabId,
    });
    const phone = { session: '', auth: { tableToken: body.token } };
    const { events } = await connect(second, phone);
    await device.post(`${device.base}/tabs/${tabId}/close`, { total: 0 });
    await expect.poll(() => events).toContain('tables.changed');
    await expect(connect(second, phone)).rejects.toThrow('FORBIDDEN');
  });

  it('open only for members, from our own site', async () => {
    await expect(connect(first, { session: '' })).rejects.toThrow(
      'UNAUTHENTICATED',
    );
    await expect(
      connect(first, { session: await cookieOf(first) }),
    ).rejects.toThrow('FORBIDDEN');
    await expect(connect(first, { restaurantId: 'made-up' })).rejects.toThrow(
      'FORBIDDEN',
    );
    await expect(
      connect(first, { origin: 'https://evil.example' }),
    ).rejects.toThrow();
  });
});

const addEvent = async (values: Partial<typeof outbox.$inferInsert> = {}) => {
  const [event] = await database.db
    .insert(outbox)
    .values({
      restaurantId: restaurant.id,
      type: 'tables.changed',
      ...values,
    })
    .returning();
  return event!.id;
};
const readEvent = async (id: string) =>
  (await database.db.select().from(outbox).where(eq(outbox.id, id)))[0]!;
const handleEvents = ({ app }: Instance) => app.get(OutboxService).process();

describe('the outbox', () => {
  it('sends once what a stopped process left behind', async () => {
    const screen = await connect(second);
    const id = await addEvent();
    await Promise.all([
      handleEvents(first),
      handleEvents(second),
      handleEvents(first),
    ]);
    await handleEvents(second);
    await expect.poll(() => screen.events).toHaveLength(1);
    await setTimeout(200);
    expect(screen.events).toHaveLength(1);
    expect((await readEvent(id)).processedAt).not.toBeNull();
  });

  it('comes back to an event whose handling never ended', async () => {
    const screen = await connect(second);
    const id = await addEvent({
      attempts: 1,
      availableAt: new Date(Date.now() + 60_000),
    });
    await handleEvents(first);
    expect((await readEvent(id)).processedAt).toBeNull();
    await database.db
      .update(outbox)
      .set({ availableAt: sql`now()` })
      .where(eq(outbox.id, id));
    await handleEvents(first);
    await expect.poll(() => screen.events).toHaveLength(1);
  });

  it('keeps an event that Redis did not take', async () => {
    const id = await addEvent();
    const { app } = await startInstance({ REDIS_URL: 'redis://127.0.0.1:1' });
    try {
      await app.get(OutboxService).process();
      expect(await readEvent(id)).toMatchObject({
        processedAt: null,
        lastError: expect.stringContaining('Redis did not answer'),
      });
    } finally {
      await app.close();
    }
  }, 20_000);

  it('waits longer after every failure and gives up after eight', async () => {
    const id = await addEvent({ type: 'unknown' });
    const waits: number[] = [];
    for (let attempt = 1; attempt <= 8; attempt += 1) {
      await handleEvents(first);
      const { availableAt, attempts, lastError } = await readEvent(id);
      expect(attempts).toBe(attempt);
      expect(lastError).toContain('unknown');
      waits.push(Math.round((availableAt.getTime() - Date.now()) / 60_000));
      await database.db
        .update(outbox)
        .set({ availableAt: sql`now()` })
        .where(eq(outbox.id, id));
    }
    expect(waits).toEqual([1, 2, 4, 8, 16, 32, 64, 128]);
    await handleEvents(first);
    expect((await readEvent(id)).attempts).toBe(8);
  });
});
