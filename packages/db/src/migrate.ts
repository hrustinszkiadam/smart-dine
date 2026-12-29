import { join } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client } from 'pg';

const migrationsFolder = join(import.meta.dirname, '../migrations');
const migrationLockId = 727_274_001;

export async function runMigrations(connectionString: string): Promise<void> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query('SELECT pg_advisory_lock($1)', [migrationLockId]);
    await migrate(drizzle(client), { migrationsFolder });
  } finally {
    // Ending the session releases the lock, even after a failed transaction.
    await client.end();
  }
}

if (import.meta.main) {
  const url =
    process.env['DATABASE_URL_UNPOOLED'] || process.env['DATABASE_URL'];
  if (url) {
    await runMigrations(url);
    console.log('Migrations are up to date.');
  } else {
    console.error(
      'Set DATABASE_URL_UNPOOLED or DATABASE_URL to run migrations.',
    );
    process.exitCode = 1;
  }
}
