import type { useFormatter } from 'next-intl';

/** Formats a wall-clock "HH:mm" that is already in the restaurant's time zone. */
export function clockTime(
  format: ReturnType<typeof useFormatter>,
  time: string,
) {
  return format.dateTime(new Date(`1970-01-01T${time}:00Z`), {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  });
}
