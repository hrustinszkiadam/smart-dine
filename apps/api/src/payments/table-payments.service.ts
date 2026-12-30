import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Checkout, Locale, TabStatus } from '@smartdine/contracts';
import {
  type Database,
  schema,
  type Tenant,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import { and, eq, sql } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { ENV, type Env, pageUrl } from '../config/env.js';
import { record } from '../kiosk/audit.js';
import { readBill } from '../orders/bill.js';
import { reopenTab } from '../orders/reopen-tab.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { ownTab } from '../table-sessions/own-tab.js';
import {
  cancelPayment,
  CheckoutService,
  openPayment,
  type Payment,
} from './checkout.service.js';
import { StripeService } from './stripe.service.js';

const { payments, restaurants, tables, tabs } = schema;

const titles: Record<Locale, (restaurant: string, table: string) => string> = {
  en: (restaurant, table) => `${restaurant}, bill of table ${table}`,
  hu: (restaurant, table) => `${restaurant}, ${table}. asztal számlája`,
};

/** Paying a bill on the phone that opened the table's QR code. */
@Injectable()
export class TablePaymentsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly outbox: OutboxService,
    private readonly checkout: CheckoutService,
    private readonly stripe: StripeService,
  ) {}

  async pay(phone: Tenant, token: string, locale: Locale): Promise<Checkout> {
    const { tabId, ...place } = await withTenant(this.db, phone, async (tx) => {
      const tab = await ownTab(tx);
      const [found] = await tx
        .select({ restaurant: restaurants.name, table: tables.label })
        .from(tables)
        .innerJoin(restaurants, eq(restaurants.id, tables.restaurantId))
        .where(eq(tables.id, tab.tableId));
      return { ...found!, tabId: tab.id };
    });
    const page = pageUrl(this.env, locale, `/t/${token}`);
    return this.checkout.open(phone, {
      start: () => this.start(phone),
      stop: (paymentId) => this.stop(phone, tabId, paymentId),
      page: {
        title: titles[locale](place.restaurant, place.table),
        locale,
        successUrl: `${page}?paid`,
        cancelUrl: page,
      },
    });
  }

  /** While the bill is `paying`, nobody can add to it, so the amount stays right. */
  private start(phone: Tenant) {
    return this.outbox.change(phone, async (tx, tell) => {
      const tab = await ownTab(tx, { isLocked: true });
      const { due } = await readBill(tx, tab);
      if (tab.paysCashier || !this.stripe.canTake(due)) {
        throw new CodedException(409, 'NOT_PAYABLE');
      }
      const payment = await openPayment(tx, {
        restaurantId: tab.restaurantId,
        purpose: 'bill',
        tabId: tab.id,
        ...due,
      });
      await tx
        .update(tabs)
        .set({
          status: 'paying',
          payingSince: sql`coalesce(${tabs.payingSince}, now())`,
        })
        .where(eq(tabs.id, tab.id));
      await tell(tab.restaurantId, 'tables.changed');
      return payment;
    });
  }

  /** The guests want to order more, or pay the staff. */
  async giveUp(phone: Tenant) {
    const payment = await withTenant(this.db, phone, async (tx) => {
      const tab = await ownTab(tx);
      refuseClosed(tab);
      return findOpenPayment(tx, tab.id);
    });
    if (!payment) return;
    await this.expire(payment);
    await this.stop(phone, payment.tabId!, payment.id);
  }

  /**
   * No phone can pay the bill until the staff open it again, or the guests could pay twice. It is
   * locked before Stripe is asked, because Stripe's own report may come first and open the bill.
   */
  async cancelForCashier(actor: Actor, tabId: string) {
    const { restaurantId } = actor;
    const payment = await this.outbox.change(actor, async (tx, tell) => {
      const [tab] = await tx
        .select()
        .from(tabs)
        .where(and(eq(tabs.id, tabId), eq(tabs.restaurantId, restaurantId)))
        .for('update');
      if (!tab) throw new NotFoundException();
      refuseClosed(tab);
      await tx
        .update(tabs)
        .set({
          status: 'paying',
          payingSince: tab.payingSince ?? sql`now()`,
          paysCashier: true,
        })
        .where(eq(tabs.id, tabId));
      await tell(restaurantId, 'tables.changed');
      return findOpenPayment(tx, tabId);
    });
    if (!payment) return;
    await this.expire(payment);
    await this.stop(actor, tabId, payment.id);
    await withTenant(this.db, actor, (tx) =>
      record(tx, actor, 'payment.canceled', tabId),
    );
  }

  private async expire({ stripeSessionId }: Payment) {
    if (
      stripeSessionId &&
      !(await this.stripe.expireSession(stripeSessionId))
    ) {
      throw new CodedException(409, 'ALREADY_PAID');
    }
  }

  private stop(tenant: Tenant, tabId: string, paymentId: string) {
    return this.outbox.change(tenant, async (tx, tell) => {
      const [tab] = await tx
        .select({ restaurantId: tabs.restaurantId })
        .from(tabs)
        .where(eq(tabs.id, tabId))
        .for('update');
      if (!(await cancelPayment(tx, paymentId))) return;
      await reopenTab(tx, tabId);
      await tell(tab!.restaurantId, 'tables.changed');
    });
  }
}

function refuseClosed({ status }: { status: TabStatus }) {
  if (status === 'closed') throw new CodedException(409, 'ALREADY_PAID');
}

async function findOpenPayment(tx: Transaction, tabId: string) {
  const [open] = await tx
    .select()
    .from(payments)
    .where(and(eq(payments.tabId, tabId), eq(payments.status, 'open')));
  return open;
}
