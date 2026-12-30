import { type Database, schema, type Transaction } from '@smartdine/db';
import { and, eq, inArray, isNotNull } from 'drizzle-orm';

const { memberships, restaurants } = schema;

/** Needs the connection's own role. */
export async function deleteDemosOf(
  db: Database | Transaction,
  userId: string,
) {
  const own = db
    .select({ id: memberships.restaurantId })
    .from(memberships)
    .where(eq(memberships.userId, userId));
  await db
    .delete(restaurants)
    .where(
      and(isNotNull(restaurants.demoExpiresAt), inArray(restaurants.id, own)),
    );
}
