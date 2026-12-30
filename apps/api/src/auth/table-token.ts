import { createHash } from 'node:crypto';
import { type Database, schema, type Tenant, withTenant } from '@smartdine/db';

const { tabs } = schema;

/** The token has too many possible values to guess, so it needs no slow or keyed hash. */
export const hashTableToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export const tableTenant = (token: string): Tenant => ({
  userId: null,
  restaurantId: null,
  tableTokenHash: hashTableToken(token),
});

/** The open bill that the token belongs to. The database shows this phone no other. */
export async function tabOf(db: Database, token: string) {
  const [tab] = await withTenant(db, tableTenant(token), (tx) =>
    tx
      .select({ id: tabs.id, restaurantId: tabs.restaurantId })
      .from(tabs)
      .limit(1),
  );
  return tab;
}
