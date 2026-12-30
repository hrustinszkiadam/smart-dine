import type { KitchenTicket, TicketStatus } from '@smartdine/contracts';

/** What the server will answer to a press: every change raises the version by one. */
export const moved = (
  ticket: KitchenTicket,
  status: TicketStatus,
): KitchenTicket => ({
  ...ticket,
  status,
  version: ticket.version + 1,
  items: ticket.items.map((item) =>
    item.status === 'voided' ? item : { ...item, status },
  ),
});

/** Replaces the ticket, or puts one that had left back where its age belongs. */
export const withTicket = (
  tickets: readonly KitchenTicket[],
  ticket: KitchenTicket,
) =>
  [...tickets.filter(({ id }) => id !== ticket.id), ticket].toSorted(
    (a, b) =>
      a.orderedAt.localeCompare(b.orderedAt) || a.id.localeCompare(b.id),
  );
