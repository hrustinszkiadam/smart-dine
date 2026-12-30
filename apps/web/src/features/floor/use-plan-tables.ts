import { useFormatter, useTranslations } from 'next-intl';
import type { PlanTable } from '@/features/floor-plan/types';
import { localTime } from '@/lib/local-time';
import { minutesSince, type TableState } from './floor-state';

/** Puts the state of each table in the words and numbers that the plan shows. */
export function usePlanTables(
  states: readonly TableState[],
  now: Date,
  timeZone: string,
): PlanTable[] {
  const t = useTranslations('Floor');
  const format = useFormatter();

  return states.map(({ table, status, visit, arrival, lateMinutes }) => {
    const item: PlanTable = { table, status };
    if (lateMinutes) {
      item.lateText = t('late', { count: lateMinutes });
      item.lateShort = t('minutes', { count: lateMinutes });
    }
    if (visit?.tab.payingSince) {
      const count = minutesSince(visit.tab.payingSince, now);
      item.detail = t('minutes', { count });
      item.shortDetail = t('minutesShort', { count });
      item.longDetail = t('billSince', { count });
      item.headline = item.longDetail;
      return item;
    }
    if (visit) {
      item.detail = String(visit.guests);
      item.longDetail = t('guests', { count: visit.guests });
    } else if (arrival) {
      item.detail = localTime(format, arrival.startsAt, timeZone);
      if (status === 'free') {
        item.longDetail = t('nextAt', { time: item.detail });
      }
    }
    item.headline = [t(`status.${status}`), item.longDetail ?? item.detail]
      .filter(Boolean)
      .join(' · ');
    return item;
  });
}
