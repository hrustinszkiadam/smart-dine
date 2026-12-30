import type { FloorTable, Room } from '@smartdine/contracts';

export interface BookingVenue {
  id: string;
  slug: string;
  name: string;
  address: string;
  /** The language of the name and the address. */
  lang: string;
  room: Room;
  tables: readonly FloorTable[];
  timeZone: string;
  /** A visitor's private copy. It has no page of its own to link to. */
  isDemo?: boolean;
}

export interface BookingDay {
  date: string;
  /** Closed days stay visible, so that the week is easy to read. */
  isOpen: boolean;
}

export interface GuestDetails {
  name: string;
  email: string;
  phone: string;
  note: string;
}

export const bookingSteps = ['party', 'time', 'table', 'details'] as const;
export type BookingStep = (typeof bookingSteps)[number];
