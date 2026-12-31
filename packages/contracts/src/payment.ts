import { z } from 'zod';
import { locales } from './locale.js';
import { moneySchema } from './money.js';

export const paymentPurposes = ['deposit', 'bill'] as const;
export type PaymentPurpose = (typeof paymentPurposes)[number];

/** A refund leaves a payment `paid` and only sets the amount that goes back. */
export const paymentStatuses = ['open', 'paid', 'canceled'] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

export const depositStatuses = ['due', 'paid', 'returned'] as const;
export const depositSchema = z.object({
  amount: moneySchema,
  /** `due` until it is paid. `returned` once all of it goes back to the guest. */
  status: z.enum(depositStatuses),
});
export type Deposit = z.infer<typeof depositSchema>;

/** Stripe's page to pay on, or the site's own one if the payment has already gone through. */
export const checkoutSchema = z.object({ url: z.url() });
export type Checkout = z.infer<typeof checkoutSchema>;

/** The language of Stripe's page. */
export const tableCheckoutSchema = z.object({ locale: z.enum(locales) });
export type TableCheckout = z.infer<typeof tableCheckoutSchema>;
