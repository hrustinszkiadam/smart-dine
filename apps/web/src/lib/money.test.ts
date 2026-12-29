import { expect, it } from 'vitest';
import { formatMoney } from './money';

const plainSpaces = (text: string) => text.replaceAll(/\s/g, ' ');

it.each([
  [{ amount: 1249000, currency: 'HUF' }, 'hu', '12 490 Ft'],
  [{ amount: 249000, currency: 'HUF' }, 'en', 'HUF 2,490'],
  [{ amount: 1250, currency: 'EUR' }, 'en', '€12.50'],
  [{ amount: 1200, currency: 'EUR' }, 'hu', '12,00 EUR'],
] as const)('writes %j in %s as %s', (money, locale, text) => {
  expect(plainSpaces(formatMoney(money, locale))).toBe(text);
});
