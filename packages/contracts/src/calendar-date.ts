import { z } from 'zod';

/** PostgreSQL has no year 0, and no restaurant plans for the year 9999. */
export const calendarDateSchema = z.iso
  .date()
  .refine((date) => date >= '2000-01-01' && date < '2100-01-01');
