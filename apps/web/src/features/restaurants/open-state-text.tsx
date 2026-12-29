'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { use, useSyncExternalStore } from 'react';
import { browser } from 'react-dom';
import { cn } from '@/lib/cn';
import { openStateAt, type OpenSpan } from './open-state';

const minute = 60_000;

function everyMinute(onChange: () => void) {
  const timer = setInterval(onChange, minute / 2);
  return () => clearInterval(timer);
}

const currentMinute = () => Math.floor(Date.now() / minute) * minute;

/** Runs only in the browser: the page around it is cached for longer than the answer stays true. */
export function OpenStateText({
  spans,
  timeZone,
}: {
  spans: OpenSpan[];
  timeZone: string;
}) {
  use(browser('Whether a restaurant is open depends on the current time'));
  const now = useSyncExternalStore(everyMinute, currentMinute);
  const t = useTranslations('OpenState');
  const format = useFormatter();
  const state = openStateAt(spans, now, timeZone);

  const time = (value: number) =>
    format.dateTime(value, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    });
  const date = (value: number) =>
    format.dateTime(value, {
      weekday: 'long',
      ...(value - now > 6 * 24 * 60 * minute && {
        month: 'short',
        day: 'numeric',
      }),
      timeZone,
    });

  return (
    <span className={cn('font-semibold', state?.isOpen && 'text-ok')}>
      {!state && t('unknown')}
      {state?.isOpen && t('open', { time: time(state.closesAt) })}
      {state?.isOpen === false &&
        t('closed', {
          day: state.day,
          date: date(state.opensAt),
          time: time(state.opensAt),
        })}
    </span>
  );
}
