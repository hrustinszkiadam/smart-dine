import type {
  Locale,
  MemberRole,
  ReservationStatus,
} from '@smartdine/contracts';
import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  jsonb,
  pgPolicy,
  pgTable,
  primaryKey,
  smallint,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { appRole, createdAt, id, moment, updatedAt } from './columns.js';
import { restaurantId, tables } from './restaurants.js';

const isOwn = sql`user_id = (SELECT app_user_id())`;
const isMember = sql`restaurant_id = (SELECT app_restaurant_id())`;

export const memberships = pgTable(
  'memberships',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    restaurantId: restaurantId(),
    role: text().$type<MemberRole>().notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.restaurantId] }),
    index('memberships_restaurant_idx').on(table.restaurantId),
    check('memberships_role', sql`${table.role} IN ('staff', 'owner')`),
    pgPolicy('memberships_read', {
      for: 'select',
      to: appRole,
      using: sql`${isOwn} OR ${isMember}`,
    }),
  ],
);

/** A custom migration adds `reservations_no_overlap`, which Drizzle can't express. */
export const reservations = pgTable(
  'reservations',
  {
    id: id(),
    restaurantId: restaurantId(),
    tableId: uuid('table_id').notNull(),
    /** Null for walk-ins, and once the guest deletes their account. */
    userId: uuid('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    status: text().$type<ReservationStatus>().notNull(),
    startsAt: moment('starts_at').notNull(),
    endsAt: moment('ends_at').notNull(),
    partySize: smallint('party_size').notNull(),
    holdExpiresAt: moment('hold_expires_at'),
    /** Stays after the status changes, and tells a real booking from an abandoned hold. */
    confirmedAt: moment('confirmed_at'),
    locale: text().$type<Locale>().notNull(),
    guestName: text('guest_name'),
    guestEmail: text('guest_email'),
    guestPhone: text('guest_phone'),
    note: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('reservations_id_restaurant').on(table.id, table.restaurantId),
    index('reservations_restaurant_idx').on(table.restaurantId, table.startsAt),
    index('reservations_user_idx').on(table.userId, table.startsAt),
    foreignKey({
      name: 'reservations_table_fk',
      columns: [table.tableId, table.restaurantId],
      foreignColumns: [tables.id, tables.restaurantId],
    }),
    check(
      'reservations_status',
      sql`${table.status} IN ('held', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show', 'expired')`,
    ),
    check('reservations_period', sql`${table.endsAt} > ${table.startsAt}`),
    check('reservations_party_size', sql`${table.partySize} BETWEEN 1 AND 20`),
    check(
      'reservations_hold',
      sql`(${table.status} = 'held') = (${table.holdExpiresAt} IS NOT NULL)`,
    ),
    pgPolicy('reservations_guest_read', {
      for: 'select',
      to: appRole,
      using: isOwn,
    }),
    pgPolicy('reservations_guest_hold', {
      for: 'insert',
      to: appRole,
      withCheck: sql`${isOwn} AND status = 'held' AND restaurant_id IN (SELECT id FROM restaurants WHERE is_published)`,
    }),
    pgPolicy('reservations_guest_update', {
      for: 'update',
      to: appRole,
      using: sql`${isOwn} AND status IN ('held', 'expired', 'confirmed')`,
      withCheck: sql`${isOwn} AND status IN ('confirmed', 'cancelled')`,
    }),
    pgPolicy('reservations_member', {
      for: 'all',
      to: appRole,
      using: isMember,
      withCheck: isMember,
    }),
  ],
);

export const idempotencyKeys = pgTable(
  'idempotency_keys',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    key: text().notNull(),
    requestHash: text('request_hash').notNull(),
    /** Null only inside the transaction that handles the first request. */
    response: jsonb(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.key] }),
    index('idempotency_keys_created_idx').on(table.createdAt),
    pgPolicy('idempotency_keys_own', {
      for: 'all',
      to: appRole,
      using: isOwn,
      withCheck: isOwn,
    }),
  ],
);
