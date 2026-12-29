import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../test/database.js';
import { newRestaurant } from '../test/restaurant.js';
import { addMember } from '../test/user.js';
import { createDatabase } from './client.js';
import { runMigrations } from './migrate.js';
import { restaurants } from './schema/index.js';
import { type Tenant, withTenant } from './tenant.js';

let database: ReturnType<typeof createDatabase>;
let restaurantA: string;
let restaurantB: string;
let asA: Tenant;
let asB: Tenant;

beforeAll(async () => {
  const url = await createEmptyDatabase();
  await runMigrations(url);
  database = createDatabase(url);
  database.pool.options.max = 1;
  const added = await database.db
    .insert(restaurants)
    .values([newRestaurant('a'), newRestaurant('b')])
    .returning({ id: restaurants.id });
  restaurantA = added[0]!.id;
  restaurantB = added[1]!.id;
  asA = await addMember(database.db, restaurantA);
  asB = await addMember(database.db, restaurantB);

  await database.pool.query(`
    CREATE TABLE notes (restaurant_id uuid NOT NULL, body text NOT NULL);
    ALTER TABLE notes ENABLE ROW LEVEL SECURITY;
    ALTER TABLE notes FORCE ROW LEVEL SECURITY;
    CREATE POLICY notes_tenant ON notes
      USING (restaurant_id = app_restaurant_id())
      WITH CHECK (restaurant_id = app_restaurant_id());
    INSERT INTO notes VALUES ('${restaurantA}', 'a'), ('${restaurantB}', 'b');
  `);
});

afterAll(async () => {
  await database.close();
});

async function bodiesAsOwner() {
  const { rows } = await database.pool.query(
    'SELECT body FROM notes ORDER BY body',
  );
  return rows.map((row) => row.body);
}

describe('withTenant', () => {
  it('reads only the rows of its restaurant', async () => {
    const { rows } = await withTenant(database.db, asA, (tx) =>
      tx.execute(sql`SELECT body FROM notes`),
    );

    expect(rows).toEqual([{ body: 'a' }]);
  });

  it('gives nothing to someone who only names the restaurant', async () => {
    for (const userId of [null, asB.userId]) {
      const { rows } = await withTenant(
        database.db,
        { userId, restaurantId: restaurantA },
        (tx) => tx.execute(sql`SELECT body FROM notes`),
      );
      expect(rows).toEqual([]);
    }
  });

  it('cannot update the rows of another restaurant', async () => {
    const result = await withTenant(database.db, asA, (tx) =>
      tx.execute(
        sql`UPDATE notes SET body = 'changed' WHERE restaurant_id = ${restaurantB}`,
      ),
    );

    expect(result.rowCount).toBe(0);
    expect(await bodiesAsOwner()).toEqual(['a', 'b']);
  });

  it('cannot insert rows for another restaurant', async () => {
    const insert = withTenant(database.db, asA, (tx) =>
      tx.execute(sql`INSERT INTO notes VALUES (${restaurantB}, 'intruder')`),
    );

    await expect(insert).rejects.toMatchObject({ cause: { code: '42501' } });
    expect(await bodiesAsOwner()).toEqual(['a', 'b']);
  });

  it('leaves nothing behind on the pooled connection', async () => {
    const session = sql`
      SELECT pg_backend_pid() AS pid, current_user AS role,
        current_setting('app.user_id', true) AS "userId",
        current_setting('app.restaurant_id', true) AS "restaurantId",
        app_user_id() AS "parsedUserId",
        app_restaurant_id() AS "parsedRestaurantId"`;
    const before = (await database.db.execute(session)).rows[0];

    const during = await withTenant(
      database.db,
      asA,
      async (tx) => (await tx.execute(session)).rows[0],
    );
    const after = (await database.db.execute(session)).rows[0];

    expect(during).toMatchObject({
      pid: before?.['pid'],
      role: 'smartdine_app',
      parsedUserId: asA.userId,
      parsedRestaurantId: restaurantA,
    });
    expect(after).toEqual({
      pid: before?.['pid'],
      role: before?.['role'],
      userId: '',
      restaurantId: '',
      parsedUserId: null,
      parsedRestaurantId: null,
    });
  });
});
