import { randomUUID } from 'node:crypto';
import { createDatabase } from '@smartdine/db';
import { inject } from 'vitest';
import { runMigrations } from '../../../packages/db/dist/migrate.js';

/** A migrated database for one test file, which runs next to the others. */
export async function createTestDatabase() {
  const serverUrl = inject('databaseUrl');
  const name = `test_${randomUUID().replaceAll('-', '')}`;
  const server = createDatabase(serverUrl);
  await server.pool.query(`CREATE DATABASE ${name}`);
  await server.close();

  const url = new URL(serverUrl);
  url.pathname = `/${name}`;
  await runMigrations(url.href);
  return { ...createDatabase(url.href), url: url.href };
}
export type TestDatabase = Awaited<ReturnType<typeof createTestDatabase>>;
