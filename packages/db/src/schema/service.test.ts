import { eq, getTableName, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../../test/database.js';
import { newRestaurant } from '../../test/restaurant.js';
import { addMember, addUser } from '../../test/user.js';
import { createDatabase } from '../client.js';
import { runMigrations } from '../migrate.js';
import { type Tenant, withTenant } from '../tenant.js';
import {
  auditLog,
  employees,
  menuCategories,
  menuItems,
  outbox,
  reservations,
  restaurants,
  tables,
  tabs,
  ticketItems,
  tickets,
} from './index.js';

let database: ReturnType<typeof createDatabase>;
let restaurantId: string;
let tableId: string;
let menuItemId: string;
let ticketId: string;
let asMember: Tenant;
let outsiders: Tenant[];

const first = <Row>([row]: Row[]) => row!;

async function openTab() {
  const { db } = database;
  const startsAt = new Date();
  const reservation = first(
    await db
      .insert(reservations)
      .values({
        restaurantId,
        tableId,
        status: 'completed',
        startsAt,
        endsAt: new Date(startsAt.getTime() + 60_000),
        partySize: 2,
        locale: 'en',
      })
      .returning(),
  );
  return first(
    await db
      .insert(tabs)
      .values({
        restaurantId,
        tableId,
        reservationId: reservation.id,
        currency: 'HUF',
      })
      .returning(),
  );
}

beforeAll(async () => {
  const url = await createEmptyDatabase();
  await runMigrations(url);
  database = createDatabase(url);
});
afterAll(() => database.close());

beforeEach(async () => {
  const { db } = database;
  await db.delete(restaurants);
  await db.execute(sql`DELETE FROM users`);
  const [mine, other] = await db
    .insert(restaurants)
    .values([
      newRestaurant('mine', { isPublished: true }),
      newRestaurant('other', { isPublished: true }),
    ])
    .returning();
  restaurantId = mine!.id;
  asMember = await addMember(db, restaurantId);
  const guest = await addUser(db, 'guest');
  outsiders = [
    await addMember(db, other!.id),
    { userId: guest, restaurantId },
    { userId: null, restaurantId },
  ];
  tableId = first(
    await db
      .insert(tables)
      .values({
        restaurantId,
        label: '1',
        seats: 2,
        shape: 'round',
        x: 0,
        y: 0,
        width: 80,
        height: 80,
      })
      .returning(),
  ).id;
  const category = first(
    await db
      .insert(menuCategories)
      .values({ restaurantId, name: { en: 'Mains' }, position: 0 })
      .returning(),
  );
  const dish = { restaurantId, name: { en: 'Stew' }, position: 0, price: 100 };
  menuItemId = first(
    await db
      .insert(menuItems)
      .values({ ...dish, categoryId: category.id, allergens: [] })
      .returning(),
  ).id;
  const tab = await openTab();
  ticketId = first(
    await db
      .insert(tickets)
      .values({ restaurantId, tabId: tab.id, number: 1, source: 'staff' })
      .returning(),
  ).id;
  await db
    .insert(ticketItems)
    .values({ ...dish, ticketId, menuItemId, quantity: 1 });
  const employee = first(
    await db
      .insert(employees)
      .values({ restaurantId, name: 'Anna', pinHash: 'hash' })
      .returning(),
  );
  await db.insert(auditLog).values({
    restaurantId,
    employeeId: employee.id,
    action: 'employee.added',
    subjectId: employee.id,
  });
});

it.each(
  [tabs, tickets, ticketItems, employees, auditLog].map(
    (table) => [getTableName(table), table] as const,
  ),
)('shows %s only to members of the restaurant', async (_name, table) => {
  const seenBy = (tenant: Tenant) =>
    withTenant(database.db, tenant, (tx) => tx.select().from(table));
  expect(await seenBy(asMember)).toHaveLength(1);
  for (const outsider of outsiders) {
    expect(await seenBy(outsider)).toEqual([]);
  }
});

it('has one unfinished tab per table', async () => {
  await expect(openTab()).rejects.toMatchObject({
    cause: { code: '23505', constraint: 'tabs_one_per_table' },
  });
  await database.db
    .update(tabs)
    .set({ status: 'closed', closedAt: new Date() });
  await openTab();
});

it('frees the PIN of an employee who left', async () => {
  const add = () =>
    database.db
      .insert(employees)
      .values({ restaurantId, name: 'Bela', pinHash: 'hash' });
  await expect(add()).rejects.toMatchObject({
    cause: { code: '23505', constraint: 'employees_active_pin' },
  });
  await database.db.update(employees).set({ deactivatedAt: new Date() });
  await add();
});

describe('audit_log', () => {
  it('cannot be changed by a request', async () => {
    const [changed, deleted] = await withTenant(
      database.db,
      asMember,
      async (tx) => [
        await tx.update(auditLog).set({ employeeId: null }).returning(),
        await tx.delete(auditLog).returning(),
      ],
    );
    expect([changed, deleted]).toEqual([[], []]);
    expect(await database.db.select().from(auditLog)).toHaveLength(1);
  });
});

describe('outbox', () => {
  it('takes events from requests but never shows them', async () => {
    for (const tenant of [asMember, ...outsiders]) {
      await withTenant(database.db, tenant, (tx) =>
        tx.insert(outbox).values({ restaurantId, type: 'tables.changed' }),
      );
      const seen = await withTenant(database.db, tenant, (tx) =>
        tx.select().from(outbox),
      );
      expect(seen).toEqual([]);
    }
  });
});

it('keeps the name and price of a dish that left the menu', async () => {
  await database.db.delete(menuItems).where(eq(menuItems.id, menuItemId));
  expect(await database.db.select().from(ticketItems)).toEqual([
    expect.objectContaining({
      restaurantId,
      menuItemId: null,
      name: { en: 'Stew' },
      price: 100,
    }),
  ]);
});

it('goes away with its restaurant', async () => {
  await database.db.delete(restaurants).where(eq(restaurants.id, restaurantId));
  expect(await database.db.select().from(ticketItems)).toEqual([]);
  expect(await database.db.select().from(auditLog)).toEqual([]);
});
