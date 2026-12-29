import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { ApiStatus } from '@/features/api-status/api-status';

export default function HomePage() {
  const t = useTranslations();

  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">{t('Home.title')}</h1>
      <p>{t('Home.intro')}</p>
      <section className="space-y-2">
        <h2 className="text-lg font-medium">{t('ApiStatus.title')}</h2>
        <Suspense fallback={<output>{t('ApiStatus.loading')}</output>}>
          <ApiStatus />
        </Suspense>
      </section>
    </main>
  );
}
