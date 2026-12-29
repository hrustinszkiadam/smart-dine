import { WifiOff } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Logo } from '@/components/ui/logo';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { clockTime } from '@/lib/clock-time';

const views = {
  floor: '/design/floor',
  cashier: '/design/cashier',
  kitchen: '/design/kitchen',
} as const;

interface ManageBarProps {
  restaurant: { name: string; lang?: string };
  /** Local time of the restaurant, "HH:mm". */
  time: string;
  view: keyof typeof views;
  /** Set while the live connection is lost: the local time it dropped. */
  offlineSince?: string;
  className?: string;
}

export function ManageBar({
  restaurant,
  time,
  view,
  offlineSince,
  className,
}: ManageBarProps) {
  const t = useTranslations('Manage');
  const format = useFormatter();

  return (
    <header
      className={cn(
        'flex shrink-0 flex-wrap items-center gap-x-4 border-b border-line px-4 text-on-bg md:h-16 md:flex-nowrap',
        className,
      )}
    >
      <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3 md:min-w-60">
        <Logo className="max-sm:hidden" />
        <span
          lang={restaurant.lang}
          className="min-w-0 truncate type-title font-stretch-[108%]"
        >
          {restaurant.name}
        </span>
        <span className="type-title font-normal text-on-bg-muted tabular-nums">
          {clockTime(format, time)}
        </span>
      </div>

      <output
        className={cn(
          'flex items-center gap-2 type-small',
          offlineSince
            ? 'rounded-md border-2 border-danger px-3 py-1 font-semibold max-md:order-last max-md:my-2 max-md:w-full'
            : 'shrink-0 text-on-bg-muted',
        )}
      >
        {offlineSince ? (
          <>
            <WifiOff
              aria-hidden
              size={20}
              strokeWidth={1.75}
              className="shrink-0 text-danger"
            />
            {t('reconnecting', { time: clockTime(format, offlineSince) })}
          </>
        ) : (
          <>
            <span aria-hidden className="size-2.5 rounded-full bg-ok" />
            {t('connected')}
          </>
        )}
      </output>

      <nav aria-label={t('views')} className="flex max-md:w-full md:h-full">
        {(Object.keys(views) as (keyof typeof views)[]).map((name) => (
          <Link
            key={name}
            href={views[name]}
            aria-current={name === view ? 'page' : undefined}
            className="flex min-h-12 items-center justify-center border-b-3 border-transparent px-4 font-semibold text-on-bg-muted transition-colors duration-200 hover:text-on-bg focus-visible:-outline-offset-3 aria-[current=page]:border-current aria-[current=page]:text-on-bg max-md:flex-1"
          >
            {t(name)}
          </Link>
        ))}
      </nav>
    </header>
  );
}
