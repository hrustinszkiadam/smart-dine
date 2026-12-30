import { Inject, Injectable } from '@nestjs/common';
import type { Checkout } from '@smartdine/contracts';
import {
  type Database,
  schema,
  type Tenant,
  type Transaction,
  withTenant,
} from '@smartdine/db';
import { and, eq } from 'drizzle-orm';
import { CodedException } from '../common/coded.exception.js';
import { DATABASE } from '../common/database.module.js';
import { type NewSession, StripeService } from './stripe.service.js';

const { payments } = schema;

export type Payment = typeof payments.$inferSelect;
type Page = Omit<NewSession, 'paymentId' | 'amount'>;

/**
 * Opens Stripe's page for a payment. Stripe is only asked between two transactions, so no lock
 * waits for it.
 */
@Injectable()
export class CheckoutService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly stripe: StripeService,
  ) {}

  /**
   * `start` returns the open payment, and may run twice. Whoever comes back to an open payment, or
   * sits at the same table, gets the page that is already there.
   */
  async open(
    tenant: Tenant,
    start: () => Promise<Payment>,
    page: Page,
  ): Promise<Checkout> {
    const payment = await start();
    if (!payment.stripeSessionId) return this.create(tenant, payment, page);

    const session = await this.stripe.findSession(payment.stripeSessionId);
    if (session.status === 'open' && session.url) return { url: session.url };
    if (session.status === 'complete') return { url: page.successUrl };
    await this.giveUp(tenant, payment.id);
    return this.create(tenant, await start(), page);
  }

  private async create(tenant: Tenant, payment: Payment, page: Page) {
    const { id, amount, currency } = payment;
    let session;
    try {
      session = await this.stripe.createSession({
        ...page,
        paymentId: id,
        amount: { amount, currency },
      });
    } catch (error) {
      await this.giveUp(tenant, id);
      throw error;
    }
    const { id: stripeSessionId, url } = session;
    const [saved] = await withTenant(this.db, tenant, (tx) =>
      tx
        .update(payments)
        .set({ stripeSessionId })
        .where(and(eq(payments.id, id), eq(payments.status, 'open')))
        .returning({ id: payments.id }),
    );
    if (!saved) {
      // Someone gave the payment up meanwhile
      await this.stripe.expireSession(stripeSessionId);
      throw new CodedException(409, 'WRONG_STATUS');
    }
    return { url };
  }

  private giveUp(tenant: Tenant, id: string) {
    return withTenant(this.db, tenant, (tx) => cancelPayment(tx, id));
  }
}

/** False if the payment wasn't open any more. */
export async function cancelPayment(tx: Transaction, id: string) {
  const canceled = await tx
    .update(payments)
    .set({ status: 'canceled' })
    .where(and(eq(payments.id, id), eq(payments.status, 'open')))
    .returning({ id: payments.id });
  return canceled.length > 0;
}

type Subject = Pick<
  Payment,
  'restaurantId' | 'purpose' | 'amount' | 'currency'
> &
  ({ reservationId: string } | { tabId: string });

/** The caller must hold the reservation or the tab. */
export async function openPayment(
  tx: Transaction,
  subject: Subject,
): Promise<Payment> {
  const [current] = await tx
    .select()
    .from(payments)
    .where(
      and(
        'tabId' in subject
          ? eq(payments.tabId, subject.tabId)
          : eq(payments.reservationId, subject.reservationId),
        eq(payments.status, 'open'),
      ),
    );
  if (current?.stripeSessionId) return current;
  // Its session was never saved, so nobody can have its page
  if (current) await cancelPayment(tx, current.id);
  const [added] = await tx.insert(payments).values(subject).returning();
  return added!;
}
