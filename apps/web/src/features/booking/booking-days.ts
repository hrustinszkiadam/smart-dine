import {
  bookableDays,
  bookingStarts,
  type Schedule,
} from '@smartdine/contracts';
import type { BookingDay } from './types';

/** Runs on the server, because not every browser has Temporal yet. */
export function bookingDays(
  schedule: Schedule,
  now: Temporal.Instant,
): BookingDay[] {
  const today = now.toZonedDateTimeISO(schedule.timeZone).toPlainDate();
  return Array.from({ length: bookableDays }, (_, offset) => {
    const date = today.add({ days: offset });
    return {
      date: date.toString(),
      isOpen: bookingStarts(schedule, date).some(
        (start) => Temporal.Instant.compare(start.toInstant(), now) > 0,
      ),
    };
  });
}
