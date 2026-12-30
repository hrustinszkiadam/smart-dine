import type {
  Currency,
  PaymentPurpose,
  PaymentStatus,
} from '@smartdine/contracts';
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  pgPolicy,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { reservations } from './bookings.js';
import { appRole, createdAt, id, moment, updatedAt } from './columns.js';
import { restaurantId } from './restaurants.js';
import { tabs } from './service.js';

const isOwnReservation = sql`reservation_id IN (SELECT id FROM reservations WHERE user_id = (SELECT app_user_id()))`;
const isGuestTab = sql`tab_id = (SELECT app_tab_id())`;
const isMember = sql`restaurant_id = (SELECT app_restaurant_id())`;

/**
 * One row for each Stripe Checkout session. Requests can only start a payment or give it up:
 * only what Stripe reports makes it `paid`.
 */
export const payments = pgTable(
  'payments',
  {
    id: id(),
    restaurantId: restaurantId(),
    purpose: text().$type<PaymentPurpose>().notNull(),
    /** Only for a deposit. */
    reservationId: uuid('reservation_id'),
    /** Only for a bill. */
    tabId: uuid('tab_id'),
    status: text().$type<PaymentStatus>().notNull().default('open'),
    amount: integer().notNull(),
    currency: text().$type<Currency>().notNull(),
    /** What the guest gets back. Decided once, and then sent to Stripe. */
    returnedAmount: integer('returned_amount').notNull().default(0),
    /** When Stripe accepted the refund. */
    returnedAt: moment('returned_at'),
    stripeSessionId: text('stripe_session_id').unique(),
    stripePaymentId: text('stripe_payment_id'),
    paidAt: moment('paid_at'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('payments_one_open_per_tab')
      .on(table.tabId)
      .where(sql`${table.status} = 'open'`),
    uniqueIndex('payments_one_open_per_reservation')
      .on(table.reservationId)
      .where(sql`${table.status} = 'open'`),
    index('payments_reservation_idx').on(table.reservationId),
    index('payments_tab_idx').on(table.tabId),
    foreignKey({
      name: 'payments_reservation_fk',
      columns: [table.reservationId, table.restaurantId],
      foreignColumns: [reservations.id, reservations.restaurantId],
    }),
    foreignKey({
      name: 'payments_tab_fk',
      columns: [table.tabId, table.restaurantId],
      foreignColumns: [tabs.id, tabs.restaurantId],
    }),
    check(
      'payments_subject',
      sql`(${table.purpose} = 'deposit' AND ${table.reservationId} IS NOT NULL AND ${table.tabId} IS NULL) OR (${table.purpose} = 'bill' AND ${table.tabId} IS NOT NULL AND ${table.reservationId} IS NULL)`,
    ),
    check(
      'payments_status',
      sql`${table.status} IN ('open', 'paid', 'canceled')`,
    ),
    check(
      'payments_paid',
      sql`(${table.status} = 'paid') = (${table.paidAt} IS NOT NULL) AND (${table.status} = 'paid') = (${table.stripePaymentId} IS NOT NULL)`,
    ),
    check('payments_amount', sql`${table.amount} > 0`),
    check(
      'payments_returned',
      sql`${table.returnedAmount} BETWEEN 0 AND ${table.amount} AND (${table.returnedAmount} = 0 OR ${table.status} = 'paid')`,
    ),
    pgPolicy('payments_guest_read', {
      for: 'select',
      to: appRole,
      // The bill also shows the deposit of its reservation
      using: sql`${isOwnReservation} OR ${isGuestTab} OR reservation_id IN (SELECT reservation_id FROM tabs WHERE id = (SELECT app_tab_id()))`,
    }),
    pgPolicy('payments_guest_start', {
      for: 'insert',
      to: appRole,
      withCheck: sql`status = 'open' AND (${isOwnReservation} OR ${isGuestTab})`,
    }),
    pgPolicy('payments_guest_give_up', {
      for: 'update',
      to: appRole,
      using: sql`status = 'open' AND (${isOwnReservation} OR ${isGuestTab})`,
      withCheck: sql`status IN ('open', 'canceled') AND (${isOwnReservation} OR ${isGuestTab})`,
    }),
    pgPolicy('payments_member_read', {
      for: 'select',
      to: appRole,
      using: isMember,
    }),
    pgPolicy('payments_member_give_up', {
      for: 'update',
      to: appRole,
      using: sql`status = 'open' AND ${isMember}`,
      withCheck: sql`status = 'canceled' AND ${isMember}`,
    }),
  ],
);

/** The events that Stripe has sent and this app has handled. Requests can't reach it. */
export const stripeEvents = pgTable('stripe_events', {
  id: text().primaryKey(),
  createdAt: createdAt(),
}).enableRLS();
