'use client';

import type { Me } from '@smartdine/contracts';
import { useQuery } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { Notice } from '@/components/ui/notice';
import { SignIn } from '@/features/account/sign-in';
import { usePathname } from '@/i18n/navigation';
import { getCurrentUser } from '@/lib/api/browser';

export type Membership = Me['memberships'][number];

/** Lets the accounts in that belong to the restaurant in the address. */
export function MemberGate({
  children,
}: {
  children: (membership: Membership, userId: string) => ReactNode;
}) {
  const t = useTranslations('Manage.gate');
  const { slug } = useParams<{ slug: string }>();
  const signInTexts = useTranslations('SignIn');
  const query = useSearchParams();
  const hasSignInFailed = query.has('error');
  const pathname = usePathname();
  const me = useQuery({ queryKey: ['me'], queryFn: getCurrentUser });

  const kept = new URLSearchParams(query);
  kept.delete('error');
  const returnTo = kept.size > 0 ? `${pathname}?${kept}` : pathname;

  if (me.isPending) return <StaffLoading />;
  if (!me.data) {
    return <LoadingFailed isRetrying={me.isFetching} onRetry={me.refetch} />;
  }
  const { user, providers, memberships } = me.data;
  const membership = memberships.find((own) => own.slug === slug);
  if (user && membership) return children(membership, user.id);
  return (
    <GateMessage
      title={t('title')}
      text={
        user && !user.isAnonymous
          ? t('noAccess', { email: user.email })
          : t('signIn')
      }
    >
      {hasSignInFailed && (
        <Notice tone="danger" role="alert">
          {signInTexts('failed')}
        </Notice>
      )}
      <SignIn providers={providers} returnTo={returnTo} />
    </GateMessage>
  );
}

export function StaffLoading() {
  const t = useTranslations('Manage.gate');
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <output className="flex flex-col items-center gap-4">
        <Logo className="animate-skeleton" />
        {t('loading')}
      </output>
    </main>
  );
}

export function LoadingFailed({
  isRetrying,
  onRetry,
}: {
  isRetrying: boolean;
  onRetry: () => unknown;
}) {
  const t = useTranslations('Manage.gate');
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg items-center p-4">
      <Notice
        tone="danger"
        role="alert"
        className="w-full"
        action={
          <Button variant="secondary" isLoading={isRetrying} onClick={onRetry}>
            {t('retry')}
          </Button>
        }
      >
        {t('failed')}
      </Notice>
    </main>
  );
}

export function GateMessage({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-start justify-center gap-4 p-4">
      <Logo />
      <h1 className="type-heading">{title}</h1>
      <p className="wrap-anywhere">{text}</p>
      {children}
    </main>
  );
}
