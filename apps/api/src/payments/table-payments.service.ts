import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Checkout, Locale } from '@smartdine/contracts';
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
import { OutboxService } from '../outbox/outbox.service.js';
import { ownTab } from '../table-sessions/own-tab.js';
import {
  cancelPayment,
  CheckoutService,
  openPayment,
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
      stop: (paymentId) => this.stop(phone, tabId, paymentId, reopen),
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
    const tab = await withTenant(this.db, phone, (tx) => ownTab(tx));
    await this.cancel(phone, tab.id, reopen);
  }

  /**
   * The bill stays `paying`, and no phone can pay it until the staff open it again. Otherwise the
   * guests could pay twice.
   */
  async cancelForCashier(actor: Actor, tabId: string) {
    await this.cancel(actor, tabId, async (tx) => {
      await tx
        .update(tabs)
        .set({ paysCashier: true })
        .where(eq(tabs.id, tabId));
      await record(tx, actor, 'payment.canceled', tabId);
    });
  }

  private async cancel(
    tenant: Tenant,
    tabId: string,
    then: (tx: Transaction, tabId: string) => Promise<void>,
  ) {
    const payment = await withTenant(this.db, tenant, async (tx) => {
      const inRestaurant = tenant.restaurantId
        ? eq(tabs.restaurantId, tenant.restaurantId)
        : undefined;
      const [tab] = await tx
        .select({ status: tabs.status })
        .from(tabs)
        .where(and(eq(tabs.id, tabId), inRestaurant));
      if (!tab) throw new NotFoundException();
      if (tab.status === 'closed') {
        throw new CodedException(409, 'ALREADY_PAID');
      }
      const [open] = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.tabId, tabId), eq(payments.status, 'open')));
      return open;
    });
    if (!payment) return;
    if (
      payment.stripeSessionId &&
      !(await this.stripe.expireSession(payment.stripeSessionId))
    ) {
      throw new CodedException(409, 'ALREADY_PAID');
    }
    await this.stop(tenant, tabId, payment.id, then);
  }

  private stop(
    tenant: Tenant,
    tabId: string,
    paymentId: string,
    then: (tx: Transaction, tabId: string) => Promise<void>,
  ) {
    return this.outbox.change(tenant, async (tx, tell) => {
      const [tab] = await tx
        .select({ restaurantId: tabs.restaurantId })
        .from(tabs)
        .where(eq(tabs.id, tabId))
        .for('update');
      if (!(await cancelPayment(tx, paymentId))) return;
      await then(tx, tabId);
      await tell(tab!.restaurantId, 'tables.changed');
    });
  }
}

async function reopen(tx: Transaction, tabId: string) {
  await tx
    .update(tabs)
    .set({ status: 'open', payingSince: null })
    .where(eq(tabs.id, tabId));
}
