import { calendarDateSchema } from './calendar-date.js';
import { z } from 'zod';
import { guestDetailsSchema } from './reservation.js';
import { locales } from './locale.js';
import { restaurantSchema } from './restaurant.js';
import type { Transitions } from './transitions.js';

/** How long an offered table is held for the guest. */
export const offerMinutes = 15;

export const waitlistStatuses = [
  'waiting',
  'offered',
  'accepted',
  'declined',
  'expired',
  'cancelled',
] as const;
export const waitlistStatusSchema = z.enum(waitlistStatuses);
export type WaitlistStatus = z.infer<typeof waitlistStatusSchema>;

export const waitlistTransitions: Transitions<WaitlistStatus> = {
  // Without a free table until the wanted time has passed, it expires
  waiting: ['offered', 'cancelled', 'expired'],
  offered: ['accepted', 'declined', 'expired'],
  accepted: [],
  declined: [],
  expired: [],
  cancelled: [],
};

const moment = z.iso.datetime();

export const newWaitlistEntrySchema = z
  .object({
    date: calendarDateSchema,
    /** The earliest and the latest start that suit the guest. */
    from: moment,
    until: moment,
    partySize: z.number().int().min(1).max(20),
    locale: z.enum(locales),
    details: guestDetailsSchema,
  })
  .refine(({ from, until }) => Date.parse(from) <= Date.parse(until), {
    path: ['until'],
  });
export type NewWaitlistEntry = z.infer<typeof newWaitlistEntrySchema>;

export const waitlistEntrySchema = z.object({
  id: z.uuid(),
  status: waitlistStatusSchema,
  from: moment,
  until: moment,
  partySize: z.number().int(),
  restaurant: restaurantSchema.pick({ slug: true, name: true, timeZone: true }),
  /** Opens the reservation that is held for the guest, only while the status is `offered`. */
  offerToken: z.string().nullable(),
});
export type WaitlistEntry = z.infer<typeof waitlistEntrySchema>;

/** The entries that still wait or have an offer. */
export const waitlistSchema = z.object({ items: z.array(waitlistEntrySchema) });
export type Waitlist = z.infer<typeof waitlistSchema>;
