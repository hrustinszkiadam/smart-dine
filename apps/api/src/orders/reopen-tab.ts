import { schema, type Transaction } from '@smartdine/db';
import { and, eq } from 'drizzle-orm';

const { tabs } = schema;

/** Unlocks the bill after an online payment ended, unless the guests are about to pay the cashier. */
export async function reopenTab(tx: Transaction, tabId: string) {
  await tx
    .update(tabs)
    .set({ status: 'open', payingSince: null })
    .where(
      and(
        eq(tabs.id, tabId),
        eq(tabs.status, 'paying'),
        eq(tabs.paysCashier, false),
      ),
    );
}
