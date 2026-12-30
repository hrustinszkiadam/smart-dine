import type {
  AuditAction,
  Currency,
  PaymentMethod,
  TabStatus,
  TicketItemStatus,
  TicketSource,
  Translated,
} from '@smartdine/contracts';
import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgPolicy,
  pgTable,
  smallint,
  text,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './auth.js';
import { reservations } from './bookings.js';
import { appRole, createdAt, id, moment, updatedAt } from './columns.js';
import { menuItems, restaurantId, tables } from './restaurants.js';

const isMember = sql`restaurant_id = (SELECT app_restaurant_id())`;

const isGuestTab = sql`tab_id = (SELECT app_tab_id())`;
const isOnGuestTab = sql`ticket_id IN (SELECT id FROM tickets WHERE ${isGuestTab})`;

const memberPolicy = (table: string) =>
  pgPolicy(`${table}_member`, {
    for: 'all',
    to: appRole,
    using: isMember,
    withCheck: isMember,
  });

/** People who use the kiosks. They need no account, only their PIN. */
export const employees = pgTable(
  'employees',
  {
    id: id(),
    restaurantId: restaurantId(),
    name: text().notNull(),
    pinHash: text('pin_hash').notNull(),
    deactivatedAt: moment('deactivated_at'),
    createdAt: createdAt(),
  },
  (table) => [
    unique('employees_id_restaurant').on(table.id, table.restaurantId),
    uniqueIndex('employees_active_pin')
      .on(table.restaurantId, table.pinHash)
      .where(sql`${table.deactivatedAt} IS NULL`),
    memberPolicy('employees'),
  ],
);

