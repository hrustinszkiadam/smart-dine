import { ChevronLeft, ChevronRight, Wifi, WifiOff } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import type { TicketState } from './types';

const order: TicketState[] = ['queued', 'preparing', 'ready'];

const figure = (chunks: ReactNode) => <b className="text-[1.25em]">{chunks}</b>;

export const barButton =
  'min-h-18 border-surface bg-surface px-3 text-[1em] leading-tight font-bold xl:px-5';

interface KitchenBarProps {
  counts: Record<TicketState, number>;
  hidden: { older: number; newer: number };
  onScroll: (direction: -1 | 1) => void;
  now: Date;
  timeZone: string;
  isOnline: boolean;
  /** Stands in the bar from md up and at the bottom of the screen below it. */
  undo: ReactNode;
}

export function KitchenBar({
  counts,
  hidden,
  onScroll,
  now,
  timeZone,
  isOnline,
  undo,
}: KitchenBarProps) {
  const t = useTranslations('Kitchen');
  const format = useFormatter();
  const Connection = isOnline ? Wifi : WifiOff;

  return (
    <header className="contents text-[1rem] font-semibold font-stretch-[85%] tabular-nums md:flex md:h-22 md:shrink-0 md:items-center md:gap-x-3 md:px-4 xl:gap-x-6 xl:px-6 xl:text-[1.5rem] min-[90rem]:text-[1.75rem]">
      <h1 className="sr-only">{t('title')}</h1>
      <ul className="col-start-1 row-start-2 flex flex-wrap gap-x-3 self-center px-4 py-3 whitespace-nowrap md:shrink-0 md:flex-col md:p-0 md:leading-tight lg:flex-row lg:leading-normal xl:gap-x-6">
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
        <p className="flex shrink-0 items-center gap-2 text-on-bg-muted">
          <Connection aria-hidden className="size-[1.1em]" />
          <span className="max-xl:sr-only">
            {isOnline ? t('online') : t('offline')}
          </span>
        </p>
        <time
          dateTime={now.toISOString()}
          className="shrink-0 font-bold whitespace-nowrap md:text-[1.25em]"
        >
          {format.dateTime(now, {
            hour: '2-digit',
            hourCycle: 'h23',
            minute: '2-digit',
            timeZone,
          })}
        </time>
      </div>
    </header>
  );
}
