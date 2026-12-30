import type {
  Allergen,
  City,
  Cuisine,
  Currency,
  Locale,
  Photo,
  Room,
  TableShape,
  Translated,
} from '@smartdine/contracts';
import { type SQL, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgPolicy,
  pgTable,
  smallint,
  text,
  time,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { appRole, createdAt, id, moment, updatedAt } from './columns.js';

/** Whoever may read a restaurant may read this too. Only the restaurant itself changes it. */
const publicContentPolicies = (table: string) => [
  pgPolicy(`${table}_read`, {
    for: 'select',
    to: appRole,
    using: sql`restaurant_id IN (SELECT id FROM restaurants)`,
  }),
  pgPolicy(`${table}_write`, {
    for: 'all',
    to: appRole,
    using: sql`restaurant_id = (SELECT app_restaurant_id())`,
    withCheck: sql`restaurant_id = (SELECT app_restaurant_id())`,
  }),
];

export const restaurants = pgTable(
  'restaurants',
  {
    id: id(),
    slug: text().notNull().unique(),
    name: text().notNull(),
    summary: jsonb().$type<Translated>().notNull(),
    description: jsonb().$type<Translated>().notNull(),
    city: text().$type<City>().notNull(),
    cuisine: text().$type<Cuisine>().notNull(),
    priceLevel: smallint('price_level').notNull(),
    photo: jsonb().$type<Photo>().notNull(),
    address: text().notNull(),
    postalCode: text('postal_code').notNull(),
    country: text().notNull(),
    phone: text().notNull(),
    latitude: doublePrecision().notNull(),
    longitude: doublePrecision().notNull(),
    timeZone: text('time_zone').notNull(),
    defaultLocale: text('default_locale').$type<Locale>().notNull(),
    currency: text().$type<Currency>().notNull(),
    depositPerGuest: integer('deposit_per_guest'),
    room: jsonb().$type<Room>().notNull(),
    isPublished: boolean('is_published').notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('restaurants_city_idx').on(table.city),
    index('restaurants_cuisine_idx').on(table.cuisine),
    check(
      'restaurants_main_language',
      sql`coalesce(${table.summary} ->> ${table.defaultLocale}, '') <> '' AND coalesce(${table.description} ->> ${table.defaultLocale}, '') <> ''`,
    ),
    check('restaurants_price_level', sql`${table.priceLevel} BETWEEN 1 AND 3`),
    check('restaurants_deposit', sql`${table.depositPerGuest} > 0`),
    pgPolicy('restaurants_read', {
      for: 'select',
      to: appRole,
      // Its members, its guests and the platform's admins also read one that isn't published
      using: sql`is_published OR id IN (SELECT restaurant_id FROM memberships WHERE user_id = (SELECT app_user_id())) OR id IN (SELECT restaurant_id FROM tabs WHERE id = (SELECT app_tab_id())) OR id IN (SELECT app_visited_restaurant_ids()) OR (SELECT app_is_admin())`,
    }),
    pgPolicy('restaurants_update', {
      for: 'update',
      to: appRole,
      using: sql`id = (SELECT app_restaurant_id())`,
      withCheck: sql`id = (SELECT app_restaurant_id())`,
    }),
    pgPolicy('restaurants_admin_update', {
      for: 'update',
      to: appRole,
      using: sql`(SELECT app_is_admin())`,
      withCheck: sql`(SELECT app_is_admin())`,
    }),
  ],
);

export const restaurantId = () =>
  uuid('restaurant_id')
    .notNull()
    .references(() => restaurants.id, { onDelete: 'cascade' });

export const openingHours = pgTable(
  'opening_hours',
  {
    id: id(),
    restaurantId: restaurantId(),
    weekday: smallint().notNull(),
    opens: time({ precision: 0 }).notNull(),
    closes: time({ precision: 0 }).notNull(),
  },
  (table) => [
    unique('opening_hours_period').on(
      table.restaurantId,
      table.weekday,
      table.opens,
    ),
    check('opening_hours_weekday', sql`${table.weekday} BETWEEN 1 AND 7`),
    ...publicContentPolicies('opening_hours'),
  ],
);

export const closures = pgTable(
  'closures',
  {
    id: id(),
    restaurantId: restaurantId(),
    date: date().notNull(),
    reason: jsonb().$type<Translated>(),
  },
  (table) => [
    unique('closures_date').on(table.restaurantId, table.date),
    ...publicContentPolicies('closures'),
  ],
);

export const tables = pgTable(
  'tables',
  {
    id: id(),
    restaurantId: restaurantId(),
    label: text().notNull(),
    seats: smallint().notNull(),
    shape: text().$type<TableShape>().notNull(),
    x: integer().notNull(),
    y: integer().notNull(),
    width: integer().notNull(),
    height: integer().notNull(),
    rotation: smallint().notNull().default(0),
    /** Past reservations and bills still refer to a table that is gone. */
    removedAt: moment('removed_at'),
  },
  (table) => [
    uniqueIndex('tables_label')
      .on(table.restaurantId, table.label)
      .where(sql`${table.removedAt} IS NULL`),
    unique('tables_id_restaurant').on(table.id, table.restaurantId),
    check('tables_seats', sql`${table.seats} BETWEEN 1 AND 20`),
    check('tables_size', sql`${table.width} > 0 AND ${table.height} > 0`),
    check('tables_rotation', sql`${table.rotation} BETWEEN 0 AND 359`),
    ...publicContentPolicies('tables'),
  ],
);

export const menuCategories = pgTable(
  'menu_categories',
  {
    id: id(),
    restaurantId: restaurantId(),
    name: jsonb().$type<Translated>().notNull(),
    position: integer().notNull(),
  },
  (table) => [
    index('menu_categories_restaurant_idx').on(table.restaurantId),
    unique('menu_categories_id_restaurant').on(table.id, table.restaurantId),
    check('menu_categories_name', hasText(table.name)),
    ...publicContentPolicies('menu_categories'),
  ],
);

export const menuItems = pgTable(
  'menu_items',
  {
    id: id(),
    restaurantId: restaurantId(),
    categoryId: uuid('category_id').notNull(),
    name: jsonb().$type<Translated>().notNull(),
    description: jsonb().$type<Translated>(),
    position: integer().notNull(),
    price: integer().notNull(),
    allergens: text().array().$type<Allergen[]>().notNull(),
    photo: jsonb().$type<Photo>(),
    isAvailable: boolean('is_available').notNull().default(true),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('menu_items_category_idx').on(table.categoryId),
    unique('menu_items_id_restaurant').on(table.id, table.restaurantId),
    foreignKey({
      name: 'menu_items_category_fk',
      columns: [table.categoryId, table.restaurantId],
      foreignColumns: [menuCategories.id, menuCategories.restaurantId],
    }).onDelete('cascade'),
    check('menu_items_name', hasText(table.name)),
    check('menu_items_price', sql`${table.price} >= 0`),
    ...publicContentPolicies('menu_items'),
  ],
);

/** A check can't see the restaurant's main language from here, so the API makes sure of that one. */
function hasText(column: unknown): SQL {
  return sql`coalesce(${column} ->> 'en', ${column} ->> 'hu', '') <> ''`;
}
