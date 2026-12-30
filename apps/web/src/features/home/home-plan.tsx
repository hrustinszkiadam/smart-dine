import { getLocale, getTranslations } from 'next-intl/server';
import { cityNames } from '@smartdine/contracts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { FloorPreview } from '@/features/floor-plan/floor-preview';
import { OpenStateNow } from '@/features/restaurants/open-state-now';
import { Link } from '@/i18n/navigation';
import { loadHome } from './home-data';

export async function HomePlan() {
  const restaurant = (await loadHome())?.restaurants[0];
  if (!restaurant) return null;

  const locale = await getLocale();
  const t = await getTranslations('Home.welcome');
  const { name, slug, city, room, tables } = restaurant;

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <p className="type-title">
          <Link
            href={`/r/${slug}`}
            className="underline-offset-4 hover:underline"
          >
            {name}, {cityNames[city][locale]}
          </Link>
        </p>
        <OpenStateNow restaurant={restaurant} />
      </div>
      <FloorPreview
        room={room}
        tables={tables.map((table) => ({ table, status: 'free' }))}
        label={t('planLabel', { name })}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-on-bg-muted">
          {t('tables', {
            count: tables.length,
            max: Math.max(...tables.map(({ seats }) => seats)),
          })}
        </p>
        <Button asChild variant="secondary">
          <Link href={`/r/${slug}/book`}>{t('reserve')}</Link>
        </Button>
      </div>
    </div>
  );
}

export function HomePlanSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Skeleton className="h-6 w-48" />
      <Skeleton className="aspect-[14/9] h-auto min-h-64 w-full rounded-lg" />
      <Skeleton className="h-12 w-full" />
    </div>
  );
}
