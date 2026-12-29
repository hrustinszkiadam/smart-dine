import type { FloorTable, Room } from '@smartdine/contracts';

export interface BookingVenue {
  name: string;
  address: string;
  /** The language of the name and the address. */
  lang: string;
  room: Room;
  tables: readonly FloorTable[];
  timeZone: string;
}

export interface BookingTime {
  time: string;
  isFree: boolean;
}

export interface GuestDetails {
  name: string;
  email: string;
  phone: string;
  note: string;
}

export const bookingSteps = ['party', 'time', 'table', 'details'] as const;
export type BookingStep = (typeof bookingSteps)[number];
