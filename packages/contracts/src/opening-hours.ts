import { slotStepMinutes, stayMinutes } from './booking-rules.js';
import type { Closure, OpeningPeriod } from './restaurant.js';

export interface Schedule {
  timeZone: string;
  openingHours: readonly OpeningPeriod[];
  closures: readonly Pick<Closure, 'date'>[];
}

const toMinutes = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours! * 60 + minutes!;
};
const dayMinutes = 24 * 60;
const weekMinutes = 7 * dayMinutes;

/** Whether two periods share a minute, also over midnight and from Sunday to Monday. */
export function haveOverlap(periods: readonly OpeningPeriod[]): boolean {
  const spans = periods
    .map(({ weekday, opens, closes }) => {
      const start = (weekday - 1) * dayMinutes + toMinutes(opens);
      const end = (weekday - 1) * dayMinutes + toMinutes(closes);
      return { start, end: closes <= opens ? end + dayMinutes : end };
    })
    .toSorted((a, b) => a.start - b.start);
  return spans.some(({ end }, index) => {
    const next = spans[index + 1];
    const nextStart = next ? next.start : spans[0]!.start + weekMinutes;
    return end > nextStart;
  });
}

export type OpenState =
  | { isOpen: true; closesAt: Temporal.ZonedDateTime }
  | { isOpen: false; opensAt: Temporal.ZonedDateTime | null };

interface OpenSpan {
  opensAt: Temporal.ZonedDateTime;
  closesAt: Temporal.ZonedDateTime;
}

/** The periods that begin on this date, in order. One may end on the next day. */
export function openSpans(
  { timeZone, openingHours, closures }: Schedule,
  date: Temporal.PlainDate,
): OpenSpan[] {
  if (closures.some((closure) => date.equals(closure.date))) return [];
  return openingHours
    .filter(({ weekday }) => weekday === date.dayOfWeek)
    .toSorted((a, b) => a.opens.localeCompare(b.opens))
    .map(({ opens, closes }) => ({
      opensAt: date.toZonedDateTime({ timeZone, plainTime: opens }),
      closesAt: date
        .add({ days: closes <= opens ? 1 : 0 })
        .toZonedDateTime({ timeZone, plainTime: closes }),
    }));
}

export function openState(
  schedule: Schedule,
  now: Temporal.Instant,
): OpenState {
  const today = now.toZonedDateTimeISO(schedule.timeZone).toPlainDate();
  // From yesterday, because last night's period may still run, to two weeks ahead, past any holiday week
  const spans = Array.from({ length: 16 }, (_, index) =>
    openSpans(schedule, today.add({ days: index - 1 })),
  ).flat();

  const isAfterNow = (time: Temporal.ZonedDateTime) =>
    Temporal.Instant.compare(time.toInstant(), now) > 0;
  const next = spans.find(({ closesAt }) => isAfterNow(closesAt));
  if (!next) return { isOpen: false, opensAt: null };
  return isAfterNow(next.opensAt)
    ? { isOpen: false, opensAt: next.opensAt }
    : { isOpen: true, closesAt: next.closesAt };
}

/** When a stay can begin on this date. It must end before the restaurant closes. */
export function bookingStarts(
  schedule: Schedule,
  date: Temporal.PlainDate,
): Temporal.ZonedDateTime[] {
  return openSpans(schedule, date).flatMap(({ opensAt, closesAt }) => {
    const last = closesAt.subtract({ minutes: stayMinutes });
    const starts: Temporal.ZonedDateTime[] = [];
    let start = opensAt;
    while (Temporal.ZonedDateTime.compare(start, last) <= 0) {
      starts.push(start);
      start = start.add({ minutes: slotStepMinutes });
    }
    return starts;
  });
}
