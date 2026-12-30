import { sql } from 'drizzle-orm';
import type { Database } from './client.js';

export type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

export interface Tenant {
  userId: string | null;
  restaurantId: string | null;
  /** Stands for one open bill, for a phone that opened a table's QR code. */
  tableTokenHash?: string;
}

export function withTenant<T>(
  db: Database,
  { userId, restaurantId, tableTokenHash }: Tenant,
  fn: (tx: Transaction) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SET LOCAL ROLE smartdine_app`);
    await tx.execute(
      sql`SELECT set_config('app.user_id', ${userId ?? ''}, true), set_config('app.restaurant_id', ${restaurantId ?? ''}, true), set_config('app.table_token_hash', ${tableTokenHash ?? ''}, true)`,
    );
    return fn(tx);
  });
}
