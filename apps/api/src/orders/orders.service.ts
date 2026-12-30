import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type Kitchen,
  type NewOrder,
  type PlacedOrder,
  statusesBefore,
  type TabChange,
  type TabClose,
  tabTransitions,
  type TicketMove,
  type TicketStatus,
  type TicketVersion,
  ticketItemTransitions,
  unusedDeposit,
} from '@smartdine/contracts';
import {
  type Database,
  schema,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import { and, asc, eq, exists, inArray, max, ne, sql } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { once } from '../common/once.js';
import { record } from '../kiosk/audit.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { isBilled, readBill } from './bill.js';
import { closeTab } from './close-tab.js';
import { insertRound } from './round.js';

const { restaurants, tables, tabs, ticketItems, tickets } = schema;

@Injectable()
export class OrdersService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly outbox: OutboxService,
  ) {}

  kitchen(actor: Actor) {
    const { restaurantId } = actor;
    return withTenant(this.db, actor, async (tx): Promise<Kitchen> => {
      const [restaurant] = await tx
        .select()
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId));
      const unfinished = tx
        .select({ id: ticketItems.id })
        .from(ticketItems)
        .where(
          and(
            eq(ticketItems.ticketId, tickets.id),
            inArray(ticketItems.status, ['queued', 'preparing', 'ready']),
          ),
        );
      const waiting = await tx
        .select({
          id: tickets.id,
          table: tables.label,
          round: tickets.number,
          version: tickets.version,
          orderedAt: tickets.createdAt,
        })
        .from(tickets)
        .innerJoin(tabs, eq(tabs.id, tickets.tabId))
        .innerJoin(tables, eq(tables.id, tabs.tableId))
        .where(and(eq(tickets.restaurantId, restaurantId), exists(unfinished)))
        .orderBy(asc(tickets.createdAt), asc(tickets.id));
      const rows = await tx
        .select()
        .from(ticketItems)
        .where(
          inArray(
            ticketItems.ticketId,
            waiting.map(({ id }) => id),
          ),
        )
        .orderBy(asc(ticketItems.position));
      const items = Map.groupBy(rows, (row) => row.ticketId);
      const [last] = await tx
        .select({ orderedAt: max(tickets.createdAt) })
        .from(tickets)
        .where(eq(tickets.restaurantId, restaurantId));

      return {
        restaurant: restaurant!,
        tickets: waiting.flatMap((ticket) => {
          const own = items.get(ticket.id)!;
          // Its last item can be cancelled between the two queries
          const billed = own.find(isBilled);
          if (!billed) return [];
          return {
            ...ticket,
            orderedAt: ticket.orderedAt.toISOString(),
            status: billed.status as TicketStatus,
            items: own,
          };
        }),
        lastOrderAt: last?.orderedAt?.toISOString() ?? null,
      };
    });
  }

  place(actor: Actor, key: string, order: NewOrder) {
    const { restaurantId, userId } = actor;
    const request = { restaurantId, ...order };
    return this.outbox.change(actor, (tx, tell) =>
      once(tx, { userId, key, request }, async (): Promise<PlacedOrder> => {
        const tab = await lockTab(tx, actor, order.tabId);
        if (tab.status !== 'open') {
          throw new CodedException(409, 'WRONG_STATUS');
        }
        const placed = await insertRound(tx, tab, order.items, {
          source: 'staff',
        });
        await record(tx, actor, 'order.placed', placed.ticketId);
        await tell(restaurantId, 'tickets.changed');
        return placed;
      }),
    );
  }

  moveTicket(actor: Actor, ticketId: string, { status, version }: TicketMove) {
    const { restaurantId } = actor;
    return this.outbox.change(
      actor,
      async (tx, tell): Promise<TicketVersion> => {
        const ticket = await lockTicket(tx, actor, ticketId);
        if (ticket.version !== version) {
          throw new CodedException(409, 'OUTDATED');
        }
        const [current] = await tx
          .selectDistinct({ status: ticketItems.status })
          .from(ticketItems)
          .where(
            and(
              eq(ticketItems.ticketId, ticketId),
              ne(ticketItems.status, 'voided'),
            ),
          );
        if (
          !current ||
          !ticketItemTransitions[current.status].includes(status)
        ) {
          throw new CodedException(409, 'WRONG_STATUS');
        }
        await tx
          .update(ticketItems)
          .set({ status })
          .where(
            and(
              eq(ticketItems.ticketId, ticketId),
              eq(ticketItems.status, current.status),
            ),
          );
        await record(tx, actor, 'ticket.moved', ticketId, {
          from: current.status,
          to: status,
        });
        await tell(restaurantId, 'tickets.changed');
        return nextVersion(tx, ticketId);
      },
    );
  }

  async voidItem(actor: Actor, itemId: string) {
    const { restaurantId } = actor;
    await this.outbox.change(actor, async (tx, tell) => {
      const [item] = await tx
        .select({ ticketId: ticketItems.ticketId, tabId: tickets.tabId })
        .from(ticketItems)
        .innerJoin(tickets, eq(tickets.id, ticketItems.ticketId))
        .where(
          and(
            eq(ticketItems.id, itemId),
            eq(ticketItems.restaurantId, restaurantId),
          ),
        );
      if (!item) throw new NotFoundException();
      const tab = await lockTab(tx, actor, item.tabId);
      await lockTicket(tx, actor, item.ticketId);
      const voided =
        tab.status === 'open'
          ? await tx
              .update(ticketItems)
              .set({ status: 'voided' })
              .where(
                and(
                  eq(ticketItems.id, itemId),
                  inArray(
                    ticketItems.status,
                    statusesBefore(ticketItemTransitions, 'voided'),
                  ),
                ),
              )
              .returning({ id: ticketItems.id })
          : [];
      if (voided.length === 0) throw new CodedException(409, 'WRONG_STATUS');
      await nextVersion(tx, item.ticketId);
      await record(tx, actor, 'item.voided', itemId);
      await tell(restaurantId, 'tickets.changed');
    });
  }

  async changeTab(actor: Actor, tabId: string, { status }: TabChange) {
    await this.outbox.change(actor, async (tx, tell) => {
      const tab = await lockTab(tx, actor, tabId);
      if (!tabTransitions[tab.status].includes(status)) {
        throw new CodedException(409, 'WRONG_STATUS');
      }
      const { isPayingOnline } = await readBill(tx, tab);
      if (isPayingOnline) throw new CodedException(409, 'PAYING_ONLINE');
      await tx
        .update(tabs)
        .set({
          status,
          payingSince: status === 'paying' ? sql`now()` : null,
          paysCashier: false,
        })
        .where(eq(tabs.id, tabId));
      await record(tx, actor, 'tab.changed', tabId, {
        from: tab.status,
        to: status,
      });
      await tell(actor.restaurantId, 'tables.changed');
    });
  }

  async closeTab(actor: Actor, tabId: string, { paidWith, total }: TabClose) {
    await this.outbox.change(actor, async (tx, tell) => {
      const tab = await lockTab(tx, actor, tabId);
      if (!tabTransitions[tab.status].includes('closed')) {
        throw new CodedException(409, 'WRONG_STATUS');
      }
      const bill = await readBill(tx, tab);
      if (bill.isPayingOnline) throw new CodedException(409, 'PAYING_ONLINE');
      const needsPayment = bill.due.amount > 0;
      if (bill.total.amount !== total || needsPayment !== Boolean(paidWith)) {
        throw new CodedException(409, 'OUTDATED');
      }
      // The deposit was paid online, and here it covers everything
      await closeTab(tx, tab, paidWith ?? (total > 0 ? 'online' : null));
      const unused = unusedDeposit(total, bill.deposit?.amount ?? 0);
      await tx.execute(
        sql`SELECT return_deposit(${tab.reservationId}, ${unused})`,
      );
      await record(tx, actor, 'tab.closed', tabId, {
        paidWith,
        total,
        currency: tab.currency,
      });
      await tell(actor.restaurantId, 'tables.changed');
    });
  }
}

/** Everything that changes a bill holds its tab, so its total can't change while it is being paid. */
async function lockTab(tx: Transaction, { restaurantId }: Actor, id: string) {
  const [tab] = await tx
    .select()
    .from(tabs)
    .where(and(eq(tabs.id, id), eq(tabs.restaurantId, restaurantId)))
    .for('update');
  if (!tab) throw new NotFoundException();
  return tab;
}

async function lockTicket(
  tx: Transaction,
  { restaurantId }: Actor,
  id: string,
) {
  const [ticket] = await tx
    .select({ version: tickets.version })
    .from(tickets)
    .where(and(eq(tickets.id, id), eq(tickets.restaurantId, restaurantId)))
    .for('update');
  if (!ticket) throw new NotFoundException();
  return ticket;
}

async function nextVersion(tx: Transaction, ticketId: string) {
  const [ticket] = await tx
    .update(tickets)
    .set({ version: sql`${tickets.version} + 1` })
    .where(eq(tickets.id, ticketId))
    .returning({ version: tickets.version });
  return ticket!;
}
