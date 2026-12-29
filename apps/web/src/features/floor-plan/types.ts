import type { FloorTable, TableStatus } from '@smartdine/contracts';

export interface PlanTable {
  table: FloorTable;
  status: TableStatus;
  /** Already translated: a time, a guest count, minutes waited. */
  detail?: string;
  /** The detail in words, for the list and screen readers: "3 guests" for "3". */
  longDetail?: string;
  /** Replaces the detail on a table that is too small for it: "13′". */
  shortDetail?: string;
  /** Status and number in words. A list that has it leads with it instead of the seats. */
  headline?: string;
  /** Already translated, such as "12 min late". */
  lateText?: string;
  /** For the plan, where the whole sentence doesn't fit: "12 min". */
  lateShort?: string;
  /** Faded on the plan, because a filter leaves it out. */
  dimmed?: boolean;
}

export const isAvailable = ({ status }: PlanTable) => status !== 'unavailable';
