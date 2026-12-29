import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDatabase, withTenant } from '@smartdine/db';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is not set');

const { db, pool, close } = createDatabase(connectionString);
const table = `experiment_pooler_${randomUUID().replaceAll('-', '')}`;
const visible = randomUUID();
const hidden = randomUUID();
const state = `SELECT pg_backend_pid() AS pid, current_user AS role,
  current_setting('app.restaurant_id', true) AS restaurant`;

try {
  await pool.query(`
    CREATE TABLE ${table} (restaurant_id uuid NOT NULL);
    ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;
    CREATE POLICY tenant ON ${table} USING (restaurant_id = app_restaurant_id());
    GRANT SELECT ON ${table} TO smartdine_app;
    INSERT INTO ${table} VALUES ('${visible}'), ('${hidden}');
  `);

  let reused = false;
  for (let attempt = 0; attempt < 20 && !reused; attempt += 1) {
    const inside = await withTenant(
      db,
      { userId: null, restaurantId: visible },
      async (tx) => ({
        rows: (await tx.execute(`SELECT restaurant_id FROM ${table}`)).rows,
        state: (await tx.execute(state)).rows[0],
      }),
    );
    assert.deepEqual(inside.rows, [{ restaurant_id: visible }]);
    assert.equal(inside.state?.role, 'smartdine_app');

    const after = await db.transaction(
      async (tx) => (await tx.execute(state)).rows[0],
    );
    assert.notEqual(after?.role, 'smartdine_app');
    assert.ok(
      !after?.restaurant,
      'the tenant setting outlived its transaction',
    );
    reused = after?.pid === inside.state?.pid;
  }

  // Another backend never had the setting, so only a reused one proves anything.
  assert.ok(reused, 'no transaction ran on the same backend as the tenant one');
  console.log('PASS: the policy hid the other row');
  console.log('PASS: the role and setting were gone on the same backend');
} finally {
  try {
    await pool.query(`DROP TABLE IF EXISTS ${table}`);
  } finally {
    await close();
  }
}
