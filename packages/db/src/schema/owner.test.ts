import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../../test/database.js';
import { newRestaurant } from '../../test/restaurant.js';
import { addMember, addUser } from '../../test/user.js';
import { createDatabase } from '../client.js';
import { runMigrations } from '../migrate.js';
import { type Tenant, withTenant } from '../tenant.js';
import {
  auditLog,
  memberships,
  reservations,
  restaurants,
  tables,
  users,
} from './index.js';

let database: ReturnType<typeof createDatabase>;
let restaurantId: string;
let hiddenId: string;
let asOwner: Tenant;
let asStaff: Tenant;
let asStranger: Tenant;
let asAdmin: Tenant;
let asGuest: Tenant;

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
  asOwner = await addMember(db, restaurantId);
  const staffId = await addUser(db, 'staff');
  await db
    .insert(memberships)
    .values({ userId: staffId, restaurantId, role: 'staff' });
  asStaff = { userId: staffId, restaurantId };
  asStranger = await addMember(db, hiddenId);
  asAdmin = { userId: await addUser(db, 'admin'), restaurantId: null };
  await db
    .update(users)
    .set({ isAdmin: true })
    .where(eq(users.id, asAdmin.userId!));
  asGuest = { userId: await addUser(db, 'guest'), restaurantId: null };
});
afterAll(() => database.close());

const call = async (tenant: Tenant, query: ReturnType<typeof sql>) =>
  (await withTenant(database.db, tenant, (tx) => tx.execute(query))).rows;
const record = (tenant: Tenant, action: 'restaurant.hidden' | 'tab.closed') =>
  withTenant(database.db, tenant, (tx) =>
    tx.insert(auditLog).values({
      restaurantId: hiddenId,
      userId: tenant.userId!,
      action,
      subjectId: hiddenId,
    }),
  );
const readHidden = (tenant: Tenant) =>
  withTenant(database.db, tenant, (tx) =>
    tx.select().from(restaurants).where(eq(restaurants.id, hiddenId)),
  );
const publish = (tenant: Tenant, isPublished: boolean) =>
  withTenant(database.db, tenant, (tx) =>
    tx
      .update(restaurants)
      .set({ isPublished })
      .where(eq(restaurants.id, hiddenId))
      .returning({ id: restaurants.id }),
  );

describe('the functions for accounts', () => {
  it('answer only the owner of the restaurant', async () => {
    const list = sql`SELECT name FROM restaurant_members() ORDER BY name`;
    expect(await call(asOwner, list)).toHaveLength(2);
    const others: Tenant[] = [
      asStaff,
      { ...asStranger, restaurantId },
      asAdmin,
      asGuest,
    ];
    await database.db.update(users).set({ emailVerified: true });
    const before = await database.db.select().from(memberships);
    for (const other of others) {
      expect(await call(other, list)).toEqual([]);
      expect(
        await call(other, sql`SELECT add_member('guest@example.com', 'owner')`),
      ).toEqual([]);
      expect(
        await call(other, sql`SELECT remove_member(${asOwner.userId})`),
      ).toEqual([]);
    }
    expect(await database.db.select().from(memberships)).toEqual(before);
  });

  it('refuse a role that does not exist', async () => {
    await expect(
      call(asOwner, sql`SELECT add_member('guest@example.com', 'admin')`),
    ).rejects.toThrow();
  });
});

describe('an admin of the platform', () => {
  it('alone publishes a restaurant', async () => {
    for (const other of [asOwner, asStaff, asGuest]) {
      expect(await publish(other, true)).toEqual([]);
    }
    expect(await publish(asAdmin, true)).toHaveLength(1);
    await publish(asAdmin, false);
  });

  it('records only that', async () => {
    await record(asAdmin, 'restaurant.hidden');
    await expect(record(asAdmin, 'tab.closed')).rejects.toThrow();
    await expect(record(asGuest, 'restaurant.hidden')).rejects.toThrow();
  });
});

describe('a hidden restaurant', () => {
  it('is read by its guests, who cannot reserve again', async () => {
    const [table] = await database.db
      .insert(tables)
      .values({
        restaurantId: hiddenId,
        label: '1',
        seats: 2,
        shape: 'round',
        x: 0,
        y: 0,
        width: 80,
        height: 80,
      })
      .returning();
    const visit = {
      restaurantId: hiddenId,
      tableId: table!.id,
      userId: asGuest.userId,
      startsAt: new Date('2099-01-15T18:00:00Z'),
      endsAt: new Date('2099-01-15T20:00:00Z'),
      partySize: 2,
      locale: 'en' as const,
    };
    expect(await readHidden(asGuest)).toEqual([]);
    await database.db
      .insert(reservations)
      .values({ ...visit, status: 'confirmed' });
    expect(await readHidden(asGuest)).toHaveLength(1);
    await expect(
      withTenant(database.db, asGuest, (tx) =>
        tx.insert(reservations).values({
          ...visit,
          status: 'held',
          startsAt: new Date('2099-01-16T18:00:00Z'),
          endsAt: new Date('2099-01-16T20:00:00Z'),
          holdExpiresAt: new Date(Date.now() + 600_000),
        }),
      ),
    ).rejects.toMatchObject({ cause: { code: '42501' } });
  });
});

it('gives the label of a removed table away, but never one in use', async () => {
  const table = {
    restaurantId,
    label: 'A',
    seats: 2,
    shape: 'round' as const,
    x: 0,
    y: 0,
    width: 80,
    height: 80,
  };
  const { db } = database;
  const [first] = await db.insert(tables).values(table).returning();
  await expect(db.insert(tables).values(table)).rejects.toMatchObject({
    cause: { constraint: 'tables_label' },
  });
  await db
    .update(tables)
    .set({ removedAt: new Date() })
    .where(eq(tables.id, first!.id));
  const [second] = await db.insert(tables).values(table).returning();
  const [free] = await call(
    asGuest,
    sql`SELECT * FROM free_tables(${restaurantId}, ARRAY['2099-01-15T18:00Z']::timestamptz[], '2 hours')`,
  );
  expect(free!.table_ids).toEqual([second!.id]);
});
