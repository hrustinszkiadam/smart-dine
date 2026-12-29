import type { FloorTable, TableStatus } from '@smartdine/contracts';

export interface PlanTable {
  table: FloorTable;
  status: TableStatus;
  /** Already translated: a time, a guest count, minutes waited. */
  detail?: string;
  /** The detail in words, for the list and screen readers: "3 guests" for "3". */
  longDetail?: string;
  /** Already translated, such as "12 min late". */
  lateText?: string;
}

export const isAvailable = ({ status }: PlanTable) => status !== 'unavailable';
