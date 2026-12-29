import type { Locale, Money } from '@smartdine/contracts';

/** Forint amounts are shown without decimals, as on any menu in Hungary. */
export function formatMoney({ amount, currency }: Money, locale: Locale) {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(currency === 'HUF' && { maximumFractionDigits: 0 }),
  }).format(amount / 100);
}
