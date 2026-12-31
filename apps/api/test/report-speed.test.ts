import type { Actor } from '../src/auth/access.js';
import { schema, withTenant } from '@smartdine/db';
import { type SQL, sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { revenueQuery, visitsQuery } from '../src/reports/report-queries.js';
import { ReportsService } from '../src/reports/reports.service.js';
import { createTestDatabase, type TestDatabase } from './database.js';
import { addRestaurant } from './restaurant.js';

const longest = { from: '2025-01-01', until: '2026-01-01' };
const limit = 200;

let database: TestDatabase;
let actor: Actor;

/** 100 reservations a day at one restaurant for 1,000 days, each with a bill of four items. */
beforeAll(async () => {
  database = await createTestDatabase();
  const { db } = database;
  const { id: restaurantId } = await addRestaurant(database, 'busy');
  const [user] = await db
    .insert(schema.users)
    .values({ name: 'Owner', email: 'owner@example.com' })
    .returning();
  await db
    .insert(schema.memberships)
    .values({ userId: user!.id, restaurantId, role: 'owner' });
  actor = {
    userId: user!.id,
    restaurantId,
    sessionId: '',
    employee: null,
  };

  await db.execute(sql`
    INSERT INTO tables (restaurant_id, label, seats, shape, x, y, width, height)
    SELECT ${restaurantId}, 'T' || n, 4, 'round', 0, 0, 80, 80 FROM generate_series(0, 19) AS n`);
  await db.execute(sql`
    INSERT INTO reservations (restaurant_id, table_id, status, starts_at, ends_at, party_size, locale, confirmed_at)
    SELECT ${restaurantId}, t.id, CASE WHEN n % 12 = 0 THEN 'no_show' ELSE 'completed' END,
      slot.start, slot.start + interval '2 hours', 1 + n % 6, 'en', slot.start
    FROM generate_series(0, 99999) AS n
    JOIN tables t ON t.label = 'T' || n % 20
    CROSS JOIN LATERAL (
      SELECT '2024-01-01T11:00Z'::timestamptz + make_interval(days => n / 100, hours => 2 * (n / 20 % 5)) AS start
    ) AS slot`);
  await db.execute(sql`
    INSERT INTO tabs (restaurant_id, table_id, reservation_id, status, currency, paid_with, opened_at, closed_at)
    SELECT restaurant_id, table_id, id, 'closed', 'HUF', 'cash', starts_at, ends_at
    FROM reservations WHERE status = 'completed'`);
  await db.execute(sql`
    INSERT INTO tickets (restaurant_id, tab_id, number, source, created_at)
    SELECT restaurant_id, id, number, 'staff', opened_at FROM tabs, generate_series(1, 2) AS number`);
  await db.execute(sql`
    INSERT INTO ticket_items (restaurant_id, ticket_id, position, name, price, quantity, status)
    SELECT restaurant_id, id, position, '{"en": "Stew"}', 350000, 1, 'served' FROM tickets, generate_series(0, 1) AS position`);
  await db.execute(sql`
    INSERT INTO audit_log (restaurant_id, user_id, action, subject_id, created_at)
    SELECT restaurant_id, ${user!.id}, 'order.placed', id, created_at FROM tickets`);
  await db.execute(sql`VACUUM ANALYZE`);
}, 300_000);
afterAll(() => database.close());

async function measure(query: SQL) {
  const { rows } = await withTenant(database.db, actor, (tx) =>
    tx.execute<{ 'QUERY PLAN': [{ 'Execution Time': number }] }>(
      // Its own clock would count too
      sql`EXPLAIN (ANALYZE, TIMING OFF, FORMAT JSON) ${query}`,
    ),
  );
  return rows[0]!['QUERY PLAN'][0]['Execution Time'];
}

/** The middle of three, because one measurement also shows what else the machine is doing. */
async function databaseTime(query: SQL) {
  const times = [
    await measure(query),
    await measure(query),
    await measure(query),
  ];
  return times.toSorted((a, b) => a - b)[1]!;
}

it('reads each report of a whole year in under 200 ms', async () => {
  const period = {
    restaurantId: actor.restaurantId,
    timeZone: 'Europe/Budapest',
    from: longest.from,
    before: '2026-01-02',
  };
  const times = {
    visits: await databaseTime(visitsQuery(period)),
    revenue: await databaseTime(revenueQuery(period)),
  };
  console.log('Milliseconds in the database:', times);
  expect(times.visits).toBeLessThan(limit);
  expect(times.revenue).toBeLessThan(limit);

  const service = new ReportsService(database.db);
  const { visits, noShows } = await service.report(actor, longest);
  expect(visits + noShows).toBe(36_600);
});

it('reads any page of the history in under 200 ms', async () => {
  const service = new ReportsService(database.db);
  for (const about of [undefined, 'service', 'settings'] as const) {
    const startedAt = performance.now();
    await service.history(actor, { about, limit: 50 });
    expect.soft(performance.now() - startedAt, about).toBeLessThan(limit);
  }
});
