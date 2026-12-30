import type { Tab } from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@/lib/money';

export function BillTotal({ tab }: { tab: Tab }) {
  const t = useTranslations('Orders');
  return (
    <p className="flex justify-between gap-4 type-title tabular-nums">
      <span>{t('total')}</span>
      <span>{formatMoney(tab.total, useLocale())}</span>
    </p>
  );
}
