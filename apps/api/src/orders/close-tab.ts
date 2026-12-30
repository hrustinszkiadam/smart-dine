import type { PaymentMethod } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { eq, sql } from 'drizzle-orm';

const { reservations, tabs } = schema;

/** The caller must hold the tab. */
export async function closeTab(
  tx: Transaction,
  { id, reservationId }: typeof tabs.$inferSelect,
  paidWith: PaymentMethod | null,
) {
  await tx
    .update(tabs)
    .set({
      status: 'closed',
      paidWith,
      payingSince: null,
      closedAt: sql`now()`,
    })
    .where(eq(tabs.id, id));
  await tx
    .update(reservations)
    .set({ status: 'completed' })
    .where(eq(reservations.id, reservationId));
}
