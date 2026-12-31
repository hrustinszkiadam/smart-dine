import {
  cityNames,
  cuisineNames,
  minRestaurantsPerPage,
  translate,
  type Restaurant,
  type RestaurantFacets,
} from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { ViewTransition } from 'react';
import { sitePage } from '@/components/site/styles';
import { Button } from '@/components/ui/button';
import { OpenStateNow } from '@/features/restaurants/open-state-now';
import { RestaurantFacts } from '@/features/restaurants/restaurant-facts';
import { Breadcrumbs } from '@/features/seo/breadcrumbs';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';

export function RestaurantHeader({
  restaurant,
  facets,
}: {
  restaurant: Restaurant;
  facets: RestaurantFacets;
}) {
  const t = useTranslations('Restaurant');
  const list = useTranslations('Restaurants');
  const locale = useLocale();
  const { slug, name, city, cuisine, priceLevel, photo } = restaurant;
  const summary = translate(restaurant.summary, locale);
  const alt = translate(photo.alt, locale);
  const cityHasPage = facets.cities.some(
    (facet) => facet.city === city && facet.count >= minRestaurantsPerPage,
  );

  return (
    <header
      className={cn(
        sitePage,
        'grid grid-cols-1 gap-6 pb-12 md:pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-12 lg:pt-12',
      )}
    >
      <ViewTransition name={`photo-${slug}`} share="photo" default="none">
        <div className="relative -mx-4 aspect-3/2 overflow-hidden bg-sunken md:mx-0 md:aspect-video md:rounded-lg lg:order-last lg:aspect-3/2">
          <Image
            src={photo.src}
            alt={alt.text}
            lang={alt.locale}
            fill
            preload
            fetchPriority="high"
            sizes="(min-width: 1200px) 625px, (min-width: 1024px) 55vw, 100vw"
            className="object-cover"
          />
        </div>
      </ViewTransition>
      <div className="flex flex-col items-start gap-4">
        <Breadcrumbs
          crumbs={[
            { name: list('title'), path: '/restaurants' },
            ...(cityHasPage
              ? [
                  {
                    name: cityNames[city][locale],
                    path: `/restaurants/in/${city}`,
                  },
                ]
              : []),
            { name, path: `/r/${slug}` },
          ]}
        />
        <h1 className="type-display break-words hyphens-auto">{name}</h1>
        <RestaurantFacts
          city={cityNames[city][locale]}
          cuisine={cuisineNames[cuisine][locale]}
          priceLevel={priceLevel}
        />
        <p lang={summary.locale} className="max-w-[48ch] type-title">
          {summary.text}
        </p>
        <OpenStateNow restaurant={restaurant} />
        <div className="grid w-full gap-3 sm:flex">
          <Button asChild>
            <Link href={`/r/${slug}/book`}>{t('reserve')}</Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="#menu">{t('seeMenu')}</Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
