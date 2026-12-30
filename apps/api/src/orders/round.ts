import type { NewOrder, PlacedOrder, TicketSource } from '@smartdine/contracts';
import { schema, type Transaction } from '@smartdine/db';
import { and, eq, inArray, max } from 'drizzle-orm';
import { CodedException } from '../common/coded.exception.js';
import { violates } from '../common/database-errors.js';

const { menuItems, tabs, ticketItems, tickets } = schema;

/** Adds a round at the menu's own prices. The caller must hold the tab. */
export async function insertRound(
  tx: Transaction,
  {
    id: tabId,
    restaurantId,
  }: Pick<typeof tabs.$inferSelect, 'id' | 'restaurantId'>,
  items: NewOrder['items'],
  origin: { source: TicketSource; requestId?: string },
): Promise<PlacedOrder> {
  const dishes = await tx
    .select()
    .from(menuItems)
    .where(
      and(
        eq(menuItems.restaurantId, restaurantId),
        eq(menuItems.isAvailable, true),
        inArray(
          menuItems.id,
          items.map((item) => item.menuItemId),
        ),
      ),
    );
  const [previous] = await tx
    .select({ round: max(tickets.number) })
    .from(tickets)
    .where(eq(tickets.tabId, tabId));
  const round = (previous?.round ?? 0) + 1;
  const [ticket] = await tx
    .insert(tickets)
    .values({ restaurantId, tabId, number: round, ...origin })
    .returning({ id: tickets.id });
  const ticketId = ticket!.id;
  const rows = items.map((item, position) => {
    const dish = dishes.find(({ id }) => id === item.menuItemId);
    if (!dish) throw new CodedException(409, 'ITEM_UNAVAILABLE');
    const { name, price } = dish;
    return { ...item, restaurantId, ticketId, position, name, price };
  });
  try {
    await tx.insert(ticketItems).values(rows);
  } catch (error) {
    // The owner has just removed the dish
    if (violates(error, 'ticket_items_menu_item_fk')) {
      throw new CodedException(409, 'ITEM_UNAVAILABLE');
    }
    throw error;
  }
  return { ticketId, round };
}
