import type { Locale, WaitlistStatus } from '@smartdine/contracts';
import { sql } from 'drizzle-orm';
import {
  check,
  date,
  foreignKey,
  index,
  pgPolicy,
  pgTable,
  smallint,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { reservations } from './bookings.js';
import { appRole, createdAt, id, moment, updatedAt } from './columns.js';
import { restaurantId } from './restaurants.js';

const isOwn = sql`user_id = (SELECT app_user_id())`;

/** Only the outbox offers tables. It holds one for the guest, like any other reservation. */
export const waitlistEntries = pgTable(
  'waitlist_entries',
  {
    id: id(),
    restaurantId: restaurantId(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    status: text().$type<WaitlistStatus>().notNull().default('waiting'),
    date: date().notNull(),
    /** The earliest and the latest start that suit the guest. */
    startsFrom: moment('starts_from').notNull(),
    startsUntil: moment('starts_until').notNull(),
    partySize: smallint('party_size').notNull(),
    offeredReservationId: uuid('offered_reservation_id'),
    locale: text().$type<Locale>().notNull(),
    guestName: text('guest_name').notNull(),
    guestEmail: text('guest_email').notNull(),
    guestPhone: text('guest_phone').notNull(),
    note: text().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    uniqueIndex('waitlist_entries_one_a_day')
      .on(table.userId, table.restaurantId, table.date)
      .where(sql`${table.status} IN ('waiting', 'offered')`),
    index('waitlist_entries_waiting_idx')
      .on(table.restaurantId, table.createdAt)
      .where(sql`${table.status} IN ('waiting', 'offered')`),
    foreignKey({
      name: 'waitlist_entries_reservation_fk',
      columns: [table.offeredReservationId, table.restaurantId],
      foreignColumns: [reservations.id, reservations.restaurantId],
    }),
    check(
      'waitlist_entries_status',
      sql`${table.status} IN ('waiting', 'offered', 'accepted', 'declined', 'expired', 'cancelled')`,
    ),
    check(
      'waitlist_entries_offer',
      sql`${table.status} NOT IN ('offered', 'accepted') OR ${table.offeredReservationId} IS NOT NULL`,
    ),
    check(
      'waitlist_entries_window',
      sql`${table.startsUntil} >= ${table.startsFrom}`,
    ),
    check(
      'waitlist_entries_party_size',
      sql`${table.partySize} BETWEEN 1 AND 20`,
    ),
    pgPolicy('waitlist_entries_read', {
      for: 'select',
      to: appRole,
      using: isOwn,
    }),
    pgPolicy('waitlist_entries_join', {
      for: 'insert',
      to: appRole,
      withCheck: sql`${isOwn} AND status = 'waiting' AND restaurant_id IN (SELECT id FROM restaurants)`,
    }),
    pgPolicy('waitlist_entries_answer', {
      for: 'update',
      to: appRole,
      using: sql`${isOwn} AND status IN ('waiting', 'offered')`,
      withCheck: sql`${isOwn} AND status IN ('accepted', 'declined', 'cancelled')`,
    }),
  ],
);
