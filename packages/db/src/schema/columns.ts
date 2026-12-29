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
