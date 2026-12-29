import type { RestaurantFacets, RestaurantList } from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { sitePage, textLink } from '@/components/site/styles';
import { Button } from '@/components/ui/button';
import {
  readCursor,
  readFilters,
  restaurantsPath,
  type RestaurantFilters,
} from '@/features/restaurants/filters';
import { LoadFailed } from '@/features/restaurants/load-failed';
import { PlaceLinks } from '@/features/restaurants/place-links';
import { RestaurantGrid } from '@/features/restaurants/restaurant-grid';
import { RestaurantSearch } from '@/features/restaurants/restaurant-search';
import { Breadcrumbs } from '@/features/seo/breadcrumbs';
import { JsonLd } from '@/features/seo/json-ld';
import { restaurantListData } from '@/features/seo/structured-data';
import { Link } from '@/i18n/navigation';
import { getFacets, listRestaurants } from '@/lib/api/restaurants';
import { cn } from '@/lib/cn';
import { pageMetadata } from '@/lib/page-metadata';

// Streamed results would stay hidden without JavaScript, so the page waits for them
export const instant = false;

const pageSize = 12;

/** Every filtered address names the plain list as the original. */
export async function generateMetadata() {
  const t = await getTranslations('Restaurants');
  return pageMetadata({
    path: '/restaurants',
    title: t('title'),
    description: t('description'),
  });
}

async function load(query: Parameters<typeof listRestaurants>[0]) {
  try {
    const [list, facets] = await Promise.all([
      listRestaurants(query),
      getFacets(),
    ]);
    return { list, facets };
  } catch (error) {
    console.error('The restaurant list could not be loaded', error);
    return null;
  }
}

export default async function RestaurantsPage({
  searchParams,
}: PageProps<'/[locale]/restaurants'>) {
  const params = await searchParams;
  const filters = readFilters(params);
  const cursor = readCursor(params);

  const t = await getTranslations('Restaurants');
  const loaded = await load({ ...filters, cursor, limit: pageSize });

  return (
    <main className={cn(sitePage, 'flex-1 py-6 md:py-12')}>
      <Breadcrumbs crumbs={[{ name: t('title'), path: '/restaurants' }]} />
      <h1 className="mt-2 type-display">{t('title')}</h1>
      <div className="mt-6">
        <RestaurantSearch
          filters={filters}
          withText
          className="grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]"
        />
      </div>

      {loaded ? (
        <Results {...loaded} filters={filters} isFirstPage={!cursor} />
      ) : (
        <div className="mt-8">
          <LoadFailed path={restaurantsPath(filters, cursor)} />
        </div>
      )}
    </main>
  );
}

function Results({
  list,
  facets,
  filters,
  isFirstPage,
}: {
  list: RestaurantList;
  facets: RestaurantFacets;
  filters: RestaurantFilters;
  isFirstPage: boolean;
}) {
  const t = useTranslations('Restaurants');
  const locale = useLocale();
  const isFiltered = Object.values(filters).some(Boolean);

  return (
    <>
      {list.items.length === 0 ? (
        <section className="mt-12 flex flex-col items-start gap-3">
          <h2 className="type-heading">{t('empty.title')}</h2>
          <p className="max-w-[55ch]">{t('empty.text')}</p>
          <Button asChild variant="secondary" className="mt-2">
            <Link href="/restaurants">{t('empty.all')}</Link>
          </Button>
        </section>
      ) : (
        <>
          <div className="mt-8 mb-4 flex min-h-11 flex-wrap items-center gap-x-6">
            <p className="text-on-bg-muted tabular-nums">
              {t('count', { count: list.total })}
            </p>
            {isFiltered && (
              <Link href="/restaurants" className={textLink}>
                {t('search.clear')}
              </Link>
            )}
          </div>
          <JsonLd data={restaurantListData(list.items, locale)} />
          <RestaurantGrid restaurants={list.items} />
        </>
      )}

      {(!isFirstPage || list.nextCursor) && (
        <p className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3">
          {list.nextCursor && (
            <Button asChild variant="secondary">
              <Link href={restaurantsPath(filters, list.nextCursor)}>
                {t('next')}
              </Link>
            </Button>
          )}
          {!isFirstPage && (
            <Link href={restaurantsPath(filters)} className={textLink}>
              {t('first')}
            </Link>
          )}
        </p>
      )}
      <PlaceLinks facets={facets} className="mt-12 lg:mt-18" />
    </>
  );
}
