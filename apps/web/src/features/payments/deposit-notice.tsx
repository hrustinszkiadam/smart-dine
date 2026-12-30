import type { Money } from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney } from '@/lib/money';
import { TestCard } from './test-card';

export function DepositNotice({ amount }: { amount: Money }) {
  const t = useTranslations('Payments');
  const locale = useLocale();

  return (
    <section
      aria-label={t('title')}
      className="flex flex-col gap-2 rounded-md border border-line p-4"
    >
      <p>
        <strong className="font-semibold">
          {t('asked', { amount: formatMoney(amount, locale) })}
        </strong>{' '}
        {t('rule')}
      </p>
      <TestCard />
    </section>
  );
}
