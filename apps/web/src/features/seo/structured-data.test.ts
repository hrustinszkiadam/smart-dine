import type { Menu, Restaurant } from '@smartdine/contracts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  breadcrumbData,
  organizationData,
  restaurantData,
  restaurantListData,
  serializeData,
  websiteData,
} from './structured-data';

beforeEach(() => vi.stubEnv('APP_URL', 'https://example.test'));
afterEach(() => vi.unstubAllEnvs());

const restaurant: Restaurant = {
  id: '6f3c1d6e-1a77-4d0c-9a0e-0d8f0a4f0001',
  slug: 'kerek-asztal',
  name: 'Kerek Asztal',
  summary: { en: 'Slow stews.', hu: 'Lassú pörköltek.' },
  description: { hu: 'Leírás' },
  city: 'gyor',
  cuisine: 'hungarian',
  priceLevel: 2,
  photo: { src: '/photos/stew.jpg', alt: { en: 'A stew' } },
  updatedAt: '2026-12-01T10:00:00.000Z',
  address: 'Kitalált utca 1',
  postalCode: '9021',
  country: 'HU',
  phone: '+36 96 000 000',
  latitude: 47.68,
  longitude: 17.63,
  timeZone: 'Europe/Budapest',
  defaultLocale: 'hu',
  currency: 'HUF',
  depositPerGuest: null,
  openingHours: [
    { weekday: 1, opens: '11:00', closes: '22:00' },
    { weekday: 2, opens: '11:00', closes: '22:00' },
    { weekday: 5, opens: '18:00', closes: '02:00' },
  ],
  closures: [{ date: '2027-01-01', reason: null }],
  room: { outline: [], features: [] },
  tables: [],
};

const menu: Menu = {
  categories: [
    {
      id: '6f3c1d6e-1a77-4d0c-9a0e-0d8f0a4f0002',
      name: { en: 'Mains', hu: 'Főételek' },
      items: [
        {
          id: '6f3c1d6e-1a77-4d0c-9a0e-0d8f0a4f0003',
          name: { hu: 'Marhapörkölt' },
          description: { en: 'With dumplings.', hu: 'Nokedlivel.' },
          price: { amount: 389000, currency: 'HUF' },
          allergens: [],
          photo: null,
          isAvailable: true,
        },
        {
          id: '6f3c1d6e-1a77-4d0c-9a0e-0d8f0a4f0004',
          name: { en: 'Fish soup', hu: 'Halászlé' },
          description: null,
          price: { amount: 1250, currency: 'EUR' },
          allergens: [],
          photo: null,
          isAvailable: false,
        },
      ],
    },
  ],
};

describe('restaurantData', () => {
  it('describes the place in the language of the page', () => {
    expect(restaurantData(restaurant, menu, 'hu')).toMatchObject({
      '@type': 'Restaurant',
      url: 'https://example.test/hu/r/kerek-asztal',
      name: 'Kerek Asztal',
      description: 'Lassú pörköltek.',
      image: 'https://example.test/photos/stew.jpg',
      servesCuisine: 'Magyar',
      address: {
        streetAddress: 'Kitalált utca 1',
        postalCode: '9021',
        addressLocality: 'Győr',
        addressCountry: 'HU',
      },
      geo: { latitude: 47.68, longitude: 17.63 },
    });
  });

  it('links to the booking page and claims no reviews, which do not exist', () => {
    const data = restaurantData(restaurant, menu, 'en');
    expect(data.acceptsReservations).toBe(true);
    expect(data.potentialAction.target.urlTemplate).toBe(`${data.url}/book`);
    expect(data).not.toHaveProperty('aggregateRating');
  });

  it('joins days with the same hours and marks closures as closed all day', () => {
    const { openingHoursSpecification } = restaurantData(
      restaurant,
      menu,
      'en',
    );
    expect(openingHoursSpecification).toEqual([
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday'],
        opens: '11:00',
        closes: '22:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Friday'],
        opens: '18:00',
        closes: '02:00',
      },
      {
        '@type': 'OpeningHoursSpecification',
        opens: '00:00',
        closes: '00:00',
        validFrom: '2027-01-01',
        validThrough: '2027-01-01',
      },
    ]);
  });

  it('lists the menu with prices in whole units', () => {
    const { hasMenu } = restaurantData(restaurant, menu, 'en');
    expect(hasMenu).toMatchObject({
      '@type': 'Menu',
      url: 'https://example.test/r/kerek-asztal#menu',
      hasMenuSection: [
        {
          name: 'Mains',
          hasMenuItem: [
            {
              name: 'Marhapörkölt',
              description: 'With dumplings.',
              offers: {
                price: 3890,
                priceCurrency: 'HUF',
                availability: 'https://schema.org/InStock',
              },
            },
            {
              name: 'Fish soup',
              offers: {
                price: 12.5,
                priceCurrency: 'EUR',
                availability: 'https://schema.org/OutOfStock',
              },
            },
          ],
        },
      ],
    });
  });
});

it('describes the site and who runs it', () => {
  expect(websiteData('hu')).toMatchObject({
    '@type': 'WebSite',
    url: 'https://example.test/hu',
    inLanguage: 'hu',
  });
  expect(organizationData('https://code.test')).toMatchObject({
    '@type': 'Organization',
    url: 'https://example.test/',
    logo: 'https://example.test/icons/icon-512.png',
    sameAs: ['https://code.test'],
  });
});

it('numbers breadcrumbs and list entries from 1', () => {
  expect(
    breadcrumbData(
      [
        { name: 'Home', path: '/' },
        { name: 'About', path: '/about' },
      ],
      'en',
    ).itemListElement,
  ).toEqual([
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Home',
      item: 'https://example.test/',
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: 'About',
      item: 'https://example.test/about',
    },
  ]);
  expect(restaurantListData([restaurant], 'hu').itemListElement).toEqual([
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Kerek Asztal',
      url: 'https://example.test/hu/r/kerek-asztal',
    },
  ]);
});

it('keeps a text from closing the script element', () => {
  const data = { name: '</script><script>alert(1)</script>' };
  const text = serializeData(data);
  expect(text).not.toContain('<');
  expect(JSON.parse(text)).toEqual(data);
});
