import type { BillItem, Money, Tab } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { readDeposits } from '../payments/deposits.js';

const { payments, tabs, ticketItems, tickets } = schema;

type TabRow = typeof tabs.$inferSelect;

/** By tab, with the items in the order they were ordered. */
export async function readBills(tx: Transaction, rows: TabRow[]) {
  const tabIds = rows.map(({ id }) => id);
  const ordered = await tx
    .select({
      tabId: tickets.tabId,
      id: ticketItems.id,
      name: ticketItems.name,
      price: ticketItems.price,
      quantity: ticketItems.quantity,
      note: ticketItems.note,
      hasAllergy: ticketItems.hasAllergy,
      status: ticketItems.status,
      round: tickets.number,
    })
    .from(ticketItems)
    .innerJoin(tickets, eq(tickets.id, ticketItems.ticketId))
    .where(inArray(tickets.tabId, tabIds))
    .orderBy(asc(tickets.number), asc(ticketItems.position));
  const items = Map.groupBy(ordered, (row) => row.tabId);
  const deposits = await readDeposits(
    tx,
    rows.map(({ reservationId }) => reservationId),
  );
  const open = await tx
    .select({ tabId: payments.tabId })
    .from(payments)
    .where(and(inArray(payments.tabId, tabIds), eq(payments.status, 'open')));
  const paying = new Set(open.map(({ tabId }) => tabId));

  return new Map<string, Tab>(
    rows.map((tab) => {
      const money = (amount: number): Money => ({
        amount,
        currency: tab.currency,
      });
      const own = (items.get(tab.id) ?? []).map(({ price, ...item }) => ({
        ...item,
        price: money(price),
      }));
      const total = own
        .filter(isBilled)
        .reduce((sum, item) => sum + item.price.amount * item.quantity, 0);
      const paid = deposits.get(tab.reservationId);
      const deposit = paid ? paid.amount - paid.returnedAmount : 0;
      return [
        tab.id,
        {
          id: tab.id,
          status: tab.status,
          openedAt: tab.openedAt.toISOString(),
          payingSince: tab.payingSince?.toISOString() ?? null,
          items: own,
          total: money(total),
          deposit: deposit > 0 ? money(deposit) : null,
          due: money(Math.max(0, total - deposit)),
          isPayingOnline: paying.has(tab.id),
        },
      ];
    }),
  );
}

export async function readBill(tx: Transaction, tab: TabRow): Promise<Tab> {
  return (await readBills(tx, [tab])).get(tab.id)!;
}

export const isBilled = ({ status }: Pick<BillItem, 'status'>) =>
  status !== 'voided';
