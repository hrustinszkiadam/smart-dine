import {
  cityNames,
  cuisineNames,
  translate,
  type RestaurantSummary,
} from '@smartdine/contracts';
import { useLocale } from 'next-intl';
import Image from 'next/image';
import { ViewTransition } from 'react';
import { PendingLink } from '@/components/site/pending-link';
import { RestaurantFacts } from './restaurant-facts';

export function RestaurantGrid({
  restaurants,
}: {
  restaurants: readonly RestaurantSummary[];
}) {
  const locale = useLocale();

  return (
    <ul className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
      {restaurants.map((restaurant, index) => {
        const alt = translate(restaurant.photo.alt, locale);
        const summary = translate(restaurant.summary, locale);
        return (
          <li
            key={restaurant.slug}
            className="group relative flex min-w-0 flex-col gap-3"
          >
            <ViewTransition
              name={`photo-${restaurant.slug}`}
              share="photo"
              default="none"
            >
              <div className="relative aspect-3/2 overflow-hidden rounded-lg bg-sunken transition-[scale] duration-200 group-active:scale-[0.98] group-active:duration-[120ms]">
                <Image
                  src={restaurant.photo.src}
                  alt={alt.text}
                  lang={alt.locale}
                  fill
                  sizes="(min-width: 1200px) 360px, (min-width: 1024px) 32vw, (min-width: 640px) 48vw, 100vw"
                  loading={index < 3 ? 'eager' : 'lazy'}
                  className="object-cover"
                />
              </div>
            </ViewTransition>
            <div className="flex flex-col gap-1">
              <h2 className="type-title">
                <PendingLink href={`/r/${restaurant.slug}`}>
                  {restaurant.name}
                </PendingLink>
              </h2>
              <RestaurantFacts
                city={cityNames[restaurant.city][locale]}
                cuisine={cuisineNames[restaurant.cuisine][locale]}
                priceLevel={restaurant.priceLevel}
              />
              <p lang={summary.locale} className="max-w-[55ch]">
                {summary.text}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
