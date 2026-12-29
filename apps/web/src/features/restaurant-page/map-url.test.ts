import { expect, it } from 'vitest';
import { appleMapsUrl, googleMapsUrl, isAppleDevice } from './map-url';

const place = {
  name: 'Füstös & Kanál',
  latitude: 47.5101,
  longitude: 19.0562,
};

it('points both maps at the coordinates', () => {
  const google = new URL(googleMapsUrl(place));
  expect(google.origin + google.pathname).toBe(
    'https://www.google.com/maps/search/',
  );
  expect(Object.fromEntries(google.searchParams)).toEqual({
    api: '1',
    query: '47.5101,19.0562',
  });

  const apple = new URL(appleMapsUrl(place));
  expect(apple.origin).toBe('https://maps.apple.com');
  expect(Object.fromEntries(apple.searchParams)).toEqual({
    ll: '47.5101,19.0562',
    q: 'Füstös & Kanál',
  });
});

it.each([
  ['iPhone', 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X)', true],
  ['iPad or Mac', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', true],
  ['Android', 'Mozilla/5.0 (Linux; Android 16; Pixel 7)', false],
  ['Windows', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', false],
])('recognizes %s', (_name, userAgent, expected) => {
  expect(isAppleDevice(userAgent)).toBe(expected);
});
