'use client';

import type { Employee, Kiosk, Me } from '@smartdine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { Notice } from '@/components/ui/notice';
import { SignIn } from '@/features/account/sign-in';
import { usePathname } from '@/i18n/navigation';
import { answerOf, api, ApiError, getCurrentUser } from '@/lib/api/browser';
import { getKiosk, lockKiosk, unlockKiosk } from '@/lib/api/generated';
import { PinLock } from './pin-lock';
import { type Staff, StaffContext } from './staff-context';
import { useLive } from './use-live';

type Membership = Me['memberships'][number];

/** Lets members of the restaurant in, once an employee has entered their PIN. */
export function StaffGate({ children }: { children: ReactNode }) {
  const t = useTranslations('Manage.gate');
  const { slug } = useParams<{ slug: string }>();
  const signInTexts = useTranslations('SignIn');
  const hasSignInFailed = useSearchParams().has('error');
  const pathname = usePathname();
  const me = useQuery({ queryKey: ['me'], queryFn: getCurrentUser });

  if (me.isPending) return <StaffLoading />;
  if (!me.data) {
    return <LoadingFailed isRetrying={me.isFetching} onRetry={me.refetch} />;
  }
  const { user, providers, memberships } = me.data;
  const membership = memberships.find((own) => own.slug === slug);
  if (membership) {
    return (
      <KioskGate key={membership.restaurantId} membership={membership}>
        {children}
      </KioskGate>
    );
  }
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
      <SignIn providers={providers} returnTo={pathname} />
    </GateMessage>
  );
}

function KioskGate({
  membership,
  children,
}: {
  membership: Membership;
  children: ReactNode;
}) {
  const { restaurantId } = membership;
  const queryClient = useQueryClient();
  const request = { client: api, path: { restaurantId } };
  const queryKey = ['kiosk', restaurantId];
  const show = (kiosk: Kiosk) => queryClient.setQueryData(queryKey, kiosk);

  const ask: Staff['ask'] = async (answer) => {
    try {
      return await answerOf(answer);
    } catch (error) {
      const code = error instanceof ApiError ? error.code : undefined;
      if (code === 'KIOSK_LOCKED') show({ employee: null });
      if (code === 'UNAUTHENTICATED' || code === 'FORBIDDEN') {
        void queryClient.invalidateQueries({ queryKey: ['me'] });
      }
      throw error;
    }
  };

  const kiosk = useQuery({
    queryKey,
    queryFn: ({ signal }) => ask(getKiosk({ ...request, signal })),
    // Only this screen locks and unlocks it
    staleTime: Infinity,
  });
  const locking = useMutation({
    mutationFn: () => ask(lockKiosk(request)),
    // One after the other, or a slow lock could undo the next unlock
    scope: { id: 'kiosk' },
    // Waiting for the network would also hold back the next unlock
    networkMode: 'always',
    retry: 3,
  });
  const lock = () => {
    show({ employee: null });
    locking.mutate();
  };

  if (kiosk.isPending) return <StaffLoading />;
  if (!kiosk.data) {
    return (
      <LoadingFailed isRetrying={kiosk.isFetching} onRetry={kiosk.refetch} />
    );
  }
  const { employee } = kiosk.data;
  if (!employee) {
    return (
      <PinLock
        restaurantName={membership.name}
        unlock={(pin) => ask(unlockKiosk({ ...request, body: { pin } }))}
        onUnlocked={(unlocked) => {
          locking.reset();
          show(unlocked);
        }}
        hasLockFailed={locking.isError}
      />
    );
  }
  return (
    <OpenKiosk
      membership={membership}
      employee={employee}
      ask={ask}
      lock={lock}
    >
      {children}
    </OpenKiosk>
  );
}

function OpenKiosk({
  membership: { restaurantId, slug, name, isDemo },
  children,
  ...kiosk
}: {
  membership: Membership;
  employee: Employee;
  children: ReactNode;
} & Pick<Staff, 'ask' | 'lock'>) {
  const queryClient = useQueryClient();
  const isKitchen = usePathname().endsWith('/kitchen');
  const live = useLive({
    auth: { restaurantId },
    outdates: {
      'tables.changed': [['floor', restaurantId]],
      'tickets.changed': [
        ['floor', restaurantId],
        ['kitchen', restaurantId],
      ],
    },
    // Nobody touches a kitchen screen between two orders
    ...(isKitchen && { idleMinutes: 60 }),
    onRefused: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });

  return (
    <StaffContext
      value={{
        restaurantId,
        slug,
        restaurantName: name,
        isDemo,
        ...kiosk,
        ...live,
      }}
    >
      {children}
    </StaffContext>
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

function GateMessage({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: ReactNode;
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
