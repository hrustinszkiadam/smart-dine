import { drizzle } from 'drizzle-orm/node-postgres';
import { Client } from 'pg';
import { insertRestaurant } from './seed/insert.js';
import { seedRestaurants } from './seed/restaurants.js';

/** Adds the restaurants whose slug doesn't exist yet and returns those slugs. Existing ones are never changed. */
export async function runSeed(connectionString: string): Promise<string[]> {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const db = drizzle(client);
    const added: string[] = [];
    for (const content of seedRestaurants) {
      const id = await db.transaction((tx) =>
        insertRestaurant(tx, content, { isPublished: true }),
      );
      if (id) added.push(content.slug);
    }
    return added;
  } finally {
    await client.end();
  }
}

if (import.meta.main) {
  const url =
    process.env['DATABASE_URL_UNPOOLED'] || process.env['DATABASE_URL'];
  if (url) {
    const added = await runSeed(url);
    console.log(`Restaurants added: ${added.join(', ') || 'none'}.`);
  } else {
    console.error(
      'Set DATABASE_URL_UNPOOLED or DATABASE_URL to seed the database.',
    );
    process.exitCode = 1;
  }
}
