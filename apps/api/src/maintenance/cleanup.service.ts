import { Inject, Injectable } from '@nestjs/common';
import { type Database, schema } from '@smartdine/db';
import {
  and,
  eq,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  notExists,
  or,
  sql,
} from 'drizzle-orm';
import { DATABASE } from '../common/database.module.js';

const {
  idempotencyKeys,
  outbox,
  payments,
  reservations,
  sessions,
  stripeEvents,
  tabs,
  ticketItems,
  tickets,
  users,
  verifications,
  waitlistEntries,
} = schema;

const daysAgo = (days: number) => sql`now() - make_interval(days => ${days})`;

/** Uses the connection's own role, because it covers every restaurant and account. */
@Injectable()
export class CleanupService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  async run() {
    // Waiting for a guest who is booking could end in a deadlock
    const outdated = this.db
      .select({ id: reservations.id })
      .from(reservations)
      .where(
        and(
          eq(reservations.status, 'held'),
          lt(reservations.holdExpiresAt, sql`now()`),
        ),
      )
      .for('update', { skipLocked: true });
    await this.db
      .update(reservations)
      .set({ status: 'expired', holdExpiresAt: null })
      .where(inArray(reservations.id, outdated));
    // Until then, a payment that was given up here may still go through at Stripe
    await this.db
      .delete(payments)
      .where(
        and(
          eq(payments.status, 'canceled'),
          lt(payments.createdAt, daysAgo(2)),
        ),
      );
    await this.db
      .delete(waitlistEntries)
      .where(lt(waitlistEntries.startsUntil, daysAgo(1)));
    await this.db
      .delete(reservations)
      .where(
        and(
          inArray(reservations.status, ['expired', 'cancelled']),
          isNull(reservations.confirmedAt),
          lt(reservations.createdAt, daysAgo(1)),
          notExists(
            this.db
              .select({ id: payments.id })
              .from(payments)
              .where(eq(payments.reservationId, reservations.id)),
          ),
          notExists(
            this.db
              .select({ id: waitlistEntries.id })
              .from(waitlistEntries)
              .where(eq(waitlistEntries.offeredReservationId, reservations.id)),
          ),
        ),
      );
    // The privacy page promises these 30 days
    await this.db
      .update(reservations)
      .set({ guestName: null, guestEmail: null, guestPhone: null, note: null })
      .where(
        and(
          isNotNull(reservations.guestName),
          lt(reservations.endsAt, daysAgo(30)),
        ),
      );
    await this.db
      .update(ticketItems)
      .set({ note: '', hasAllergy: false })
      .where(
        and(
          or(ne(ticketItems.note, ''), ticketItems.hasAllergy),
          inArray(
            ticketItems.ticketId,
            this.db
              .select({ id: tickets.id })
              .from(tickets)
              .innerJoin(tabs, eq(tabs.id, tickets.tabId))
              .innerJoin(reservations, eq(reservations.id, tabs.reservationId))
              .where(lt(reservations.endsAt, daysAgo(30))),
          ),
        ),
      );
    await this.db
      .delete(idempotencyKeys)
      .where(lt(idempotencyKeys.createdAt, daysAgo(1)));
    // Stripe gives up repeating an event after a few days
    await this.db
      .delete(stripeEvents)
      .where(lt(stripeEvents.createdAt, daysAgo(30)));
    await this.db.delete(outbox).where(lt(outbox.processedAt, daysAgo(1)));
    await this.db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`));
    await this.db
      .delete(verifications)
      .where(lt(verifications.expiresAt, sql`now()`));
    await this.deleteLostGuests();
  }

  /** Nobody can sign in to an anonymous user again once its session has ended. */
  private async deleteLostGuests() {
    await this.db.delete(users).where(
      and(
        eq(users.isAnonymous, true),
        lt(users.createdAt, daysAgo(1)),
        notExists(
          this.db
            .select({ id: sessions.id })
            .from(sessions)
            .where(eq(sessions.userId, users.id)),
        ),
        // Deleting a user cancels their reservations, and these guests are still coming
        notExists(
          this.db
            .select({ id: reservations.id })
            .from(reservations)
            .where(
              and(
                eq(reservations.userId, users.id),
                inArray(reservations.status, ['held', 'confirmed', 'seated']),
                gt(reservations.endsAt, sql`now()`),
              ),
            ),
        ),
        notExists(
          this.db
            .select({ id: waitlistEntries.id })
            .from(waitlistEntries)
            .where(
              and(
                eq(waitlistEntries.userId, users.id),
                inArray(waitlistEntries.status, ['waiting', 'offered']),
              ),
            ),
        ),
      ),
    );
  }
}
