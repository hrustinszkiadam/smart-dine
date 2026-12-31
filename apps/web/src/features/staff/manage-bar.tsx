import { Lock, Settings, WifiOff } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { localTime } from '@/lib/local-time';
import { useStaff } from './staff-context';

const views = ['floor', 'cashier', 'kitchen'] as const;

interface ManageBarProps {
  view: (typeof views)[number];
  now: Date;
  timeZone: string;
  /** Set while newer data can't be loaded. */
  outdatedSince?: Date;
}

export function ManageBar({
  view,
  now,
  timeZone,
  outdatedSince,
}: ManageBarProps) {
  const t = useTranslations('Manage');
  const format = useFormatter();
  const { slug, restaurantName, isOwner, employee, lock, connection, resume } =
    useStaff();
  const hasDrafts = Object.values(useStaff().drafts).some(
    ({ length }) => length > 0,
  );
  const outdated = outdatedSince && {
    state: 'lost' as const,
    since: outdatedSince,
  };
  const lost = 'since' in connection ? connection : outdated;

  return (
    <header className="flex shrink-0 flex-wrap items-center gap-x-2 border-b border-line px-4 text-on-bg sm:gap-x-4 lg:h-16 lg:flex-nowrap">
      <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3">
        <Logo className="max-sm:hidden" />
        <span className="min-w-0 truncate type-title font-stretch-[108%]">
          {restaurantName}
        </span>
        <time
          dateTime={now.toISOString()}
          className="type-title font-normal text-on-bg-muted tabular-nums max-sm:hidden"
        >
          {localTime(format, now, timeZone)}
        </time>
      </div>

      <div
        className={cn(
          'flex items-center gap-2 type-small',
          !lost
            ? 'shrink-0 text-on-bg-muted'
            : 'rounded-md border-2 border-danger px-3 py-1 font-semibold max-lg:order-last max-lg:my-2 max-lg:w-full',
        )}
      >
        <output className="flex items-center gap-2">
          {!lost ? (
            <>
              <span
                aria-hidden
                className={cn(
                  'size-2.5 rounded-full',
                  connection.state === 'connected' ? 'bg-ok' : 'bg-line',
                )}
              />
              <span
                className={cn(
                  connection.state === 'connected' && 'max-sm:sr-only',
                )}
              >
                {t(connection.state)}
              </span>
            </>
          ) : (
            <>
              <WifiOff
                aria-hidden
                size={20}
                strokeWidth={1.75}
                className="shrink-0 text-danger"
              />
              {t(lost.state, {
                time: localTime(format, lost.since, timeZone),
              })}
            </>
          )}
        </output>
        {lost?.state === 'paused' && (
          <Button
            variant="quiet"
            size="sm"
            className="ml-auto px-2 underline"
            onClick={resume}
          >
            {t('resume')}
          </Button>
        )}
      </div>

      <Button
        variant="quiet"
        className="max-w-48 min-w-0 px-2"
        aria-label={t('lock', { name: employee.name })}
        title={t('lock', { name: employee.name })}
        onClick={lock}
      >
        <Lock aria-hidden size={18} strokeWidth={1.75} className="shrink-0" />
        <span className="truncate">{employee.name}</span>
      </Button>

      {isOwner && (
        <Button
          asChild
          variant="quiet"
          className="size-12 shrink-0 p-0 [a]:hover:bg-sunken"
        >
          <Link
            href={`/manage/${slug}/menu`}
            aria-label={t('settings')}
            title={t('settings')}
            // The settings are outside of what keeps the orders
            onClick={(event) => {
              const staysHere =
                event.metaKey || event.ctrlKey || event.shiftKey;
              if (staysHere || !hasDrafts) return;
              if (!window.confirm(t('leaveOrder'))) {
                event.preventDefault();
              }
            }}
          >
            <Settings aria-hidden size={20} strokeWidth={1.75} />
          </Link>
        </Button>
      )}

      <nav aria-label={t('views')} className="flex max-lg:w-full lg:h-full">
        {views.map((name) => (
          <Link
            key={name}
            href={`/manage/${slug}/${name}`}
            aria-current={name === view ? 'page' : undefined}
            className="flex min-h-12 items-center justify-center border-b-3 border-transparent px-4 font-semibold text-on-bg-muted transition-colors duration-200 hover:text-on-bg focus-visible:-outline-offset-3 aria-[current=page]:border-current aria-[current=page]:text-on-bg max-lg:flex-1"
          >
            {t(name)}
          </Link>
        ))}
      </nav>
    </header>
  );
}
