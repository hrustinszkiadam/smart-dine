import type { Transaction } from '@smartdine/db';
import { stayMinutes } from '@smartdine/contracts';
import { sql } from 'drizzle-orm';

export const stay = sql`make_interval(mins => ${stayMinutes})`;

/** The ids of the tables that are free for a whole stay, for each start in the given order. */
export async function readFreeTables(
  tx: Transaction,
  restaurantId: string,
  starts: string[],
): Promise<string[][]> {
  const { rows } = await tx.execute<{ table_ids: string[] }>(
    sql`SELECT free.table_ids
      FROM unnest(${sql.param(starts)}::timestamptz[]) WITH ORDINALITY AS wanted (starts_at, position)
      JOIN free_tables(${restaurantId}, ${sql.param(starts)}::timestamptz[], ${stay}) AS free USING (starts_at)
      ORDER BY wanted.position`,
  );
  return rows.map((row) => row.table_ids);
}
