'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import type { ReactNode } from 'react';
import { PreferencesMenu } from '@/components/site/preferences-menu';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/i18n/navigation';
import { answerOf, api, ApiError, ensureUser } from '@/lib/api/browser';
import { createDemo, getDemo } from '@/lib/api/generated';
import { demoKey, panels } from './panels';

// Most visitors only read the first screen, so the rest loads with the restaurant
const RunningDemo = dynamic(() =>
  import('./running-demo').then((module) => module.RunningDemo),
);

export function DemoPage() {
  const queryClient = useQueryClient();
  const locale = useLocale();
  const current = useQuery({
    queryKey: demoKey,
    queryFn: ({ signal }) => answerOf(getDemo({ client: api, signal })),
  });
  const starting = useMutation({
    mutationFn: async () => {
      await ensureUser();
      return answerOf(createDemo({ client: api, body: { locale } }));
    },
    networkMode: 'always',
    onSuccess: (started) => queryClient.setQueryData(demoKey, started),
  });

  if (current.data?.demo) {
    return (
      <RunningDemo key={current.data.demo.slug} demo={current.data.demo} />
    );
  }
  return (
    <DemoStart
      isStarting={starting.isPending}
      error={starting.error}
      onStart={() => starting.mutate()}
    />
  );
}

function DemoStart({
  isStarting,
  error,
  onStart,
}: {
  isStarting: boolean;
  error: Error | null;
  onStart: () => void;
}) {
  const t = useTranslations('Demo');
  const code = error instanceof ApiError ? error.code : undefined;

  return (
    <div className="flex min-h-dvh flex-col">
      <DemoHeader title={<p className="type-title">{t('title')}</p>} />
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-8 px-4 py-8 md:px-6 lg:gap-10 lg:px-10 lg:py-12">
        <div className="flex max-w-[60ch] flex-col items-start gap-4">
          <h1 className="type-heading">{t('start.title')}</h1>
          <p>{t('start.lead')}</p>
          {code === 'DEMO_BUSY' ? (
            <Busy onRetry={onStart} isRetrying={isStarting} />
          ) : (
            <>
              <Button size="lg" isLoading={isStarting} onClick={onStart}>
                {t('start.open')}
              </Button>
              <output className="sr-only">
                {isStarting && t('start.opening')}
              </output>
              {error && (
                <Notice tone="danger" role="alert">
                  {t(code === 'RATE_LIMITED' ? 'tooMany' : 'failed')}
                </Notice>
              )}
              <p className="type-small text-on-bg-muted">
                {t('start.private')}
              </p>
            </>
          )}
        </div>
        <ul className="grid gap-4 md:grid-cols-3">
          {panels.map((panel) => (
            <li
              key={panel}
              className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 text-ink"
            >
              <h2 className="type-title">{t(`panel.${panel}`)}</h2>
              <p className="type-small text-muted">{t(`about.${panel}`)}</p>
              <div aria-hidden className="flex flex-col gap-2 max-md:hidden">
                <Skeleton className="h-40" />
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}

function Busy({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean;
  onRetry: () => void;
}) {
  const t = useTranslations('Demo.busy');
  const locale = useLocale();

  return (
    <>
      <Notice
        tone="info"
        role="alert"
        action={
          <Button
            variant="secondary"
            size="sm"
            isLoading={isRetrying}
            onClick={onRetry}
          >
            {t('retry')}
          </Button>
        }
      >
        {t('text')}
      </Notice>
      <video
        controls
        muted
        playsInline
        preload="metadata"
        aria-label={t('recording')}
        src={`/recordings/demo-${locale}.mp4`}
        className="aspect-16/10 w-full rounded-lg border border-line"
      />
    </>
  );
}

export function DemoHeader({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  const t = useTranslations('Demo');

  return (
    <header className="flex min-h-14 shrink-0 items-center gap-3 border-b border-line px-4">
      <Link href="/" aria-label={t('home')} className="rounded-md p-1">
        <Logo />
      </Link>
      <div className="min-w-0 flex-1 truncate">{title}</div>
      {children}
      <PreferencesMenu className="mr-0" />
    </header>
  );
}
