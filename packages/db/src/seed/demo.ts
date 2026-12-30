import type { SeedRestaurant } from './build.js';
import { fustosKanal } from './restaurants/fustos-kanal.js';

/** Always open and without a deposit, so that a visitor can book at any hour. */
export const demoRestaurant = (slug: string): SeedRestaurant => ({
  ...fustosKanal,
  slug,
  depositPerGuest: null,
  openingHours: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    opens: '00:00',
    closes: '00:00',
  })),
  closures: [],
});
