'use client';

import type { Employee, Kiosk } from '@smartdine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useRef, useState } from 'react';
import { SkipLink } from '@/components/site/skip-link';
import { usePathname } from '@/i18n/navigation';
import { ApiError } from '@/lib/api/api-error';
import { answerOf, api } from '@/lib/api/browser';
import { getKiosk, lockKiosk, unlockKiosk } from '@/lib/api/generated';
import { useUnloadWarning } from '@/lib/use-unload-warning';
import {
  LoadingFailed,
  MemberGate,
  type Membership,
  StaffLoading,
} from './member-gate';
import { PinLock } from './pin-lock';
import { type Drafts, type Staff, StaffContext } from './staff-context';
import { useLive } from './use-live';

/** Lets members of the restaurant in, once an employee has entered their PIN. */
export function StaffGate({ children }: { children: ReactNode }) {
  return (
    <MemberGate>
      {(membership) => (
        <KioskGate key={membership.restaurantId} membership={membership}>
          {children}
        </KioskGate>
      )}
    </MemberGate>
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
  const [drafts, setDrafts] = useState<Drafts>({});
  const attemptsRef: Staff['attemptsRef'] = useRef({});
  useUnloadWarning(Object.values(drafts).some(({ length }) => length > 0));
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
      drafts={drafts}
      setDrafts={setDrafts}
      attemptsRef={attemptsRef}
    >
      {children}
    </OpenKiosk>
  );
}

function OpenKiosk({
  membership: { restaurantId, slug, name, role },
  children,
  ...kiosk
}: {
  membership: Membership;
  employee: Employee;
  children: ReactNode;
} & Pick<Staff, 'ask' | 'lock' | 'drafts' | 'setDrafts' | 'attemptsRef'>) {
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
        isOwner: role === 'owner',
        ...kiosk,
        ...live,
      }}
    >
      <SkipLink />
      {children}
    </StaffContext>
  );
}
