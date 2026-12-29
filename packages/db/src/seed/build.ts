import type {
  FloorTable,
  Locale,
  MenuItem,
  OpeningPeriod,
  Restaurant,
  Translated,
} from '@smartdine/contracts';

/** Prices and the deposit are in whole forints or euros. The seed turns them into the smallest unit. */
export type SeedItem = Omit<MenuItem, 'id' | 'price'> & { price: number };

export type SeedTable = Omit<FloorTable, 'id'>;

export interface SeedCategory {
  name: Translated;
  items: SeedItem[];
}

export type SeedRestaurant = Omit<
  Restaurant,
  'id' | 'updatedAt' | 'depositPerGuest' | 'tables'
> & {
  depositPerGuest: number | null;
  tables: SeedTable[];
  menu: SeedCategory[];
};

export const hungary = {
  country: 'HU',
  timeZone: 'Europe/Budapest',
  defaultLocale: 'hu',
  currency: 'HUF',
} as const;

export const austria = {
  country: 'AT',
  timeZone: 'Europe/Vienna',
  defaultLocale: 'en',
  currency: 'EUR',
} as const;

export const open = (
  weekdays: number[],
  opens: string,
  closes: string,
): OpeningPeriod[] => weekdays.map((weekday) => ({ weekday, opens, closes }));

export const category = (
  en: string,
  hu: string,
  items: SeedItem[],
): SeedCategory => ({ name: { en, hu }, items });

export const dish = (
  price: number,
  name: Record<Locale, string>,
  allergens: SeedItem['allergens'],
  description: Translated | null = null,
  extra: Partial<Pick<SeedItem, 'photo' | 'isAvailable'>> = {},
): SeedItem => ({
  price,
  name,
  allergens,
  description,
  photo: null,
  isAvailable: true,
  ...extra,
});
