import type { useFormatter } from 'next-intl';

/** The wall clock at a restaurant, "19:00". */
export function localTime(
  format: ReturnType<typeof useFormatter>,
  moment: Date | string,
  timeZone: string,
) {
  return format.dateTime(new Date(moment), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone,
  });
}
