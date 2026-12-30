import type { useFormatter } from 'next-intl';

/** The name of an ISO weekday. Monday is 1. */
export function weekdayName(
  format: ReturnType<typeof useFormatter>,
  weekday: number,
  length: 'long' | 'short' = 'long',
) {
  // 5 January 1970 was a Monday
  return format.dateTime(new Date(Date.UTC(1970, 0, 4 + weekday)), {
    weekday: length,
    timeZone: 'UTC',
  });
}
