import { useLocale, useTranslations } from 'next-intl';
import Image from 'next/image';
import { sitePage } from '@/components/site/styles';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { Locale } from '@smartdine/contracts';
import { useClockTime } from './format';

type Localized = Record<Locale, string>;

export interface ShowcaseRestaurant {
  slug: string;
  name: string;
  city: Localized;
  cuisine: Localized;
  summary: Localized;
  priceLevel: 1 | 2 | 3;
  photo: string;
  photoAlt: Localized;
  freeTimes: string[];
}

// One large and four smaller places, in rows of different splits. Sized for up to five.
const places = [
  {
    cell: 'md:col-span-12 lg:col-span-7',
    photo: 'aspect-square md:aspect-video lg:aspect-auto lg:h-112',
    sizes: '(min-width: 1200px) 650px, (min-width: 1024px) 58vw, 100vw',
  },
  {
    cell: 'md:col-span-7 lg:col-span-5',
    photo: 'aspect-3/2 md:aspect-auto md:h-72 lg:h-112',
    sizes: '(min-width: 1200px) 460px, (min-width: 768px) 58vw, 100vw',
  },
  {
    cell: 'md:col-span-5 lg:col-span-4',
    photo: 'aspect-3/2 md:aspect-auto md:h-72',
    sizes: '(min-width: 1200px) 370px, (min-width: 768px) 42vw, 100vw',
  },
  {
    cell: 'md:col-span-5',
    photo: 'aspect-3/2 md:aspect-auto md:h-72',
    sizes: '(min-width: 1200px) 460px, (min-width: 768px) 42vw, 100vw',
  },
  {
    cell: 'md:col-span-7 lg:col-span-3',
    photo: 'aspect-3/2 md:aspect-auto md:h-72',
    sizes: '(min-width: 1200px) 270px, (min-width: 768px) 58vw, 100vw',
  },
];

export function RestaurantShowcase({
  restaurants,
  bookingHref,
}: {
  restaurants: readonly ShowcaseRestaurant[];
  bookingHref: string;
}) {
  const t = useTranslations('Home.restaurants');
  const locale = useLocale();
  const clock = useClockTime();

  return (
    <section
      id="restaurants"
      aria-labelledby="restaurants-title"
      className={cn(sitePage, 'scroll-mt-6 py-12 lg:py-18')}
    >
      <h2 id="restaurants-title" className="type-heading">
        {t('title')}
      </h2>
      {restaurants.length === 0 ? (
        <p className="mt-4 text-on-bg-muted">{t('empty')}</p>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-12">
          {restaurants.map((restaurant, index) => {
            const place = places[index % places.length]!;
            return (
              <li
                key={restaurant.slug}
                className={cn('flex min-w-0 flex-col gap-3', place.cell)}
              >
                <div
                  className={cn(
                    'relative overflow-hidden rounded-lg bg-sunken',
                    place.photo,
                  )}
                >
                  <Image
                    src={restaurant.photo}
                    alt={restaurant.photoAlt[locale]}
                    fill
                    sizes={place.sizes}
                    className="object-cover"
                  />
                </div>
                <div className="flex flex-1 flex-col gap-1">
                  <h3 className={index === 0 ? 'type-heading' : 'type-title'}>
                    {restaurant.name}
                  </h3>
                  <p className="type-small text-on-bg-muted">
                    {[
                      restaurant.cuisine[locale],
                      restaurant.city[locale],
                      t(`price.${restaurant.priceLevel}`),
                    ].join(' · ')}
                  </p>
                  <p className="max-w-[55ch]">{restaurant.summary[locale]}</p>
                </div>
                <ul
                  aria-label={t('times', { name: restaurant.name })}
                  className="flex flex-wrap gap-2"
                >
                  {restaurant.freeTimes.map((time) => (
                    <li key={time}>
                      <Link
                        href={{
                          pathname: bookingHref,
                          query: { restaurant: restaurant.slug, time },
                        }}
                        aria-label={t('book', {
                          time: clock(time),
                          name: restaurant.name,
                        })}
                        className="inline-flex min-h-11 min-w-16 items-center justify-center rounded-md border-2 border-wall bg-surface px-3 font-semibold text-ink tabular-nums transition-colors duration-200 hover:border-ink"
                      >
                        {clock(time)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
