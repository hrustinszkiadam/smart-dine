import type { Report } from '@smartdine/contracts';

export interface Bar {
  /** The first and last day it stands for. */
  from: string;
  until: string;
  guests: number;
  revenue: number;
}

/** Days for a month, weeks for a quarter, and months beyond that, so that the bars stay readable. */
export function barsOf(days: Report['days']): Bar[] {
  const startOf = (date: string) => {
    if (days.length <= 31) return date;
    const day = Temporal.PlainDate.from(date);
    return days.length <= 92
      ? day.subtract({ days: day.dayOfWeek - 1 }).toString()
      : day.with({ day: 1 }).toString();
  };
  return [...Map.groupBy(days, ({ date }) => startOf(date)).values()].map(
    (group) => ({
      from: group[0]!.date,
      until: group.at(-1)!.date,
      guests: group.reduce((sum, { guests }) => sum + guests, 0),
      revenue: group.reduce((sum, { revenue }) => sum + revenue, 0),
    }),
  );
}

/** The busy hours in the order of an evening, which can end after midnight. */
export const hoursOf = ({ hours }: Report) =>
  [
    ...new Set(
      hours.filter(({ guests }) => guests > 0).map(({ hour }) => hour),
    ),
  ].toSorted((a, b) => ((a + 19) % 24) - ((b + 19) % 24));
