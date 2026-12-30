import { useSearchParams } from 'next/navigation';
import type { BookingDay, BookingVenue } from './types';

export interface Choices {
  partySize: number;
  date: string;
  time: string | undefined;
  tableId: string | undefined;
}

const defaultPartySize = 2;

export function readChoices(
  query: URLSearchParams,
  venue: Pick<BookingVenue, 'tables'>,
  days: readonly BookingDay[],
): Choices {
  const party = Number(query.get('party'));
  const isOpen = (date: string | null) =>
    days.some((day) => day.isOpen && day.date === date);
  const date = query.get('date');
  return {
    partySize:
      Number.isInteger(party) && party >= 1 && party <= maxPartySize(venue)
        ? party
        : Math.min(defaultPartySize, maxPartySize(venue)),
    date: isOpen(date)
      ? date!
      : (days.find((day) => day.isOpen) ?? days[0]!).date,
    time: query.get('time') ?? undefined,
    tableId: venue.tables.find(({ label }) => label === query.get('table'))?.id,
  };
}

export function maxPartySize({ tables }: Pick<BookingVenue, 'tables'>) {
  return Math.max(...tables.map(({ seats }) => seats));
}

/** The choices live in the address, so they survive a reload and a change of language. */
export function useChoices(venue: BookingVenue, days: readonly BookingDay[]) {
  const query = useSearchParams();

  const choose = (change: Partial<Choices>) => {
    const next = new URLSearchParams(window.location.search);
    const set = (name: string, value: string | undefined) =>
      value === undefined ? next.delete(name) : next.set(name, value);
    if ('partySize' in change) set('party', String(change.partySize));
    if ('date' in change) set('date', change.date);
    if ('time' in change) set('time', change.time);
    if ('tableId' in change) {
      set('table', venue.tables.find(({ id }) => id === change.tableId)?.label);
    }
    window.history.replaceState(null, '', `?${next}`);
  };

  return { choices: readChoices(query, venue, days), choose };
}
