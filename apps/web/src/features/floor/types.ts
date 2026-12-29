import type { Locale, TableStatus } from '@smartdine/contracts';

type Localized = Record<Locale, string>;

/** What is happening at a table. Times are the restaurant's wall clock, "HH:mm". */
export interface TableVisit {
  label: string;
  status: TableStatus;
  guests?: number;
  /** Next reservation, arrival or bill request, depending on the status. */
  time?: string;
  guestName?: string;
  lateMinutes?: number;
  orderTakenAt?: string;
}

export interface Arrival {
  id: string;
  time: string;
  name: string;
  guests: number;
  table?: string;
  lateMinutes?: number;
  note?: Localized;
}

export interface WaitingParty {
  id: string;
  name: string;
  guests: number;
  since: string;
}

export interface OrderLine {
  quantity: number;
  name: Localized;
  /** Unit price in the smallest unit of the currency. */
  price: { amount: number; currency: string };
}
