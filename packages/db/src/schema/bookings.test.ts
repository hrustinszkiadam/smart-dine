import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../../test/database.js';
import { newRestaurant } from '../../test/restaurant.js';
import { addMember, addUser } from '../../test/user.js';
import { createDatabase } from '../client.js';
import { runMigrations } from '../migrate.js';
import { type Tenant, withTenant } from '../tenant.js';
import {
  idempotencyKeys,
  memberships,
  reservations,
  restaurants,
  tables,
  users,
} from './index.js';

type NewReservation = typeof reservations.$inferInsert;

let database: ReturnType<typeof createDatabase>;
let restaurantId: string;
let hiddenId: string;
let tableId: string;
let hiddenTableId: string;
let asAnna: Tenant;
let asBela: Tenant;
let asMember: Tenant;
let asStranger: Tenant;

const at = (time: string) => new Date(`2099-01-15T${time}:00Z`);
const inTenMinutes = () => new Date(Date.now() + 600_000);
const tenMinutesAgo = () => new Date(Date.now() - 600_000);

const reservation = (
  changes: Partial<NewReservation> = {},
): NewReservation => ({
  restaurantId,
  tableId,
  userId: asAnna.userId,
  status: 'confirmed',
  startsAt: at('18:00'),
  endsAt: at('20:00'),
  partySize: 2,
  locale: 'en',
  ...changes,
});
const add = async (changes?: Partial<NewReservation>) => {
  const [row] = await database.db
    .insert(reservations)
    .values(reservation(changes))
    .returning();
  return row!;
};
const freeAt = (tenant: Tenant, time: string, restaurant = restaurantId) =>
  withTenant(database.db, tenant, async (tx) => {
    const { rows } = await tx.execute<{ table_ids: string[] }>(
      sql`SELECT * FROM free_tables(${restaurant}, ARRAY[${at(time).toISOString()}]::timestamptz[], '2 hours')`,
    );
    return rows[0]!.table_ids;
  });

beforeAll(async () => {
  const url = await createEmptyDatabase();
  await runMigrations(url);
  database = createDatabase(url);
  const { db } = database;
  const added = await db
    .insert(restaurants)
    .values([
      newRestaurant('open', { isPublished: true }),
      newRestaurant('hidden'),
    ])
    .returning();
  restaurantId = added[0]!.id;
  hiddenId = added[1]!.id;
  const table = { label: '1', seats: 4, shape: 'round' as const };
  const size = { x: 0, y: 0, width: 80, height: 80 };
  const addedTables = await db
    .insert(tables)
    .values([
      { restaurantId, ...table, ...size },
      { restaurantId: hiddenId, ...table, ...size },
    ])
    .returning();
  tableId = addedTables[0]!.id;
  hiddenTableId = addedTables[1]!.id;
  asAnna = { userId: await addUser(db, 'anna'), restaurantId: null };
  asBela = { userId: await addUser(db, 'bela'), restaurantId: null };
  asMember = await addMember(db, restaurantId);
  asStranger = await addMember(db, hiddenId);
});
beforeEach(() => database.db.delete(reservations));
afterAll(() => database.close());

describe('reservations_no_overlap', () => {
  it.each(['held', 'confirmed', 'seated'] as const)(
    'refuses a second booking while one is %s',
    async (status) => {
      await add({
        status,
        holdExpiresAt: status === 'held' ? inTenMinutes() : null,
      });
      await expect(
        add({ startsAt: at('19:59'), endsAt: at('21:59') }),
      ).rejects.toMatchObject({
        cause: { code: '23P01', constraint: 'reservations_no_overlap' },
      });
    },
  );

  it('lets one stay begin when another ends', async () => {
    await add();
    await add({ startsAt: at('20:00'), endsAt: at('22:00') });
    await add({ startsAt: at('16:00'), endsAt: at('18:00') });
  });

  it.each(['cancelled', 'expired', 'no_show', 'completed'] as const)(
    'ignores a reservation that is %s',
    async (status) => {
      await add({ status });
      await add();
    },
  );
});

describe('free_tables', () => {
  it('leaves out a table for any time that overlaps', async () => {
    await add();
    expect(await freeAt(asBela, '16:00')).toEqual([tableId]);
    expect(await freeAt(asBela, '16:30')).toEqual([]);
    expect(await freeAt(asBela, '19:30')).toEqual([]);
    expect(await freeAt(asBela, '20:00')).toEqual([tableId]);
  });

  it('counts an outdated hold and the own hold as free', async () => {
    await add({ status: 'held', holdExpiresAt: inTenMinutes() });
    expect(await freeAt(asAnna, '18:00')).toEqual([tableId]);
    expect(await freeAt(asBela, '18:00')).toEqual([]);
    expect(await freeAt({ userId: null, restaurantId: null }, '18:00')).toEqual(
      [],
    );

    await database.db.update(reservations).set({ holdExpiresAt: new Date(0) });
    expect(await freeAt(asBela, '18:00')).toEqual([tableId]);
  });

  it('shows the tables of a hidden restaurant only to its members', async () => {
    expect(await freeAt(asAnna, '18:00', hiddenId)).toEqual([]);
    expect(
      await freeAt({ ...asAnna, restaurantId: hiddenId }, '18:00', hiddenId),
    ).toEqual([]);
    expect(await freeAt(asStranger, '18:00', hiddenId)).toEqual([
      hiddenTableId,
    ]);
  });
});

