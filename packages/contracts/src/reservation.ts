import { calendarDateSchema } from './calendar-date.js';
import { z } from 'zod';
import { floorTableSchema } from './floor.js';
import { locales } from './locale.js';
import { depositSchema } from './payment.js';
import { restaurantSchema } from './restaurant.js';
import type { Transitions } from './transitions.js';

/** How long a table stays reserved while the guest enters their details. */
export const holdMinutes = 10;
export const stayMinutes = 120;
export const slotStepMinutes = 30;
/** The header with the token from a link that opens one reservation without a session. */
export const reservationTokenHeader = 'x-reservation-token';

/** Today and the days after it. */
export const bookableDays = 14;

export const reservationStatuses = [
  'held',
  'confirmed',
  'seated',
  'completed',
  'cancelled',
  'no_show',
  'expired',
] as const;
export const reservationStatusSchema = z.enum(reservationStatuses);
export type ReservationStatus = z.infer<typeof reservationStatusSchema>;

export const reservationTransitions: Transitions<ReservationStatus> = {
  held: ['confirmed', 'expired', 'cancelled'],
  confirmed: ['seated', 'cancelled', 'no_show'],
  seated: ['completed'],
  completed: [],
  cancelled: [],
  no_show: [],
  // Nobody else may have wanted the table. Paying a deposit holds it once more
  expired: ['confirmed', 'held', 'cancelled'],
};

const moment = z.iso.datetime();

export const availabilityQuerySchema = z.object({
  date: calendarDateSchema,
});
export type AvailabilityQuery = z.infer<typeof availabilityQuerySchema>;

export const slotSchema = z.object({
  startsAt: moment,
  /** The restaurant's local time. */
  time: z.iso.time({ precision: -1 }),
  /** Tables of every size, so the page can tell a small table from a taken one. */
  freeTableIds: z.array(z.uuid()),
});
export type Slot = z.infer<typeof slotSchema>;

/** Only times that can still be booked. Empty when the restaurant is closed. */
export const availabilitySchema = z.object({
  /** Whether guests can wait for a table, which needs emails. */
  hasWaitlist: z.boolean(),
  date: z.iso.date(),
  slots: z.array(slotSchema),
});
export type Availability = z.infer<typeof availabilitySchema>;

export const newReservationSchema = z.object({
  tableId: z.uuid(),
  startsAt: moment,
  partySize: z.number().int().min(1).max(20),
  locale: z.enum(locales),
});
export type NewReservation = z.infer<typeof newReservationSchema>;

export const guestDetailsSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(254).pipe(z.email()),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine((value) => value.replace(/\D/g, '').length >= 8),
  note: z.string().trim().max(500).default(''),
});
export type GuestDetails = z.infer<typeof guestDetailsSchema>;

export const reservationSchema = z.object({
  id: z.uuid(),
  status: reservationStatusSchema,
  startsAt: moment,
  endsAt: moment,
  partySize: z.number().int(),
  table: floorTableSchema.pick({ id: true, label: true }),
  restaurant: restaurantSchema.pick({
    slug: true,
    name: true,
    city: true,
    address: true,
    postalCode: true,
    timeZone: true,
    photo: true,
  }),
  /** Only while the status is `held`. */
  holdExpiresAt: moment.nullable(),
  /** Null when the restaurant asks for none. */
  deposit: depositSchema.nullable(),
});
export type Reservation = z.infer<typeof reservationSchema>;

export const reservationQuerySchema = z.object({
  when: z.enum(['upcoming', 'past']).default('upcoming'),
  /** The id of the last reservation on the previous page. */
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type ReservationQuery = z.infer<typeof reservationQuerySchema>;

export const reservationListSchema = z.object({
  items: z.array(reservationSchema),
  nextCursor: z.uuid().nullable(),
});
export type ReservationList = z.infer<typeof reservationListSchema>;

/** What the restaurant itself sees. */
export const guestReservationSchema = reservationSchema
  .omit({ restaurant: true, deposit: true })
  .extend({
    guest: z
      .object({
        name: z.string(),
        email: z.string(),
        phone: z.string(),
        note: z.string(),
      })
      .nullable(),
  });
export type GuestReservation = z.infer<typeof guestReservationSchema>;

export const dayReservationsSchema = z.object({
  items: z.array(guestReservationSchema),
});
export type DayReservations = z.infer<typeof dayReservationsSchema>;
