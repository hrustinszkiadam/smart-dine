import { describe, expect, it } from 'vitest';
import { sampleRoom, sampleTable } from '@/samples/samples';
import { calendarHref } from './calendar';
import { tablePlace } from './table-place';

describe('tablePlace', () => {
  it.each([
    ['1', 'window'],
    ['6', 'window'],
    ['15', 'bar'],
    ['8', 'middle'],
    ['11', 'kitchen'],
    ['7', 'kitchen'],
  ])('puts table %s at: %s', (label, place) => {
    expect(tablePlace(sampleTable(label), sampleRoom)).toBe(place);
  });
});

describe('calendarHref', () => {
  it('keeps the local time of the restaurant', () => {
    const file = decodeURIComponent(
      calendarHref({
        date: '2027-01-15',
        time: '19:00',
        timeZone: 'Europe/Budapest',
        title: 'Table 8, Füstös Kanál',
        location: 'Füstös köz 4, 1074 Budapest',
      }),
    );

    expect(file).toContain('DTSTART;TZID=Europe/Budapest:20270115T190000');
    expect(file).toContain('SUMMARY:Table 8\\, Füstös Kanál');
  });
});
