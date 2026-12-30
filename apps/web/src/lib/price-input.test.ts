import { describe, expect, it } from 'vitest';
import { parsePrice, priceText } from './price-input';

describe('parsePrice', () => {
  it.each([
    ['1990', 'HUF', 199_000],
    ['1 990', 'HUF', 199_000],
    [' 12\u00A0990 ', 'HUF', 1_299_000],
    ['12', 'EUR', 1200],
    ['12,5', 'EUR', 1250],
    ['12.35', 'EUR', 1235],
    ['0', 'EUR', 0],
  ] as const)('reads %s %s', (text, currency, amount) => {
    expect(parsePrice(text, currency)).toBe(amount);
  });

  it.each([
    ['1,990', 'HUF'],
    ['1,990', 'EUR'],
    ['12 50', 'EUR'],
    ['3 99', 'HUF'],
    ['12.5', 'HUF'],
    ['', 'EUR'],
    ['-5', 'EUR'],
    ['free', 'EUR'],
  ] as const)('refuses "%s" %s', (text, currency) => {
    expect(parsePrice(text, currency)).toBeUndefined();
  });

  it('reads back what priceText writes', () => {
    for (const money of [
      { amount: 199_000, currency: 'HUF' },
      { amount: 1235, currency: 'EUR' },
      { amount: 1200, currency: 'EUR' },
    ] as const) {
      expect(parsePrice(priceText(money), money.currency)).toBe(money.amount);
    }
  });
});
