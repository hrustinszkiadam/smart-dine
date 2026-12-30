import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { reservationTransitions, statusesBefore } from '@smartdine/contracts';
import { type Database, schema, type Transaction } from '@smartdine/db';
import { and, eq, gt, inArray, lt, sql } from 'drizzle-orm';
import type Stripe from 'stripe';
import { z } from 'zod';
import { violates } from '../common/database-errors.js';
import { DATABASE } from '../common/database.module.js';
import { describeError } from '../common/describe-error.js';
import { lockTable } from '../common/table-lock.js';
import { tellConfirmed } from '../bookings/confirmed.js';
import { readBill } from '../orders/bill.js';
import { closeTab } from '../orders/close-tab.js';
import { OutboxService, tellIn } from '../outbox/outbox.service.js';
import { cancelPayment, type Payment } from './checkout.service.js';
import { StripeService } from './stripe.service.js';

const { payments, reservations, stripeEvents, tabs } = schema;

type Session = Stripe.Checkout.Session;

/**
 * Applies what Stripe reports. There is no user behind it, so it uses the connection's own role,
 * after checking Stripe's signature.
 */
@Injectable()
export class SettlementService implements OnModuleInit {
  private readonly logger = new Logger(SettlementService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly outbox: OutboxService,
    private readonly stripe: StripeService,
  ) {}

  onModuleInit() {
    this.outbox.on('payment.returned', ({ data }) =>
      this.returnMoney(data.paymentId!),
    );
  }

  /** The event's id is saved with the change, so a repeated event does nothing. */
  async handle({ id, type, data }: Stripe.Event) {
    if (
      type !== 'checkout.session.completed' &&
      type !== 'checkout.session.expired'
    ) {
      return;
    }
    await this.db.transaction(async (tx) => {
      const added = await tx
        .insert(stripeEvents)
        .values({ id })
        .onConflictDoNothing()
        .returning({ id: stripeEvents.id });
      if (added.length > 0) await this.apply(tx, data.object);
    });
    this.outbox.processSoon();
  }

  /** Asks Stripe about payments whose event never came, so that no bill stays locked. */
  async catchUp() {
    if (!this.stripe.isOn) return;
    const forgotten = await this.db
      .select()
      .from(payments)
      .where(
        and(
          eq(payments.status, 'open'),
          lt(payments.createdAt, sql`now() - interval '45 minutes'`),
        ),
      );
    for (const payment of forgotten) {
      try {
        const session =
          payment.stripeSessionId &&
          (await this.stripe.findSession(payment.stripeSessionId));
        await this.db.transaction((tx) =>
          session ? this.apply(tx, session) : this.giveUp(tx, payment.id),
        );
      } catch (error) {
        this.logger.error(
          `Payment ${payment.id} is still open`,
          describeError(error),
        );
      }
    }
  }

  private async apply(tx: Transaction, session: Session) {
    // The same Stripe account may also serve a developer's machine, whose payments aren't here
    const { data: paymentId } = z.uuid().safeParse(session.metadata?.paymentId);
    if (!paymentId) return;
    if (session.status === 'expired') return this.giveUp(tx, paymentId);
    if (session.payment_status !== 'paid') return;

    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId));
    if (!payment) return;
    const { payment_intent: intent } = session;
    const stripePaymentId = typeof intent === 'string' ? intent : intent!.id;
    await (payment.purpose === 'deposit'
      ? this.settleDeposit(tx, payment, stripePaymentId)
      : this.settleBill(tx, payment, stripePaymentId));
  }

  /** Confirms the reservation, or sends the money back if the table is gone. */
  private async settleDeposit(
    tx: Transaction,
    payment: Payment,
    stripePaymentId: string,
  ) {
    const tell = tellIn(tx);
    const reservationId = payment.reservationId!;
    const [reservation] = await tx
      .select()
      .from(reservations)
      .where(eq(reservations.id, reservationId));
    await lockTable(tx, reservation!.tableId);
    if (!(await markPaid(tx, payment.id, stripePaymentId))) return;

    const confirmed = await confirmPaid(tx, reservationId);
    if (confirmed) return tellConfirmed(tx, tell, confirmed);
    await this.sendBack(tx, payment);
    await tell(payment.restaurantId, 'reservation.lost', {
      reservationId,
      paymentId: payment.id,
    });
  }

  private async settleBill(
    tx: Transaction,
    payment: Payment,
    stripePaymentId: string,
  ) {
    const [tab] = await tx
      .select()
      .from(tabs)
      .where(eq(tabs.id, payment.tabId!))
      .for('update');
    if (!(await markPaid(tx, payment.id, stripePaymentId))) return;

    const { due } = await readBill(tx, tab!);
    if (tab!.status === 'closed' || due.amount !== payment.amount) {
      return this.sendBack(tx, payment);
    }
    await closeTab(tx, tab!, 'online');
    await tellIn(tx)(payment.restaurantId, 'tables.changed');
  }

  private async giveUp(tx: Transaction, paymentId: string) {
    const [payment] = await tx
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId));
    if (!payment) return;
    if (payment.tabId) {
      await tx
        .select({ id: tabs.id })
        .from(tabs)
        .where(eq(tabs.id, payment.tabId))
        .for('update');
    }
    if (!(await cancelPayment(tx, paymentId)) || !payment.tabId) return;
    await tx
      .update(tabs)
      .set({ status: 'open', payingSince: null })
      .where(and(eq(tabs.id, payment.tabId), eq(tabs.status, 'paying')));
    await tellIn(tx)(payment.restaurantId, 'tables.changed');
  }

  private async sendBack(
    tx: Transaction,
    { id, amount, restaurantId }: Payment,
  ) {
    await tx
      .update(payments)
      .set({ returnedAmount: amount })
      .where(eq(payments.id, id));
    await tellIn(tx)(restaurantId, 'payment.returned', { paymentId: id });
  }

  private async returnMoney(paymentId: string) {
    const [payment] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId));
    if (!payment?.returnedAmount || payment.returnedAt) return;
    await this.stripe.returnMoney(paymentId, {
      stripePaymentId: payment.stripePaymentId!,
      amount: payment.returnedAmount,
    });
    await this.db
      .update(payments)
      .set({ returnedAt: sql`now()` })
      .where(eq(payments.id, paymentId));
  }
}

/** Also counts a payment that was given up here but went through at Stripe. False if it is known. */
async function markPaid(tx: Transaction, id: string, stripePaymentId: string) {
  const marked = await tx
    .update(payments)
    .set({ status: 'paid', paidAt: sql`now()`, stripePaymentId })
    .where(
      and(eq(payments.id, id), inArray(payments.status, ['open', 'canceled'])),
    )
    .returning({ id: payments.id });
  return marked.length > 0;
}

async function confirmPaid(tx: Transaction, id: string) {
  try {
    // A savepoint, because the constraint may refuse it and the payment must still be saved
    return await tx.transaction(async (inner) => {
      const [confirmed] = await inner
        .update(reservations)
        .set({
          status: 'confirmed',
          holdExpiresAt: null,
          confirmedAt: sql`now()`,
        })
        .where(
          and(
            eq(reservations.id, id),
            inArray(
              reservations.status,
              statusesBefore(reservationTransitions, 'confirmed'),
            ),
            gt(reservations.startsAt, sql`now()`),
          ),
        )
        .returning();
      return confirmed;
    });
  } catch (error) {
    if (violates(error, 'reservations_no_overlap')) return undefined;
    throw error;
  }
}
