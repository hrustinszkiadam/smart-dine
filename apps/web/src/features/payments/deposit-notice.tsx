import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { TestCard } from './test-card';

export function DepositNotice({ children }: { children?: ReactNode }) {
  const t = useTranslations('Payments');
  return (
    <section
      aria-label={t('title')}
      className="flex flex-col gap-2 rounded-md border border-line p-4"
    >
      <p>
        {children && <strong className="font-semibold">{children} </strong>}
        {t('rule')}
      </p>
      <TestCard />
    </section>
  );
}
