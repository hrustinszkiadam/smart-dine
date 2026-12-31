import { ChevronLeft, ChevronRight, Lock, Wifi, WifiOff } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useStaff } from '@/features/staff/staff-context';
import type { Connection } from '@/features/staff/use-live';
import { localTime } from '@/lib/local-time';

const order = ['queued', 'preparing', 'ready'] as const;

const figure = (chunks: ReactNode) => <b className="text-[1.25em]">{chunks}</b>;

export const barButton =
  'min-h-18 border-surface bg-surface px-3 text-[1em] leading-tight font-bold xl:px-5';

interface KitchenBarProps {
  connection: Connection;
  counts: Record<(typeof order)[number], number>;
  hidden: { older: number; newer: number };
  onScroll: (direction: -1 | 1) => void;
  now: Date;
  timeZone: string;
  /** Stands in the bar from md up and at the bottom of the screen below it. */
  undo: ReactNode;
}

export function KitchenBar({
  connection,
  counts,
  hidden,
  onScroll,
  now,
  timeZone,
  undo,
}: KitchenBarProps) {
  const t = useTranslations('Kitchen');
  const format = useFormatter();
  const { employee, lock } = useStaff();
  const isOnline = !('since' in connection);
  const Icon = isOnline ? Wifi : WifiOff;

  return (
    <header className="contents text-[1rem] font-semibold font-stretch-[85%] tabular-nums md:flex md:h-22 md:shrink-0 md:items-center md:gap-x-3 md:px-4 xl:gap-x-6 xl:px-6 xl:text-[1.5rem] min-[90rem]:text-[1.75rem]">
      <h1 className="sr-only">{t('title')}</h1>
      <ul className="col-start-1 row-start-2 flex flex-wrap gap-x-2 self-center px-4 py-3 whitespace-nowrap md:shrink-0 md:flex-col md:p-0 md:leading-tight lg:flex-row lg:leading-normal xl:gap-x-6">
        {order.map((state) => (
          <li key={state}>
            {t.rich(`count.${state}`, {
              count: counts[state],
              b: figure,
            })}
          </li>
        ))}
      </ul>
      {undo}
      <div className="col-start-2 row-start-2 flex items-center justify-end gap-x-3 pr-4 md:ml-auto md:min-w-0 md:pr-0 xl:gap-x-6">
        {hidden.older > 0 && (
          <Button
            variant="secondary"
            className={barButton}
            aria-label={t('showOlder', { count: hidden.older })}
            onClick={() => onScroll(-1)}
          >
            <ChevronLeft aria-hidden className="size-[1.2em] shrink-0" />
            {t('older', { count: hidden.older })}
          </Button>
        )}
        {hidden.newer > 0 && (
          <Button
            variant="secondary"
            className={barButton}
            aria-label={t('showMore', { count: hidden.newer })}
            onClick={() => onScroll(1)}
          >
            {t('more', { count: hidden.newer })}
            <ChevronRight aria-hidden className="size-[1.2em] shrink-0" />
          </Button>
        )}
        <Button
          variant="quiet"
          className="min-h-18 max-w-[8em] min-w-0 px-2 text-[1em] text-on-bg xl:max-w-[14em]"
          aria-label={t('lock', { name: employee.name })}
          title={t('lock', { name: employee.name })}
          onClick={lock}
        >
          <Lock aria-hidden className="size-[1em] shrink-0" />
          <span className="truncate">{employee.name}</span>
        </Button>
        <p className="flex shrink-0 items-center gap-2 text-on-bg-muted">
          <Icon aria-hidden className="size-[1.1em]" />
          <span className="max-xl:sr-only">
            {t(isOnline ? connection.state : 'offline')}
          </span>
        </p>
        <time
          dateTime={now.toISOString()}
          className="shrink-0 font-bold whitespace-nowrap max-sm:hidden md:text-[1.25em]"
        >
          {localTime(format, now, timeZone)}
        </time>
      </div>
    </header>
  );
}
