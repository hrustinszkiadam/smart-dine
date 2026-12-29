import { useTranslations } from 'next-intl';
import type { PlanTable } from './types';

/** What a screen reader hears for a table. */
export function useDescribeTable() {
  const t = useTranslations('FloorPlan');
  return ({ table, status, detail, longDetail, lateText }: PlanTable) =>
    [
      t('table', { label: table.label }),
      t('seats', { count: table.seats }),
      t(`status.${status}`),
      longDetail ?? detail,
      lateText,
    ]
      .filter(Boolean)
      .join(', ');
}
