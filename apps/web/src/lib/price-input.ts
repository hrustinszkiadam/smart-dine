import type { Money } from '@smartdine/contracts';

/** Forints have no decimals here, because a menu doesn't show them. */
const patterns = {
  HUF: /^\d{1,6}$/,
  EUR: /^\d{1,6}([.,]\d{1,2})?$/,
};

/** Undefined when it isn't a price. "1,990" is refused, because it could mean two things. */
export function parsePrice(
  text: string,
  currency: Money['currency'],
): number | undefined {
  const digits = text.replace(/\s/g, '');
  if (!patterns[currency].test(digits)) return undefined;
  return Math.round(Number(digits.replace(',', '.')) * 100);
}

export function priceText({ amount, currency }: Money): string {
  return amount % 100 === 0 || currency === 'HUF'
    ? String(Math.round(amount / 100))
    : (amount / 100).toFixed(2);
}
