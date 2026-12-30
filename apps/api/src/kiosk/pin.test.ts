import { afterEach, expect, it, vi } from 'vitest';
import { createKioskToken, hashPin, readKioskToken } from './pin.js';

const secret = 'a-secret';
const kiosk = { restaurantId: 'mine', sessionId: 'session' };

afterEach(() => vi.useRealTimers());

it('gives the same PIN another hash at every restaurant and with every key', () => {
  const hashes = [
    hashPin(secret, 'mine', '1234'),
    hashPin(secret, 'other', '1234'),
    hashPin('another', 'mine', '1234'),
    hashPin(secret, 'mine', '1235'),
  ];
  expect(new Set(hashes).size).toBe(4);
  expect(hashPin(secret, 'mine', '1234')).toBe(hashes[0]);
});

it('reads a token only where and while it is valid', () => {
  vi.useFakeTimers();
  const token = createKioskToken(secret, { ...kiosk, employeeId: 'anna' });
  expect(readKioskToken(secret, token, kiosk)).toBe('anna');

  for (const [wrongSecret, wrongToken, place] of [
    ['another', token, kiosk],
    [secret, token, { ...kiosk, restaurantId: 'other' }],
    [secret, token, { ...kiosk, sessionId: 'other' }],
    [secret, token.replace('anna', 'bela'), kiosk],
    [secret, token.replace(/\.\d+\./, '.9999999999999.'), kiosk],
    [secret, 'made-up', kiosk],
    [secret, '', kiosk],
  ] as const) {
    expect(readKioskToken(wrongSecret, wrongToken, place)).toBeNull();
  }

  vi.advanceTimersByTime(12 * 60 * 60 * 1000);
  expect(readKioskToken(secret, token, kiosk)).toBeNull();
});
