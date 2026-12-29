import { cityNames, translate } from '@smartdine/contracts';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { sitePage } from '@/components/site/styles';
import { RestaurantHeader } from '@/features/restaurant-page/restaurant-header';
import { RestaurantInfo } from '@/features/restaurant-page/restaurant-info';
import { RestaurantMenu } from '@/features/restaurant-page/restaurant-menu';
import { RestaurantRoom } from '@/features/restaurant-page/restaurant-room';
import { JsonLd } from '@/features/seo/json-ld';
import { restaurantData } from '@/features/seo/structured-data';
import { getFacets, getMenu, getRestaurant } from '@/lib/api/restaurants';
import { cn } from '@/lib/cn';
import { pageMetadata } from '@/lib/page-metadata';
import { unknownParam } from '@/lib/unknown-param';

// The first visit waits for the finished page, so an unknown slug gets a real 404
export const ensureStatic = 'navigation';
export const instant = false;

type Props = PageProps<'/[locale]/r/[slug]'>;

export function generateStaticParams() {
  return [{ slug: unknownParam }];
}

async function load(params: Props['params']) {
  const { slug } = await params;
  const restaurant = slug === unknownParam ? null : await getRestaurant(slug);
  return restaurant ?? notFound();
}

export async function generateMetadata({ params }: Props) {
  const { slug, name, city, cuisine, summary } = await load(params);
  const locale = await getLocale();
  const t = await getTranslations();
  return pageMetadata({
    path: `/r/${slug}`,
    title: t('Restaurant.title', {
      name,
      kind: t(`Places.cuisine.${cuisine}.kind`),
      city: cityNames[city][locale],
    }),
    description: translate(summary, locale).text,
    image: {
      path: `/r/${slug}/share-image`,
      alt: t('Restaurant.shareImageAlt', { name }),
    },
  });
}

export default async function RestaurantPage({ params }: Props) {
  const restaurant = await load(params);
  const [menu, facets] = await Promise.all([
    getMenu(restaurant.id, restaurant.slug),
    getFacets(),
  ]);

  return (
    <main className="flex-1">
      <JsonLd data={restaurantData(restaurant, menu, await getLocale())} />
      <RestaurantHeader restaurant={restaurant} facets={facets} />
      <RestaurantInfo restaurant={restaurant} />
      <RestaurantRoom restaurant={restaurant} />
      <RestaurantMenu
        menu={menu}
        className={cn(sitePage, 'scroll-mt-6 py-12 lg:py-18')}
      />
    </main>
  );
}
