import { z } from 'zod';

export const errorCodes = [
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'RATE_LIMITED',
  /** Someone else booked this table for an overlapping time. */
  'TABLE_TAKEN',
  /** The hold ran out, and the table went to someone else or the time has passed. */
  'HOLD_EXPIRED',
  /** Not a time or a table that can be booked for this party. */
  'NOT_BOOKABLE',
  /** The reservation can't change to the wanted status any more. */
  'WRONG_STATUS',
  /** The same key was sent with another request. */
  'IDEMPOTENCY_KEY_REUSED',
  'INTERNAL',
  'NOT_READY',
] as const;
export type ErrorCode = (typeof errorCodes)[number];

export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.int().min(400).max(599),
  code: z.enum(errorCodes),
  instance: z.string().optional(),
  errors: z.array(z.object({ path: z.string(), code: z.string() })).optional(),
});
export type Problem = z.infer<typeof problemSchema>;
