import { useTranslations } from 'next-intl';
import type { PlanTable } from './types';

/** What a screen reader hears for a table: first what the plan shows, then the rest. */
export function useDescribeTable() {
  const t = useTranslations('FloorPlan');
  return ({ table, status, detail, longDetail, lateText }: PlanTable) =>
    [
      t('table', { label: table.label }),
      longDetail ?? detail,
      lateText,
      t(`status.${status}`),
      t('seats', { count: table.seats }),
    ]
      .filter(Boolean)
      .join(', ');
}
