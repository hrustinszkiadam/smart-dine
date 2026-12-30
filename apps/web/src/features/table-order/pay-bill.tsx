import type { TableSession } from '@smartdine/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { TestCard } from '@/features/payments/test-card';
import { answerOf, api } from '@/lib/api/browser';
import { payBill, stopPayingBill } from '@/lib/api/generated';
import { formatMoney } from '@/lib/money';

/** Stripe's page is shared by the table: everyone who continues gets the same one. */
export function PayBill({
  token,
  session: { tab, canPayOnline },
  onChange,
}: {
  token: string;
  session: TableSession;
  onChange: () => Promise<unknown>;
}) {
  const t = useTranslations('TableOrder.pay');
  const locale = useLocale();
  const hasReturned = useSearchParams().has('paid');
  const headers = { 'x-table-token': token };
  const isChecking = hasReturned && tab.isPayingOnline;

  const paying = useMutation({
    networkMode: 'always',
    mutationFn: () =>
      answerOf(payBill({ client: api, headers, body: { locale } })),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: onChange,
  });
  const stopping = useMutation({
    networkMode: 'always',
    mutationFn: () => answerOf(stopPayingBill({ client: api, headers })),
    onSettled: onChange,
  });
  // The live connection may miss the moment when the payment arrives
  useQuery({
    queryKey: ['payment', token],
    queryFn: async () => {
      await onChange();
      return null;
    },
    enabled: isChecking,
    refetchInterval: 2000,
  });

  if (isChecking) {
    return (
      <output className="mx-auto mt-4 block max-w-xl font-semibold">
        {t('checking')}
      </output>
    );
  }
  if (tab.total.amount > 0 && tab.due.amount === 0) {
    return (
      <Notice tone="info" className="mx-auto mt-4 max-w-xl">
        {t('covered')}
      </Notice>
    );
  }
  if (!canPayOnline) return null;

  return (
    <section
      aria-label={t('title')}
      className="mx-auto mt-4 flex max-w-xl flex-col gap-3"
    >
      {tab.isPayingOnline && <Notice tone="info">{t('open')}</Notice>}
      <TestCard />
      {(paying.isError || stopping.isError) && (
        <Notice tone="danger" role="alert">
          {t(paying.isError ? 'failed' : 'stopFailed')}
        </Notice>
      )}
      <Button
        size="lg"
        isLoading={paying.isPending}
        onClick={() => {
          stopping.reset();
          paying.mutate();
        }}
      >
        {tab.isPayingOnline
          ? t('continue')
          : t('start', { amount: formatMoney(tab.due, locale) })}
      </Button>
      {tab.isPayingOnline && (
        <Button
          variant="secondary"
          isLoading={stopping.isPending}
          onClick={() => {
            paying.reset();
            stopping.mutate();
          }}
        >
          {t('stop')}
        </Button>
      )}
    </section>
  );
}
