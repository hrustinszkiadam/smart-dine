'use client';

import type { GuestOrder, TableSession } from '@smartdine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { WifiOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import { PreferencesMenu } from '@/components/site/preferences-menu';
import { Button } from '@/components/ui/button';
import { Logo } from '@/components/ui/logo';
import { Notice } from '@/components/ui/notice';
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/tabs';
import {
  type Attempt,
  attemptFor,
  type DraftLine,
  OrderForm,
} from '@/features/orders/order-form';
import { useLive } from '@/features/staff/use-live';
import { retryOften } from '@/features/staff/use-service-action';
import { ApiError } from '@/lib/api/api-error';
import { answerOf, api } from '@/lib/api/browser';
import {
  getTableMenu,
  getTableSession,
  orderFromTable,
} from '@/lib/api/generated';
import { useSavedState } from '@/lib/use-saved-state';
import { PayBill } from './pay-bill';
import { SentOrders } from './sent-orders';

const timeoutMs = 15_000;

const isClosed = (error: Error | null) =>
  error instanceof ApiError && error.code === 'TABLE_CLOSED';

function useTable(token: string) {
  return useQuery({
    queryKey: ['table', token],
    queryFn: ({ signal }) =>
      answerOf(
        getTableSession({
          client: api,
          headers: { 'x-table-token': token },
          signal,
        }),
      ),
    networkMode: 'always',
    refetchInterval: (query) =>
      isClosed(query.state.error) ? false : retryOften(query),
  });
}

export function TableOrder() {
  const t = useTranslations('TableOrder');
  const { token } = useParams<{ token: string }>();
  const isPaid = useSearchParams().has('paid');
  const table = useTable(token);

  if (table.isPending) return <TableLoading />;
  if (isClosed(table.error)) {
    return (
      <Message title={t(`${isPaid ? 'paid' : 'closed'}.title`)}>
        <p>{t(`${isPaid ? 'paid' : 'closed'}.text`)}</p>
      </Message>
    );
  }
  if (!table.data) {
    return (
      <Message title={t('failed.title')}>
        <p>{t('failed.text')}</p>
        <Button isLoading={table.isFetching} onClick={() => table.refetch()}>
          {t('failed.retry')}
        </Button>
      </Message>
    );
  }
  return <OpenTable key={token} token={token} session={table.data} />;
}

function OpenTable({
  token,
  session,
}: {
  token: string;
  session: TableSession;
}) {
  const { restaurant, table, tab } = session;
  const t = useTranslations('TableOrder');
  const queryClient = useQueryClient();
  const [view, setView] = useState(tab.items.length > 0 ? 'sent' : 'menu');
  const [lines, setLines] = useSavedState<DraftLine[]>(`table:${token}`, []);
  const [attempt, setAttempt] = useSavedState<Attempt | undefined>(
    `table-attempt:${token}`,
    undefined,
  );
  const tableKey = ['table', token];
  const menuKey = ['table-menu', token];
  const reload = () => queryClient.invalidateQueries({ queryKey: tableKey });

  const { connection } = useLive({
    auth: { tableToken: token },
    outdates: { 'tables.changed': [tableKey], 'tickets.changed': [tableKey] },
    onRefused: reload,
  });
  const menu = useQuery({
    queryKey: menuKey,
    queryFn: ({ signal }) =>
      answerOf(
        getTableMenu({
          client: api,
          headers: { 'x-table-token': token },
          signal,
        }),
      ),
    networkMode: 'always',
  });
  const sending = useMutation({
    mutationFn: (items: GuestOrder['items']) => {
      const next = attemptFor(items, attempt);
      setAttempt(next);
      return answerOf(
        orderFromTable({
          client: api,
          headers: { 'x-table-token': token, 'Idempotency-Key': next.key },
          body: { items },
          signal: AbortSignal.timeout(timeoutMs),
        }),
      );
    },
    networkMode: 'always',
    onSuccess: async () => {
      setAttempt(undefined);
      setLines([]);
      await reload();
      setView('sent');
    },
    onError: (error) => {
      if (!(error instanceof ApiError)) return;
      if (error.code === 'ITEM_UNAVAILABLE') {
        void queryClient.invalidateQueries({ queryKey: menuKey });
      }
      if (error.code === 'WRONG_STATUS' || error.code === 'TABLE_CLOSED') {
        void reload();
      }
    },
  });

  return (
    <div className="flex h-dvh flex-col">
      <TableHeader
        title={t('table', { label: table })}
        restaurant={
          <span lang={restaurant.defaultLocale}>{restaurant.name}</span>
        }
      />
      <main className="flex min-h-0 flex-1 flex-col">
        <Tabs
          value={view}
          onValueChange={setView}
          className="flex min-h-0 flex-1 flex-col"
        >
          <TabList className="shrink-0">
            <Tab value="menu" className="flex-1">
              {t('menu')}
            </Tab>
            <Tab value="sent" className="flex-1">
              {t('sent')}
            </Tab>
          </TabList>
          {'since' in connection && (
            <output className="flex shrink-0 items-center gap-2 border-b border-line px-4 py-2 type-small font-semibold">
              <WifiOff
                aria-hidden
                size={18}
                strokeWidth={1.75}
                className="shrink-0 text-danger"
              />
              {t('offline')}
            </output>
          )}
          <TabPanel
            value="menu"
            className="flex min-h-0 flex-1 flex-col p-0 data-[state=inactive]:hidden"
          >
            {tab.status === 'open' ? (
              <OrderForm
                isGuest
                menu={menu}
                currency={tab.total.currency}
                lines={lines}
                onChange={(next) => {
                  if (next.length === 0) setAttempt(undefined);
                  setLines(next);
                }}
                isSending={sending.isPending}
                problem={
                  sending.isError
                    ? t(`problem.${problemOf(sending.error)}`)
                    : undefined
                }
                onSend={sending.mutate}
              />
            ) : (
              <div className="p-4">
                <Notice tone="info">
                  {t(tab.isPayingOnline ? 'pay.open' : 'paying')}
                </Notice>
              </div>
            )}
          </TabPanel>
          <TabPanel value="sent" className="min-h-0 flex-1 overflow-y-auto p-4">
            <SentOrders tab={tab} />
            <PayBill token={token} session={session} onChange={reload} />
          </TabPanel>
        </Tabs>
      </main>
    </div>
  );
}

function problemOf(error: Error) {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === 'ITEM_UNAVAILABLE') return 'itemUnavailable';
  return code === 'RATE_LIMITED' ? 'rateLimited' : 'failed';
}

function TableHeader({
  title,
  restaurant,
}: {
  title: string;
  restaurant: ReactNode;
}) {
  return (
    <header className="flex min-h-16 shrink-0 items-center gap-3 px-4">
      <Logo />
      <div className="min-w-0 flex-1">
        <h1 className="type-title">{title}</h1>
        <p className="truncate type-small text-on-bg-muted">{restaurant}</p>
      </div>
      <PreferencesMenu />
    </header>
  );
}

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-4 p-4 text-center">
      <Logo />
      <h1 className="type-heading">{title}</h1>
      {children}
    </main>
  );
}

export function TableLoading() {
  const t = useTranslations('TableOrder');
  return (
    <main className="flex min-h-dvh items-center justify-center p-4">
      <output className="flex flex-col items-center gap-4">
        <Logo className="animate-skeleton" />
        {t('loading')}
      </output>
    </main>
  );
}
