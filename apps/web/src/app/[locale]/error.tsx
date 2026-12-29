'use client';

import { useTranslations } from 'next-intl';

export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useTranslations('Error');

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">{t('title')}</h1>
      <p>{t('description')}</p>
      <button type="button" className="underline" onClick={() => retry()}>
        {t('retry')}
      </button>
    </main>
  );
}
