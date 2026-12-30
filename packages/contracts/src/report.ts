import { z } from 'zod';
import { calendarDateSchema } from './calendar-date.js';
import { moneySchema } from './money.js';

export const maxReportDays = 366;

/** Both days are included, and both are days at the restaurant. */
export const reportQuerySchema = z
  .object({ from: calendarDateSchema, until: calendarDateSchema })
  .refine(
    ({ from, until }) => {
      const days = Temporal.PlainDate.from(from).until(until).days + 1;
      return days >= 1 && days <= maxReportDays;
    },
    // Only compare real dates
    { when: ({ issues }) => issues.length === 0 },
  );
export type ReportQuery = z.infer<typeof reportQuerySchema>;

const count = z.number().int();

export const reportSchema = z.object({
  /** Everyone who sat at a table, with or without a reservation. */
  guests: count,
  visits: count,
  /** Reservations whose time has come: guests who came and guests who didn't. */
  dueReservations: count,
  noShows: count,
  /** What closed bills add up to. Deposits that were kept aren't part of it. */
  revenue: moneySchema,
  bills: count,
  /** Every day of the period, also those without guests. */
  days: z.array(
    z.object({ date: z.iso.date(), guests: count, revenue: count }),
  ),
  /** When guests arrive. Hours without any are left out. */
  hours: z.array(
    z.object({
      weekday: z.number().int().min(1).max(7),
      hour: z.number().int().min(0).max(23),
      guests: count,
    }),
  ),
});
export type Report = z.infer<typeof reportSchema>;
