import {
  openSpans,
  type OpeningPeriod,
  type Schedule,
} from '@smartdine/contracts';
import type { OpenSpan } from './open-state';

export interface HoursRow {
  /** ISO weekdays, first and last. */
  from: number;
  to: number;
  /** Empty when closed. */
  periods: Pick<OpeningPeriod, 'opens' | 'closes'>[];
}

const weekdays = [1, 2, 3, 4, 5, 6, 7];

/** One row for neighboring days with the same hours, from Monday to Sunday. */
export function groupOpeningHours(hours: readonly OpeningPeriod[]): HoursRow[] {
  const rows: HoursRow[] = [];
  for (const weekday of weekdays) {
    const periods = hours
      .filter((period) => period.weekday === weekday)
      .toSorted((a, b) => a.opens.localeCompare(b.opens))
      .map(({ opens, closes }) => ({ opens, closes }));
    const last = rows.at(-1);
    if (last && JSON.stringify(last.periods) === JSON.stringify(periods)) {
      last.to = weekday;
    } else {
      rows.push({ from: weekday, to: weekday, periods });
    }
  }
  return rows;
}

/** From yesterday, whose last period may still run, to two weeks ahead. */
export function upcomingSpans(
  schedule: Schedule,
  now: Temporal.Instant,
): OpenSpan[] {
  const today = now.toZonedDateTimeISO(schedule.timeZone).toPlainDate();
  return Array.from({ length: 16 }, (_, index) =>
    openSpans(schedule, today.add({ days: index - 1 })),
  )
    .flat()
    .map(({ opensAt, closesAt }) => ({
      opensAt: opensAt.epochMilliseconds,
      closesAt: closesAt.epochMilliseconds,
    }));
}
