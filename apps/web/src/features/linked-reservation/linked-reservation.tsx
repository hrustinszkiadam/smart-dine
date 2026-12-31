'use client';

import { cityNames, type Reservation } from '@smartdine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Notice } from '@/components/ui/notice';
import { DepositNotice } from '@/features/payments/deposit-notice';
import {
  DepositStatus,
  useDepositRule,
} from '@/features/payments/deposit-status';
import { Link } from '@/i18n/navigation';
import { ApiError } from '@/lib/api/api-error';
import { answerOf, api } from '@/lib/api/browser';
import {
  acceptOffer,
  cancelLinkedReservation,
  getLinkedReservation,
  payLinkedDeposit,
} from '@/lib/api/generated';
import { focusSoon } from '@/lib/focus-soon';
import { localTime } from '@/lib/local-time';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/use-now';
import { stateOf } from './state-of';

const codeOf = (error: Error | null) =>
  error instanceof ApiError ? error.code : undefined;

/** Opens for anyone with the link: after paying, and from every email about the reservation. */
export function LinkedReservation() {
  const t = useTranslations('LinkedReservation');
  const { token } = useParams<{ token: string }>();
  const hasPaid = useSearchParams().has('paid');
  // The guest is usually back before Stripe has reported the payment
  const isChecking = (reservation: Reservation | undefined) =>
    hasPaid && reservation?.deposit?.status === 'due';
  const query = useQuery({
    queryKey: ['reservation', token],
    queryFn: ({ signal }) =>
      answerOf(
        getLinkedReservation({
          client: api,
          headers: { 'x-reservation-token': token },
          signal,
        }),
      ),
    refetchInterval: ({ state }) => isChecking(state.data) && 2000,
  });

  if (query.isPending) return <output>{t('loading')}</output>;
  if (codeOf(query.error) === 'UNAUTHENTICATED') {
    return (
      <Message title={t('invalid.title')}>
        <p>{t('invalid.text')}</p>
      </Message>
    );
  }
  if (!query.data) {
    return (
      <Message title={t('failed.title')}>
        <p>{t('failed.text')}</p>
        <Button isLoading={query.isFetching} onClick={() => query.refetch()}>
          {t('failed.retry')}
        </Button>
      </Message>
    );
  }
  return (
    <Details
      token={token}
      reservation={query.data}
      isChecking={isChecking(query.data)}
    />
  );
}

