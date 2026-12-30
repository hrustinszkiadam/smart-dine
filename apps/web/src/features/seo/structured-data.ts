import {
  cityNames,
  cuisineNames,
  translate,
  type Locale,
  type Menu,
  type OpeningPeriod,
  type Restaurant,
  type RestaurantSummary,
} from '@smartdine/contracts';
import { assetUrl, pageUrl } from '@/lib/page-metadata';

const context = 'https://schema.org';

const dayNames = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export function websiteData(locale: Locale) {
  return {
    '@context': context,
    '@type': 'WebSite',
    name: 'SmartDine',
    url: pageUrl('/', locale),
    inLanguage: locale,
  };
}

export function organizationData(codeUrl: string) {
  return {
    '@context': context,
    '@type': 'Organization',
    name: 'SmartDine',
    url: pageUrl('/', 'en'),
    logo: assetUrl('/icons/icon-512.png'),
    sameAs: [codeUrl],
  };
}

export interface Crumb {
  name: string;
  path: string;
}

export function breadcrumbData(crumbs: readonly Crumb[], locale: Locale) {
  return {
    '@context': context,
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(({ name, path }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      item: pageUrl(path, locale),
    })),
  };
}

export function restaurantListData(
  restaurants: readonly Pick<RestaurantSummary, 'name' | 'slug'>[],
  locale: Locale,
) {
  return {
    '@context': context,
    '@type': 'ItemList',
    itemListElement: restaurants.map(({ name, slug }, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name,
      url: pageUrl(`/r/${slug}`, locale),
    })),
  };
}

export function restaurantData(
  restaurant: Restaurant,
  menu: Menu,
  locale: Locale,
) {
  const url = pageUrl(`/r/${restaurant.slug}`, locale);
  return {
    '@context': context,
    '@type': 'Restaurant',
    '@id': url,
    url,
    name: restaurant.name,
    description: translate(restaurant.summary, locale).text,
    image: assetUrl(restaurant.photo.src),
    address: {
      '@type': 'PostalAddress',
      streetAddress: restaurant.address,
      postalCode: restaurant.postalCode,
      addressLocality: cityNames[restaurant.city][locale],
      addressCountry: restaurant.country,
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: restaurant.latitude,
      longitude: restaurant.longitude,
    },
    openingHoursSpecification: openingHoursData(restaurant),
    servesCuisine: cuisineNames[restaurant.cuisine][locale],
    acceptsReservations: true,
    potentialAction: {
      '@type': 'ReserveAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${url}/book`,
        inLanguage: locale,
        actionPlatform: [
          'https://schema.org/DesktopWebPlatform',
          'https://schema.org/MobileWebPlatform',
        ],
      },
      result: { '@type': 'FoodEstablishmentReservation' },
    },
    hasMenu: menuData(menu, `${url}#menu`, locale),
  };
}

function openingHoursData({
  openingHours,
  closures,
}: Pick<Restaurant, 'openingHours' | 'closures'>) {
  const byTimes = Map.groupBy(
    openingHours,
    ({ opens, closes }: OpeningPeriod) => `${opens}-${closes}`,
  );
  return [
    ...[...byTimes.values()].map((periods) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: periods.map(({ weekday }) => dayNames[weekday - 1]),
      opens: periods[0]!.opens,
      closes: periods[0]!.closes,
    })),
    // Google reads midnight to midnight as closed all day
    ...closures.map(({ date }) => ({
      '@type': 'OpeningHoursSpecification',
      opens: '00:00',
      closes: '00:00',
      validFrom: date,
      validThrough: date,
    })),
  ];
}

function menuData(menu: Menu, url: string, locale: Locale) {
  return {
    '@type': 'Menu',
    url,
    inLanguage: locale,
    hasMenuSection: menu.categories.map(({ name, items }) => ({
      '@type': 'MenuSection',
      name: translate(name, locale).text,
      hasMenuItem: items.map((item) => ({
        '@type': 'MenuItem',
        name: translate(item.name, locale).text,
        ...(item.description && {
          description: translate(item.description, locale).text,
        }),
        offers: {
          '@type': 'Offer',
          price: item.price.amount / 100,
          priceCurrency: item.price.currency,
          availability: `${context}/${item.isAvailable ? 'InStock' : 'OutOfStock'}`,
        },
      })),
    })),
  };
}

/** Without "<", no text in the data can close the script element. */
export function serializeData(data: object) {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}
