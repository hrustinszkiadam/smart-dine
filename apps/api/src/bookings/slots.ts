import {
  bookableDays,
  bookingStarts,
  type Schedule,
} from '@smartdine/contracts';

/** The times on this date that can still be booked. */
export function bookableSlots(
  schedule: Schedule,
  date: Temporal.PlainDate,
  now: Temporal.Instant,
): Temporal.ZonedDateTime[] {
  const lastDate = now
    .toZonedDateTimeISO(schedule.timeZone)
    .toPlainDate()
    .add({ days: bookableDays - 1 });
  if (Temporal.PlainDate.compare(date, lastDate) > 0) return [];
  return bookingStarts(schedule, date).filter(
    (start) => Temporal.Instant.compare(start.toInstant(), now) > 0,
  );
}

export function isBookable(
  schedule: Schedule,
  startsAt: Temporal.Instant,
  now: Temporal.Instant,
): boolean {
  const date = startsAt.toZonedDateTimeISO(schedule.timeZone).toPlainDate();
  // A time after midnight can belong to the evening before
  return [date.subtract({ days: 1 }), date].some((day) =>
    bookableSlots(schedule, day, now).some((slot) =>
      slot.toInstant().equals(startsAt),
    ),
  );
}
