export interface CalendarEvent {
  id: string;
  createdAt: Date;
  startsAt: Date;
  endsAt: Date;
  title: string;
  location: string;
  url: string;
}

/** An iCalendar file (RFC 5545) with one event. */
export const createCalendar = (event: CalendarEvent) =>
  [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SmartDine//Reservations//EN',
    'BEGIN:VEVENT',
    `UID:${event.id}@smartdine`,
    `DTSTAMP:${utc(event.createdAt)}`,
    `DTSTART:${utc(event.startsAt)}`,
    `DTEND:${utc(event.endsAt)}`,
    `SUMMARY:${escape(event.title)}`,
    `LOCATION:${escape(event.location)}`,
    `URL:${event.url}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ]
    .map((line) => `${fold(line)}\r\n`)
    .join('');

const utc = (moment: Date) =>
  moment.toISOString().replaceAll(/[-:]/g, '').replace(/\.\d+/, '');

const escape = (text: string) =>
  text.replaceAll(/[\\;,]/g, String.raw`\$&`).replaceAll('\n', String.raw`\n`);

/** Lines may be 75 bytes long, and a character must not be cut in two. */
function fold(line: string) {
  const lines = [''];
  for (const character of line) {
    const current = lines.at(-1)!;
    if (Buffer.byteLength(current + character) > 75)
      lines.push(` ${character}`);
    else lines[lines.length - 1] = current + character;
  }
  return lines.join('\r\n');
}
