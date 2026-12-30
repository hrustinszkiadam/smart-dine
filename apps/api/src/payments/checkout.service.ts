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

interface Purchase {
  /** Returns the open payment. May run again. */
  start: () => Promise<Payment>;
  /** Ends a payment that nobody can make any more, and what waited for it. */
  stop: (paymentId: string) => Promise<unknown>;
  page: Page;
}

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

  /** Whoever comes back to an open payment, or sits at the same table, gets the page that is already there. */
  async open(tenant: Tenant, purchase: Purchase): Promise<Checkout> {
    const { start, stop, page } = purchase;
    const payment = await start();
    if (!payment.stripeSessionId) return this.create(tenant, payment, purchase);

    const session = await this.stripe.findSession(payment.stripeSessionId);
    if (session.status === 'open' && session.url) return { url: session.url };
    if (session.status === 'complete') return { url: page.successUrl };
    await stop(payment.id);
    return this.open(tenant, purchase);
  }

  private async create(
    tenant: Tenant,
    payment: Payment,
    { stop, page }: Purchase,
  ) {
    const { id, amount, currency } = payment;
    let session;
    try {
      session = await this.stripe.createSession({
        ...page,
        paymentId: id,
        amount: { amount, currency },
      });
    } catch (error) {
      await stop(id);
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
