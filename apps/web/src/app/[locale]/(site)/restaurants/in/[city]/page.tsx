import {
  cityNames,
  citySchema,
  minRestaurantsPerPage,
} from '@smartdine/contracts';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PlacePage } from '@/features/restaurants/place-page';
import { getFacets, listRestaurants } from '@/lib/api/restaurants';
import { pageMetadata } from '@/lib/page-metadata';
import { unknownParam } from '@/lib/unknown-param';

// The first visit waits for the finished page, so an unknown city gets a real 404
export const ensureStatic = 'navigation';
export const instant = false;

type Props = PageProps<'/[locale]/restaurants/in/[city]'>;

export function generateStaticParams() {
  return [{ city: unknownParam }];
}

async function load(params: Props['params']) {
  const { data: city } = citySchema.safeParse((await params).city);
  if (!city) notFound();
  const list = await listRestaurants({ city, limit: 50 });
  if (list.total < minRestaurantsPerPage) notFound();
  return { city, restaurants: list.items };
}

export async function generateMetadata({ params }: Props) {
  const { city } = await load(params);
  const t = await getTranslations(`Places.city.${city}`);
  return pageMetadata({
    path: `/restaurants/in/${city}`,
    title: t('title'),
    description: t('description'),
  });
}

export default async function CityPage({ params }: Props) {
  const { city, restaurants } = await load(params);
  const t = await getTranslations(`Places.city.${city}`);

  return (
    <PlacePage
      crumb={{
        name: cityNames[city][await getLocale()],
        path: `/restaurants/in/${city}`,
      }}
      title={t('title')}
      intro={t('intro')}
      restaurants={restaurants}
      facets={await getFacets()}
    />
  );
}
