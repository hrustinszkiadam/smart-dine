'use client';

import { useTranslations } from 'next-intl';
import { sitePage } from '@/components/site/styles';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

export default function ErrorPage({ retry }: { retry: () => void }) {
  const t = useTranslations('Error');

  return (
    <main
      className={cn(
        sitePage,
        'flex flex-1 flex-col items-start gap-4 py-12 lg:py-18',
      )}
    >
      <h1 className="type-display">{t('title')}</h1>
      <p className="max-w-[55ch]">{t('description')}</p>
      <Button className="mt-2" onClick={() => retry()}>
        {t('retry')}
      </Button>
    </main>
  );
}
