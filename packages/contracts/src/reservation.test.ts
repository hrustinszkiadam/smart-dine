import { expect, it } from 'vitest';
import { guestDetailsSchema, reservationTransitions } from './reservation.js';
import { statusesBefore } from './transitions.js';

it('lets a reservation be cancelled until the guests are seated', () => {
  expect(statusesBefore(reservationTransitions, 'cancelled')).toEqual([
    'held',
    'confirmed',
    'expired',
  ]);
  expect(statusesBefore(reservationTransitions, 'confirmed')).toEqual([
    'held',
    'expired',
  ]);
  expect(statusesBefore(reservationTransitions, 'seated')).toEqual([
    'confirmed',
  ]);
});

it.each(['completed', 'cancelled', 'no_show'] as const)(
  'has no way back from %s',
  (status) => {
    expect(reservationTransitions[status]).toEqual([]);
  },
);

it('trims the details and refuses a phone number that is too short', () => {
  const details = {
    name: ' Kovács Anna ',
    email: ' anna@example.com ',
    phone: '+36 30 123 4567',
  };
  expect(guestDetailsSchema.parse(details)).toEqual({
    name: 'Kovács Anna',
    email: 'anna@example.com',
    phone: '+36 30 123 4567',
    note: '',
  });
  expect(
    guestDetailsSchema.safeParse({ ...details, phone: '+36 30' }).success,
  ).toBe(false);
});
