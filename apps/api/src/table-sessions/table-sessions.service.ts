import { randomBytes } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  GuestOrder,
  NewTableSession,
  PlacedOrder,
  TableSession,
  TableToken,
} from '@smartdine/contracts';
import { type Database, schema, type Tenant, withTenant } from '@smartdine/db';
import { and, eq } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { hashTableToken } from '../auth/table-token.js';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { record } from '../kiosk/audit.js';
import { readBill } from '../orders/bill.js';
import { insertRound } from '../orders/round.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { StripeService } from '../payments/stripe.service.js';
import { RestaurantsService } from '../restaurants/restaurants.service.js';
import { ownTab } from './own-tab.js';

const { restaurants, tables, tableSessions, tabs, tickets } = schema;

@Injectable()
export class TableSessionsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly outbox: OutboxService,
    private readonly menus: RestaurantsService,
    private readonly stripe: StripeService,
  ) {}

  create(actor: Actor, { tabId }: NewTableSession): Promise<TableToken> {
    const { restaurantId } = actor;
    return withTenant(this.db, actor, async (tx) => {
      const [tab] = await tx
        .select({ status: tabs.status })
        .from(tabs)
        .where(and(eq(tabs.id, tabId), eq(tabs.restaurantId, restaurantId)));
      if (!tab) throw new NotFoundException();
      if (tab.status === 'closed')
        throw new CodedException(409, 'WRONG_STATUS');
      const token = randomBytes(24).toString('base64url');
      await tx
        .insert(tableSessions)
        .values({ restaurantId, tabId, tokenHash: hashTableToken(token) });
      await record(tx, actor, 'table_code.created', tabId);
      return { token };
    });
  }

  read(phone: Tenant) {
    return withTenant(this.db, phone, async (tx): Promise<TableSession> => {
      const tab = await ownTab(tx);
      const [place] = await tx
        .select({ restaurant: restaurants, table: tables.label })
        .from(tables)
        .innerJoin(restaurants, eq(restaurants.id, tables.restaurantId))
        .where(eq(tables.id, tab.tableId));
      const bill = await readBill(tx, tab);
      return {
        ...place!,
        tab: bill,
        canPayOnline: !tab.paysCashier && this.stripe.canTake(bill.due),
      };
    });
  }

  async menu(phone: Tenant) {
    const { restaurantId } = await withTenant(this.db, phone, ownTab);
    return this.menus.menu(phone, restaurantId);
  }

  /** A repeated request gets the first answer again. */
  order(phone: Tenant, requestId: string, { items }: GuestOrder) {
    return this.outbox.change(phone, async (tx, tell): Promise<PlacedOrder> => {
      const tab = await ownTab(tx, { isLocked: true });
      const [first] = await tx
        .select({ ticketId: tickets.id, round: tickets.number })
        .from(tickets)
        .where(
          and(eq(tickets.tabId, tab.id), eq(tickets.requestId, requestId)),
        );
      if (first) return first;
      if (tab.status !== 'open') throw new CodedException(409, 'WRONG_STATUS');
      const placed = await insertRound(tx, tab, items, {
        source: 'guest',
        requestId,
      });
      await tell(tab.restaurantId, 'tickets.changed');
      return placed;
    });
  }
}
