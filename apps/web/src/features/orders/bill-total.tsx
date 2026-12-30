import type { Tab } from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@/lib/money';

export function BillTotal({ tab: { total, deposit, due } }: { tab: Tab }) {
  const t = useTranslations('Orders');
  const locale = useLocale();
  const line = 'flex justify-between gap-4';

  return (
    <div className="tabular-nums">
      {deposit && (
        <>
          <p className={line}>
            <span>{t('total')}</span>
            <span>{formatMoney(total, locale)}</span>
          </p>
          <p className={line}>
            <span>{t('deposit')}</span>
            <span>
              {formatMoney({ ...deposit, amount: -deposit.amount }, locale)}
            </span>
          </p>
        </>
      )}
      <p className={`${line} type-title`}>
        <span>{t(deposit ? 'due' : 'total')}</span>
        <span>{formatMoney(due, locale)}</span>
      </p>
    </div>
  );
}
