import { useTranslations } from 'next-intl';
import { Suspense } from 'react';
import { LanguageSwitch } from '@/features/preferences/language-switch';
import { ThemeSwitch } from '@/features/preferences/theme-switch';
import { ApiStatus } from '@/features/api-status/api-status';

export default function HomePage() {
  const t = useTranslations();

  return (
    <main className="mx-auto max-w-xl space-y-6 p-6">
      <h1 className="type-display">{t('Home.title')}</h1>
      <p>{t('Home.intro')}</p>
      <section className="space-y-2">
        <h2 className="type-title">{t('ApiStatus.title')}</h2>
        <Suspense fallback={<output>{t('ApiStatus.loading')}</output>}>
          <ApiStatus />
        </Suspense>
      </section>
      <div className="flex flex-wrap gap-3">
        <LanguageSwitch />
        <ThemeSwitch />
      </div>
    </main>
  );
}
