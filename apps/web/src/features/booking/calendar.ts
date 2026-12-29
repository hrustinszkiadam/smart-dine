interface CalendarEvent {
  date: string;
  time: string;
  timeZone: string;
  title: string;
  location: string;
}

const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&');

/** A link that downloads the reservation as a calendar file. */
export function calendarHref({
  date,
  time,
  timeZone,
  title,
  location,
}: CalendarEvent) {
  const start = `${date}T${time}00`.replace(/[-:]/g, '');
  const file = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SmartDine//Reservation//EN',
    'BEGIN:VEVENT',
    `UID:${start}-${encodeURIComponent(title)}@smartdine`,
    `DTSTAMP:${start}Z`,
    `DTSTART;TZID=${timeZone}:${start}`,
    'DURATION:PT2H',
    `SUMMARY:${escape(title)}`,
    `LOCATION:${escape(location)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
  return `data:text/calendar;charset=utf-8,${encodeURIComponent(file)}`;
}
