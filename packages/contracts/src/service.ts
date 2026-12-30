import { z } from 'zod';
import { floorTableSchema, roomSchema } from './floor.js';
import { tabSchema } from './order.js';
import { restaurantSchema } from './restaurant.js';

/** A table counts as reserved this long before its guests arrive. */
export const reservedMinutes = 30;
/** How far ahead the floor view looks for reservations. */
export const arrivalHours = 12;

const moment = z.iso.datetime();

export const visitSchema = z.object({
  tableId: z.uuid(),
  guests: z.number().int(),
  /** Null for walk-ins. */
  guestName: z.string().nullable(),
  tab: tabSchema,
});
export type Visit = z.infer<typeof visitSchema>;

export const arrivalSchema = z.object({
  reservationId: z.uuid(),
  tableId: z.uuid(),
  startsAt: moment,
  guests: z.number().int(),
  /** Null once the guest has deleted their account. */
  name: z.string().nullable(),
  note: z.string(),
});
export type Arrival = z.infer<typeof arrivalSchema>;

/** Everything the floor and cashier screens show. */
export const floorSchema = z.object({
  restaurant: restaurantSchema.pick({
    id: true,
    slug: true,
    name: true,
    timeZone: true,
    defaultLocale: true,
    currency: true,
  }),
  room: roomSchema,
  tables: z.array(floorTableSchema),
  visits: z.array(visitSchema),
  /** Reservations whose guests haven't been seated, the earliest first. */
  arrivals: z.array(arrivalSchema),
});
export type Floor = z.infer<typeof floorSchema>;

export const walkInSchema = z.object({
  tableId: z.uuid(),
  partySize: z.number().int().min(1).max(20),
});
export type WalkIn = z.infer<typeof walkInSchema>;

export const liveEvents = ['tables.changed', 'tickets.changed'] as const;
/** Says that something changed, not what. The screen then loads its state again. */
export type LiveEvent = (typeof liveEvents)[number];
