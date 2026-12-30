import { sql } from 'drizzle-orm';
import { pgRole, timestamp, uuid } from 'drizzle-orm/pg-core';

export const appRole = pgRole('smartdine_app').existing();

export const moment = (name: string) => timestamp(name, { withTimezone: true });
export const id = () => uuid().primaryKey().defaultRandom();
export const createdAt = () => moment('created_at').notNull().defaultNow();
export const updatedAt = () =>
  moment('updated_at')
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** Guests of a hidden restaurant can still read it, but only its members make new reservations. */
export const isBookable = sql`(restaurant_id IN (SELECT id FROM restaurants WHERE is_published) OR restaurant_id IN (SELECT restaurant_id FROM memberships WHERE user_id = (SELECT app_user_id())))`;
