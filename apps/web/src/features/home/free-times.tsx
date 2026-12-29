import { useFormatter, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { clockTime } from '@/lib/clock-time';

export function FreeTimes({
  slug,
  name,
  times,
  bookingHref,
}: {
  slug: string;
  name: string;
  times: readonly string[];
  bookingHref: string;
}) {
  const t = useTranslations('Home.restaurants');
  const format = useFormatter();

  return (
    <ul aria-label={t('times', { name })} className="flex flex-wrap gap-2">
      {times.map((value) => {
        const time = clockTime(format, value);
        return (
          <li key={value}>
            <Link
              href={{
                pathname: bookingHref,
                query: { restaurant: slug, time: value },
              }}
              aria-label={t('book', { time, name })}
              className="inline-flex min-h-11 min-w-16 items-center justify-center rounded-md border-2 border-wall bg-surface px-3 font-semibold text-ink tabular-nums transition-colors duration-200 hover:border-ink"
            >
              {time}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
