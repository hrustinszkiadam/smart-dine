import type { Transaction } from '@smartdine/db';
import { sql } from 'drizzle-orm';

/** Waits until no other transaction holds this name. The end of the transaction gives it back. */
export async function lock(tx: Transaction, name: string) {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${name}, 0))`,
  );
}

/** Nobody else can book or occupy the table until the transaction ends. */
export async function lockTable(tx: Transaction, tableId: string) {
  await lock(tx, `table:${tableId}`);
  await tx.execute(sql`SELECT expire_holds(${tableId})`);
}
