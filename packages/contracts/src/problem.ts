import { z } from 'zod';

export const errorCodes = [
  'VALIDATION_FAILED',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'RATE_LIMITED',
  /** The table is booked for an overlapping time, or people already sit at it. */
  'TABLE_TAKEN',
  /** The hold ran out, and the table went to someone else or the time has passed. */
  'HOLD_EXPIRED',
  /** Not a time or a table that can be booked for this party. */
  'NOT_BOOKABLE',
  /** The reservation can't change to the wanted status any more. */
  'WRONG_STATUS',
  /** The same key was sent with another request. */
  'IDEMPOTENCY_KEY_REUSED',
  /** The screen showed an older state than the one saved. */
  'OUTDATED',
  /** A dish is no longer on the menu or has run out. */
  'ITEM_UNAVAILABLE',
  /** An employee has to enter their PIN first. */
  'KIOSK_LOCKED',
  'WRONG_PIN',
  /** Another active employee of the restaurant has this PIN. */
  'PIN_TAKEN',
  /** Guests are coming to the table or sit at it, so it can't be removed. */
  'TABLE_IN_USE',
  /** Nobody has signed in to SmartDine with this email address yet. */
  'ACCOUNT_NOT_FOUND',
  /** The QR code is wrong, or its bill has been closed. */
  'TABLE_CLOSED',
  /** The reservation is confirmed only once its deposit is paid. */
  'DEPOSIT_REQUIRED',
  /** Payments are off, or the amount is too small or already covered. */
  'NOT_PAYABLE',
  /** Another payment for the same bill has been started. */
  'PAYING_ONLINE',
  /** The payment went through before it could be canceled. */
  'ALREADY_PAID',
  /** The guest is already on this restaurant's waitlist for that day. */
  'ALREADY_WAITING',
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
