import type { BillItem, Money, Tab } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { asc, eq, inArray } from 'drizzle-orm';

const { tabs, ticketItems, tickets } = schema;

type ItemRow = Omit<BillItem, 'price'> & { price: number };

/** By tab, in the order they were ordered. */
export async function readBillItems(tx: Transaction, tabIds: string[]) {
  const rows = await tx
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
  return Map.groupBy(rows, (row) => row.tabId);
}

export const isBilled = ({ status }: Pick<BillItem, 'status'>) =>
  status !== 'voided';

export const totalOf = (items: ItemRow[]) =>
  items
    .filter(isBilled)
    .reduce((sum, { price, quantity }) => sum + price * quantity, 0);

export function billOf(tab: typeof tabs.$inferSelect, items: ItemRow[]): Tab {
  const money = (amount: number): Money => ({ amount, currency: tab.currency });
  return {
    id: tab.id,
    status: tab.status,
    openedAt: tab.openedAt.toISOString(),
    payingSince: tab.payingSince?.toISOString() ?? null,
    items: items.map((item) => ({ ...item, price: money(item.price) })),
    total: money(totalOf(items)),
  };
}