/** A row can be added and read, but never changed or removed by a request. */
export const auditLog = pgTable(
  'audit_log',
  {
    id: id(),
    restaurantId: restaurantId(),
    /** The account that is signed in on the device. */
    userId: uuid('user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    /** Null for what an owner does outside the kiosk. */
    employeeId: uuid('employee_id'),
    action: text().$type<AuditAction>().notNull(),
    subjectId: uuid('subject_id').notNull(),
    details: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (table) => [
    index('audit_log_restaurant_idx').on(table.restaurantId, table.createdAt),
    foreignKey({
      name: 'audit_log_employee_fk',
      columns: [table.employeeId, table.restaurantId],
      foreignColumns: [employees.id, employees.restaurantId],
    }),
    pgPolicy('audit_log_read', {
      for: 'select',
      to: appRole,
      using: isMember,
    }),
    pgPolicy('audit_log_add', {
      for: 'insert',
      to: appRole,
      withCheck: isMember,
    }),
    pgPolicy('audit_log_admin_add', {
      for: 'insert',
      to: appRole,
      withCheck: sql`(SELECT app_is_admin()) AND action IN ('restaurant.published', 'restaurant.hidden')`,
    }),
  ],
);

export const tabs = pgTable(
  'tabs',
  {
    id: id(),
    restaurantId: restaurantId(),
    tableId: uuid('table_id').notNull(),
    reservationId: uuid('reservation_id').notNull(),
    status: text().$type<TabStatus>().notNull().default('open'),
    /** Copied from the restaurant, like the prices from its menu. */
    currency: text().$type<Currency>().notNull(),
    paidWith: text('paid_with').$type<PaymentMethod>(),
    openedAt: moment('opened_at').notNull().defaultNow(),
    payingSince: moment('paying_since'),
    /** The staff stopped the online payment, so no phone may start another one. */
    paysCashier: boolean('pays_cashier').notNull().default(false),
    closedAt: moment('closed_at'),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('tabs_id_restaurant').on(table.id, table.restaurantId),
    unique('tabs_reservation').on(table.reservationId),
    uniqueIndex('tabs_one_per_table')
      .on(table.tableId)
      .where(sql`${table.status} <> 'closed'`),
    index('tabs_restaurant_idx').on(table.restaurantId, table.openedAt),
    foreignKey({
      name: 'tabs_table_fk',
      columns: [table.tableId, table.restaurantId],
      foreignColumns: [tables.id, tables.restaurantId],
    }),
    foreignKey({
      name: 'tabs_reservation_fk',
      columns: [table.reservationId, table.restaurantId],
      foreignColumns: [reservations.id, reservations.restaurantId],
    }),
    check('tabs_status', sql`${table.status} IN ('open', 'paying', 'closed')`),
    check(
      'tabs_paid_with',
      sql`${table.paidWith} IN ('cash', 'card', 'online')`,
    ),
    check(
      'tabs_moments',
      sql`(${table.status} = 'closed') = (${table.closedAt} IS NOT NULL) AND (${table.status} = 'paying') = (${table.payingSince} IS NOT NULL)`,
    ),
    memberPolicy('tabs'),
    pgPolicy('tabs_guest_read', {
      for: 'select',
      to: appRole,
      using: sql`id = (SELECT app_tab_id())`,
    }),
    // Paying on the phone locks the bill, and giving up opens it again
    pgPolicy('tabs_guest_lock', {
      for: 'update',
      to: appRole,
      using: sql`id = (SELECT app_tab_id())`,
      withCheck: sql`id = (SELECT app_tab_id()) AND status IN ('open', 'paying') AND paid_with IS NULL`,
    }),
  ],
);

/** Lets a phone see and add to one bill until it is closed. The token itself is never saved. */
export const tableSessions = pgTable(
  'table_sessions',
  {
    id: id(),
    restaurantId: restaurantId(),
    tabId: uuid('tab_id').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    createdAt: createdAt(),
  },
  (table) => [
    index('table_sessions_tab_idx').on(table.tabId),
    foreignKey({
      name: 'table_sessions_tab_fk',
      columns: [table.tabId, table.restaurantId],
      foreignColumns: [tabs.id, tabs.restaurantId],
    }),
    memberPolicy('table_sessions'),
  ],
);

export const tickets = pgTable(
  'tickets',
  {
    id: id(),
    restaurantId: restaurantId(),
    tabId: uuid('tab_id').notNull(),
    /** Counts the rounds of one tab. */
    number: integer().notNull(),
    source: text().$type<TicketSource>().notNull(),
    /** Tells a guest's repeated request from a new order. */
    requestId: text('request_id'),
    version: integer().notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('tickets_id_restaurant').on(table.id, table.restaurantId),
    unique('tickets_number').on(table.tabId, table.number),
    unique('tickets_request').on(table.tabId, table.requestId),
    index('tickets_restaurant_idx').on(table.restaurantId, table.createdAt),
    foreignKey({
      name: 'tickets_tab_fk',
      columns: [table.tabId, table.restaurantId],
      foreignColumns: [tabs.id, tabs.restaurantId],
    }),
    check('tickets_source', sql`${table.source} IN ('staff', 'guest')`),
    memberPolicy('tickets'),
    pgPolicy('tickets_guest_read', {
      for: 'select',
      to: appRole,
      using: isGuestTab,
    }),
    pgPolicy('tickets_guest_add', {
      for: 'insert',
      to: appRole,
      withCheck: sql`${isGuestTab} AND source = 'guest'`,
    }),
  ],
);

export const ticketItems = pgTable(
  'ticket_items',
  {
    id: id(),
    restaurantId: restaurantId(),
    ticketId: uuid('ticket_id').notNull(),
    /** Null once the dish is deleted from the menu. */
    menuItemId: uuid('menu_item_id'),
    position: smallint().notNull(),
    /** The name and price are copies, so a later change of the menu leaves the bill alone. */
    name: jsonb().$type<Translated>().notNull(),
    price: integer().notNull(),
    quantity: smallint().notNull(),
    note: text().notNull().default(''),
    hasAllergy: boolean('has_allergy').notNull().default(false),
    status: text().$type<TicketItemStatus>().notNull().default('queued'),
    updatedAt: updatedAt(),
  },
  (table) => [
    unique('ticket_items_position').on(table.ticketId, table.position),
    index('ticket_items_unfinished_idx')
      .on(table.restaurantId)
      .where(sql`${table.status} IN ('queued', 'preparing', 'ready')`),
    foreignKey({
      name: 'ticket_items_ticket_fk',
      columns: [table.ticketId, table.restaurantId],
      foreignColumns: [tickets.id, tickets.restaurantId],
    }),
    /** The migration limits this to `menu_item_id`, which Drizzle can't express. */
    foreignKey({
      name: 'ticket_items_menu_item_fk',
      columns: [table.menuItemId, table.restaurantId],
      foreignColumns: [menuItems.id, menuItems.restaurantId],
    }).onDelete('set null'),
    check(
      'ticket_items_status',
      sql`${table.status} IN ('queued', 'preparing', 'ready', 'served', 'voided')`,
    ),
    check('ticket_items_quantity', sql`${table.quantity} BETWEEN 1 AND 50`),
    check('ticket_items_price', sql`${table.price} >= 0`),
    memberPolicy('ticket_items'),
    pgPolicy('ticket_items_guest_read', {
      for: 'select',
      to: appRole,
      using: isOnGuestTab,
    }),
    pgPolicy('ticket_items_guest_add', {
      for: 'insert',
      to: appRole,
      withCheck: sql`${isOnGuestTab} AND status = 'queued'`,
    }),
  ],
);

/** Requests only add rows. Handling them is the owner role's work. */
export const outbox = pgTable(
  'outbox',
  {
    id: id(),
    restaurantId: restaurantId(),
    type: text().notNull(),
    data: jsonb().$type<Record<string, unknown>>().notNull().default({}),
    availableAt: moment('available_at').notNull().defaultNow(),
    attempts: smallint().notNull().default(0),
    processedAt: moment('processed_at'),
    lastError: text('last_error'),
    createdAt: createdAt(),
  },
  (table) => [
    index('outbox_waiting_idx')
      .on(table.availableAt)
      .where(sql`${table.processedAt} IS NULL`),
    pgPolicy('outbox_add', {
      for: 'insert',
      to: appRole,
      // Guests also cause events, by booking or cancelling
      withCheck: sql`${isMember} OR restaurant_id IN (SELECT id FROM restaurants)`,
    }),
  ],
);