it('expire_holds ends only outdated holds of that table', async () => {
  await add({ status: 'held', holdExpiresAt: tenMinutesAgo() });
  await add({
    status: 'held',
    holdExpiresAt: inTenMinutes(),
    startsAt: at('20:00'),
    endsAt: at('22:00'),
  });
  await withTenant(database.db, asBela, (tx) =>
    tx.execute(sql`SELECT expire_holds(${tableId})`),
  );
  const rows = await database.db
    .select({ status: reservations.status })
    .from(reservations)
    .orderBy(reservations.startsAt);
  expect(rows).toEqual([{ status: 'expired' }, { status: 'held' }]);
});

const visibleTo = (tenant: Tenant) =>
  withTenant(database.db, tenant, (tx) => tx.select().from(reservations));
const cancelAs = (tenant: Tenant) =>
  withTenant(database.db, tenant, (tx) =>
    tx.update(reservations).set({ status: 'cancelled' }).returning(),
  );

describe('who sees and changes a reservation', () => {
  it('is the guest and the restaurant, and nobody else', async () => {
    await add();
    const outsiders = [
      asBela,
      asStranger,
      { ...asBela, restaurantId },
      { userId: null, restaurantId },
      { userId: null, restaurantId: null },
    ];
    for (const tenant of outsiders) {
      expect(await visibleTo(tenant)).toEqual([]);
      expect(await cancelAs(tenant)).toEqual([]);
    }
    expect(await visibleTo(asMember)).toHaveLength(1);
    expect(await visibleTo(asAnna)).toHaveLength(1);
    expect(await cancelAs(asAnna)).toHaveLength(1);
  });

  it.each<[string, () => Partial<NewReservation>]>([
    ['for someone else', () => ({ userId: asBela.userId })],
    ['already confirmed', () => ({ status: 'confirmed', holdExpiresAt: null })],
    [
      'in a hidden restaurant',
      () => ({ restaurantId: hiddenId, tableId: hiddenTableId }),
    ],
  ])('stops a guest from adding one %s', async (_name, changes) => {
    const insert = withTenant(database.db, asAnna, (tx) =>
      tx.insert(reservations).values(
        reservation({
          status: 'held',
          holdExpiresAt: inTenMinutes(),
          ...changes(),
        }),
      ),
    );
    await expect(insert).rejects.toMatchObject({ cause: { code: '42501' } });
  });

  it('stops a guest from giving one away or marking it as seated', async () => {
    await add();
    for (const change of [
      { userId: asBela.userId },
      { status: 'seated' as const },
    ]) {
      const update = withTenant(database.db, asAnna, (tx) =>
        tx.update(reservations).set(change),
      );
      await expect(update).rejects.toMatchObject({ cause: { code: '42501' } });
    }
  });
});

describe('accounts', () => {
  it.each(['users', 'sessions', 'accounts', 'verifications'])(
    'keeps %s away from the restricted role',
    async (table) => {
      const read = withTenant(database.db, asAnna, (tx) =>
        tx.execute(sql`SELECT * FROM ${sql.identifier(table)}`),
      );
      await expect(read).rejects.toMatchObject({ cause: { code: '42501' } });
    },
  );

  it('stops users from making themselves a member', async () => {
    const insert = withTenant(database.db, asAnna, (tx) =>
      tx
        .insert(memberships)
        .values({ userId: asAnna.userId!, restaurantId, role: 'owner' }),
    );
    await expect(insert).rejects.toMatchObject({ cause: { code: '42501' } });
  });

  it('hides the idempotency keys of others', async () => {
    await database.db
      .insert(idempotencyKeys)
      .values({ userId: asAnna.userId!, key: 'key', requestHash: 'hash' });
    const seenBy = (tenant: Tenant) =>
      withTenant(database.db, tenant, (tx) =>
        tx.select().from(idempotencyKeys),
      );
    expect(await seenBy(asAnna)).toHaveLength(1);
    expect(await seenBy(asBela)).toEqual([]);
  });

  it('takes the personal details along when it is deleted', async () => {
    const userId = await addUser(database.db, 'leaving');
    const details = {
      userId,
      guestName: 'Leaving Guest',
      guestEmail: 'leaving@example.com',
      guestPhone: '+36 30 000 0000',
      note: 'Birthday',
    };
    const past = await add({
      ...details,
      status: 'completed',
      startsAt: new Date('2020-01-15T18:00:00Z'),
      endsAt: new Date('2020-01-15T20:00:00Z'),
    });
    const upcoming = await add(details);
    const held = await add({
      ...details,
      status: 'held',
      holdExpiresAt: inTenMinutes(),
      startsAt: at('20:00'),
      endsAt: at('22:00'),
    });

    await database.db.delete(users).where(eq(users.id, userId));

    const rows = await database.db.select().from(reservations);
    const forgotten = {
      userId: null,
      guestName: null,
      guestEmail: null,
      guestPhone: null,
      note: null,
      holdExpiresAt: null,
    };
    expect(rows).toHaveLength(3);
    for (const [{ id }, status] of [
      [past, 'completed'],
      [upcoming, 'cancelled'],
      [held, 'cancelled'],
    ] as const) {
      expect(rows).toContainEqual(
        expect.objectContaining({ id, status, ...forgotten }),
      );
    }
  });
});
