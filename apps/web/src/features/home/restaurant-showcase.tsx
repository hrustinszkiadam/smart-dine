import type { Locale } from '@smartdine/contracts';
import Image from 'next/image';
import { type ReactNode, ViewTransition } from 'react';
import { sitePage } from '@/components/site/styles';
import { PendingLink } from '@/components/site/pending-link';
import { RestaurantFacts } from '@/features/restaurants/restaurant-facts';
import { cn } from '@/lib/cn';

interface Text {
  text: string;
  locale: Locale;
}

export interface ShowcaseRestaurant {
  slug: string;
  name: string;
  city: string;
  cuisine: string;
  summary: Text;
  priceLevel: number;
  photo: { src: string; alt: Text };
  href?: string;
  /** What helps to decide right now, such as free times. */
  now: ReactNode;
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
  title,
  empty,
  restaurants,
  children,
}: {
  title: string;
  empty: string;
  restaurants: readonly ShowcaseRestaurant[];
  children?: ReactNode;
}) {
  return (
    <section
      id="restaurants"
      aria-labelledby="restaurants-title"
      className={cn(sitePage, 'scroll-mt-6 py-12 lg:py-18')}
    >
      <h2 id="restaurants-title" className="type-heading">
        {title}
      </h2>
      {restaurants.length === 0 ? (
        <p className="mt-4 text-on-bg-muted">{empty}</p>
      ) : (
        <ul className="mt-6 grid grid-cols-1 gap-x-6 gap-y-12 md:grid-cols-12">
          {restaurants.map((restaurant, index) => {
            const place = places[index % places.length]!;
            const { slug, name, href, photo, summary, now } = restaurant;
            return (
              <li
                key={slug}
                className={cn(
                  'group relative flex min-w-0 flex-col gap-3',
                  place.cell,
                )}
              >
                <ViewTransition
                  name={`photo-${slug}`}
                  share="photo"
                  default="none"
                >
                  <div
                    className={cn(
                      'relative overflow-hidden rounded-lg bg-sunken transition-[scale] duration-200 group-active:scale-[0.98] group-active:duration-[120ms]',
                      place.photo,
                    )}
                  >
                    <Image
                      src={photo.src}
                      alt={photo.alt.text}
                      lang={photo.alt.locale}
                      fill
                      sizes={place.sizes}
                      className="object-cover"
                    />
                  </div>
                </ViewTransition>
                <div className="flex flex-1 flex-col gap-1">
                  <h3 className={index === 0 ? 'type-heading' : 'type-title'}>
                    {href ? (
                      <PendingLink href={href}>{name}</PendingLink>
                    ) : (
                      name
                    )}
                  </h3>
                  <RestaurantFacts {...restaurant} />
                  <p lang={summary.locale} className="max-w-[55ch]">
                    {summary.text}
                  </p>
                </div>
                {now}
              </li>
            );
          })}
        </ul>
      )}
      {children}
    </section>
  );
}