function Details({
  token,
  reservation,
  isChecking,
}: {
  token: string;
  reservation: Reservation;
  isChecking: boolean;
}) {
  const t = useTranslations('LinkedReservation');
  const locale = useLocale();
  const format = useFormatter();
  const { restaurant, table, startsAt, partySize, deposit } = reservation;
  const { timeZone } = restaurant;
  const now = useNow();
  const state = isChecking ? 'checking' : stateOf(reservation, now);
  const text = {
    checking: t('text.checking'),
    held:
      reservation.holdExpiresAt &&
      t('text.held', {
        until: localTime(
          format,
          reservation.holdExpiresAt,
          new Intl.DateTimeFormat().resolvedOptions().timeZone,
        ),
      }),
    expired: t('text.expired'),
    returned:
      deposit &&
      t('text.returned', { amount: formatMoney(deposit.amount, locale) }),
    confirmed: t('text.confirmed'),
    cancelled: null,
    over: null,
  }[state];
  const facts = [
    [
      t('fields.when'),
      `${format.dateTime(new Date(startsAt), {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        timeZone,
      })}, ${localTime(format, startsAt, timeZone)}`,
    ],
    [t('fields.guests'), partySize],
    [t('fields.table'), table.label],
    [
      t('fields.address'),
      `${restaurant.address}, ${restaurant.postalCode} ${cityNames[restaurant.city][locale]}`,
    ],
  ];

  return (
    <Message title={t(`title.${state}`)}>
      {text && <p>{text}</p>}
      <div className="w-full">
        <h2 className="type-title">
          <Link
            href={`/r/${restaurant.slug}`}
            className="underline-offset-4 hover:underline"
          >
            {restaurant.name}
          </Link>
        </h2>
        <dl className="mt-3 border-t border-line tabular-nums">
          {facts.map(([term, value]) => (
            <div
              key={term}
              className="flex justify-between gap-4 border-b border-line py-3"
            >
              <dt className="text-on-bg-muted">{term}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {state !== 'returned' && <DepositStatus deposit={deposit} />}
      {(state === 'held' || state === 'expired') && (
        <Offer token={token} reservation={reservation} />
      )}
      {state === 'confirmed' && Date.parse(startsAt) > now.getTime() && (
        <CancelReservation token={token} reservation={reservation} />
      )}
      {state === 'returned' && (
        <Button asChild>
          <Link href={`/r/${restaurant.slug}/book`}>{t('again')}</Link>
        </Button>
      )}
    </Message>
  );
}

function useReload(token: string) {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({ queryKey: ['reservation', token] });
}

/** Turns a held table into a reservation, after paying if the restaurant asks for it. */
function Offer({
  token,
  reservation: { deposit },
}: {
  token: string;
  reservation: Reservation;
}) {
  const t = useTranslations('LinkedReservation');
  const locale = useLocale();
  const reload = useReload(token);
  const request = { client: api, headers: { 'x-reservation-token': token } };
  const accepting = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      if (!deposit) return answerOf(acceptOffer(request));
      const { url } = await answerOf(payLinkedDeposit(request));
      window.location.assign(url);
    },
    onSettled: reload,
  });
  const { error } = accepting;

  return (
    <>
      {deposit && <DepositNotice amount={deposit.amount} />}
      {error && (
        <Notice tone="danger" role="alert">
          {t(
            codeOf(error) === 'HOLD_EXPIRED'
              ? 'problem.taken'
              : 'problem.failed',
          )}
        </Notice>
      )}
      <div className="flex flex-wrap gap-3">
        <Button
          size="lg"
          isLoading={accepting.isPending}
          onClick={() => accepting.mutate()}
        >
          {deposit
            ? t('pay', { amount: formatMoney(deposit.amount, locale) })
            : t('accept')}
        </Button>
        <ConfirmDialog
          trigger={
            <Button size="lg" variant="secondary">
              {t('decline.open')}
            </Button>
          }
          title={t('decline.title')}
          description={t('cancel.text')}
          confirmLabel={t('decline.confirm')}
          keepLabel={t('cancel.keep')}
          failedText={t('problem.failed')}
          onConfirm={() =>
            answerOf(cancelLinkedReservation(request)).finally(reload)
          }
          onDone={() => focusSoon(titleId)}
        />
      </div>
    </>
  );
}

function CancelReservation({
  token,
  reservation,
}: {
  token: string;
  reservation: Reservation;
}) {
  const t = useTranslations('LinkedReservation');
  const depositRule = useDepositRule(reservation);
  return (
    <ConfirmDialog
      trigger={<Button variant="secondary">{t('cancel.open')}</Button>}
      title={t('cancel.title')}
      description={[t('cancel.text'), depositRule].join(' ')}
      confirmLabel={t('cancel.open')}
      keepLabel={t('cancel.keep')}
      failedText={t('problem.failed')}
      onConfirm={() =>
        answerOf(
          cancelLinkedReservation({
            client: api,
            headers: { 'x-reservation-token': token },
          }),
        )
      }
      onDone={useReload(token)}
    />
  );
}

const titleId = 'reservation-state';

function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex max-w-xl flex-col items-start gap-5">
      <h1
        id={titleId}
        tabIndex={-1}
        aria-live="polite"
        className="type-heading outline-none"
      >
        {title}
      </h1>
      {children}
    </div>
  );
}
