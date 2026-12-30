import { expect, it } from 'vitest';
import { guestDetailsSchema, reservationTransitions } from './reservation.js';
import { statusesBefore } from './transitions.js';

it('only lets a hold or a confirmed reservation be cancelled', () => {
  expect(statusesBefore(reservationTransitions, 'cancelled')).toEqual([
    'held',
    'confirmed',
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
