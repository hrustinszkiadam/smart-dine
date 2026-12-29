import { useFormatter } from 'next-intl';

/** Sample and booking times are wall-clock "HH:mm" in the restaurant's zone. */
export function useClockTime() {
  const format = useFormatter();
  return (time: string) =>
    format.dateTime(new Date(`2000-01-01T${time}:00Z`), {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: 'UTC',
    });
}
