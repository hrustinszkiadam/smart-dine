import journal from '../migrations/meta/_journal.json' with { type: 'json' };
import { Client } from 'pg';
import { describe, expect, it } from 'vitest';
import { createEmptyDatabase } from '../test/database.js';
import { runMigrations } from './migrate.js';

async function query(url: string, text: string) {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    return (await client.query(text)).rows;
  } finally {
    await client.end();
  }
}

const appliedCount =
  'SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations';

describe('runMigrations', () => {
  it('can run twice', async () => {
    const url = await createEmptyDatabase();

    await runMigrations(url);
    const first = await query(url, appliedCount);
    await runMigrations(url);

    expect(await query(url, appliedCount)).toEqual(first);
  });

  it('lets two runs start at once and releases the lock', async () => {
    const url = await createEmptyDatabase();

    await Promise.all([runMigrations(url), runMigrations(url)]);

    expect(await query(url, appliedCount)).toEqual([
      { count: journal.entries.length },
    ]);
    expect(
      await query(
        url,
        `SELECT 1 FROM pg_locks l JOIN pg_database d ON d.oid = l.database
         WHERE l.locktype = 'advisory' AND d.datname = current_database()`,
      ),
    ).toEqual([]);
  });
});
