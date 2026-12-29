import type { RestaurantFacets, RestaurantSummary } from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { sitePage } from '@/components/site/styles';
import { Breadcrumbs } from '@/features/seo/breadcrumbs';
import { JsonLd } from '@/features/seo/json-ld';
import { restaurantListData, type Crumb } from '@/features/seo/structured-data';
import { cn } from '@/lib/cn';
import { PlaceLinks } from './place-links';
import { RestaurantGrid } from './restaurant-grid';

/** The page of one city or one cuisine. */
export function PlacePage({
  crumb,
  title,
  intro,
  restaurants,
  facets,
}: {
  /** This page's own, after the list of all restaurants. */
  crumb: Crumb;
  title: string;
  intro: string;
  restaurants: readonly RestaurantSummary[];
  facets: RestaurantFacets;
}) {
  const t = useTranslations('Restaurants');
  const locale = useLocale();

  return (
    <main className={cn(sitePage, 'flex-1 py-6 md:py-12')}>
      <JsonLd data={restaurantListData(restaurants, locale)} />
      <Breadcrumbs
        crumbs={[{ name: t('title'), path: '/restaurants' }, crumb]}
      />
      <h1 className="mt-2 type-display">{title}</h1>
      <p className="mt-4 max-w-[65ch] md:mt-6">{intro}</p>
      <p className="mt-8 mb-6 text-on-bg-muted tabular-nums md:mt-12">
        {t('count', { count: restaurants.length })}
      </p>
      <RestaurantGrid restaurants={restaurants} />
      <PlaceLinks facets={facets} className="mt-12 lg:mt-18" />
    </main>
  );
}
