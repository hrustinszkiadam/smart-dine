import { schema, type Transaction } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import { lock } from '../common/table-lock.js';

const { restaurants } = schema;

/** Two owners change a restaurant one after the other. Its public page then counts as updated. */
export async function startEditing(tx: Transaction, restaurantId: string) {
  await lock(tx, `settings:${restaurantId}`);
  const [restaurant] = await tx
    .update(restaurants)
    .set({ updatedAt: new Date() })
    .where(eq(restaurants.id, restaurantId))
    .returning();
  return restaurant!;
}
