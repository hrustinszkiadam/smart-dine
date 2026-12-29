import { z } from 'zod';

export const currencies = ['HUF', 'EUR'] as const;
export const currencySchema = z.enum(currencies);
export type Currency = z.infer<typeof currencySchema>;

/** The amount is in the smallest unit, as Stripe counts it: 100 is 1 EUR, and also 1 HUF. */
export const moneySchema = z.object({
  amount: z.number().int(),
  currency: currencySchema,
});
export type Money = z.infer<typeof moneySchema>;
