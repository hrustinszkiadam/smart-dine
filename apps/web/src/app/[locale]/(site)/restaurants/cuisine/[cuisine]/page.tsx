import {
  cuisineNames,
  cuisineSchema,
  minRestaurantsPerPage,
} from '@smartdine/contracts';
import { getLocale, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { PlacePage } from '@/features/restaurants/place-page';
import { getFacets, listRestaurants } from '@/lib/api/restaurants';
import { pageMetadata } from '@/lib/page-metadata';
import { unknownParam } from '@/lib/unknown-param';

// The first visit waits for the finished page, so an unknown cuisine gets a real 404
export const ensureStatic = 'navigation';
export const instant = false;

type Props = PageProps<'/[locale]/restaurants/cuisine/[cuisine]'>;

export function generateStaticParams() {
  return [{ cuisine: unknownParam }];
}

async function load(params: Props['params']) {
  const { data: cuisine } = cuisineSchema.safeParse((await params).cuisine);
  if (!cuisine) notFound();
  const list = await listRestaurants({ cuisine, limit: 50 });
  if (list.total < minRestaurantsPerPage) notFound();
  return { cuisine, restaurants: list.items };
}

export async function generateMetadata({ params }: Props) {
  const { cuisine } = await load(params);
  const t = await getTranslations(`Places.cuisine.${cuisine}`);
  return pageMetadata({
    path: `/restaurants/cuisine/${cuisine}`,
    title: t('title'),
    description: t('description'),
  });
}

export default async function CuisinePage({ params }: Props) {
  const { cuisine, restaurants } = await load(params);
  const t = await getTranslations(`Places.cuisine.${cuisine}`);

  return (
    <PlacePage
      crumb={{
        name: cuisineNames[cuisine][await getLocale()],
        path: `/restaurants/cuisine/${cuisine}`,
      }}
      title={t('title')}
      intro={t('intro')}
      restaurants={restaurants}
      facets={await getFacets()}
    />
  );
}
