import { cityNames, cuisineNames, translate } from '@smartdine/contracts';
import { getLocale, getTranslations } from 'next-intl/server';
import { sitePage, textLink } from '@/components/site/styles';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadFailed } from '@/features/restaurants/load-failed';
import { OpenStateNow } from '@/features/restaurants/open-state-now';
import { PlaceLinks } from '@/features/restaurants/place-links';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { loadHome } from './home-data';
import { RestaurantShowcase } from './restaurant-showcase';

export async function HomeRestaurants() {
  const locale = await getLocale();
  const t = await getTranslations('Home.featured');
  const home = await loadHome();

  if (!home) {
    return (
      <section className={cn(sitePage, 'py-12 lg:py-18')}>
        <LoadFailed path="/" />
      </section>
    );
  }

  return (
    <RestaurantShowcase
      title={t('title')}
      empty={t('empty')}
      restaurants={home.restaurants.map((restaurant) => ({
        slug: restaurant.slug,
        name: restaurant.name,
        city: cityNames[restaurant.city][locale],
        cuisine: cuisineNames[restaurant.cuisine][locale],
        summary: translate(restaurant.summary, locale),
        priceLevel: restaurant.priceLevel,
        photo: {
          src: restaurant.photo.src,
          alt: translate(restaurant.photo.alt, locale),
        },
        href: `/r/${restaurant.slug}`,
        now: <OpenStateNow restaurant={restaurant} />,
      }))}
    >
      <p className="mt-8">
        <Link href="/restaurants" className={textLink}>
          {t('all')}
        </Link>
      </p>
      <PlaceLinks facets={home.facets} className="mt-8 lg:mt-12" />
    </RestaurantShowcase>
  );
}

export function HomeRestaurantsSkeleton() {
  return (
    <div className={cn(sitePage, 'py-12 lg:py-18')}>
      <Skeleton className="h-8 w-64" />
      <div className="mt-6 grid gap-6 md:grid-cols-12">
        <Skeleton className="h-112 rounded-lg md:col-span-7" />
        <Skeleton className="h-112 rounded-lg md:col-span-5" />
      </div>
    </div>
  );
}
