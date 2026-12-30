import { useFormatter, useTranslations } from 'next-intl';

interface DayParts {
  weekday?: 'short' | 'long';
  month?: 'short' | 'long';
  day?: 'numeric';
}

const asUtc = (date: string, time = '12:00') => new Date(`${date}T${time}:00Z`);

/** The date in the restaurant, which a time after midnight moves to the next day. */
export function localDate(moment: string, timeZone: string) {
  // The Swedish format is the ISO format
  return new Intl.DateTimeFormat('sv-SE', { timeZone }).format(
    new Date(moment),
  );
}

/** Dates and times are local to the restaurant, so they are formatted as written. */
export function useBookingFormat(today: string) {
  const t = useTranslations('Booking');
  const format = useFormatter();
  const date = (value: string, options: DayParts) =>
    format.dateTime(asUtc(value), { ...options, timeZone: 'UTC' });

  return {
    time: (value: string) =>
      format.dateTime(asUtc(today, value), {
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
        timeZone: 'UTC',
      }),
    weekday: (value: string) =>
      value === today ? t('today') : date(value, { weekday: 'short' }),
    monthDay: (value: string) =>
      date(value, { month: 'short', day: 'numeric' }),
    shortDay: (value: string) =>
      value === today
        ? t('today')
        : date(value, { weekday: 'short', month: 'short', day: 'numeric' }),
    longDay: (value: string) =>
      date(value, { weekday: 'long', month: 'long', day: 'numeric' }),
  };
}
