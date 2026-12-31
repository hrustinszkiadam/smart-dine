import { ArrowLeft } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { StatusTag } from '@/components/ui/status-tag';
import { Stepper } from '@/components/ui/stepper';
import { Bill, isUnused, PaymentButtons } from '@/features/orders/bill';
import { BillTotal } from '@/features/orders/bill-total';
import {
  type ServiceAction,
  serviceProblem,
  useServiceAction,
} from '@/features/staff/use-service-action';
import { localTime } from '@/lib/local-time';
import { minutesSince, type TableState } from './floor-state';
import { TableCode } from './table-code';

/** A second tap this soon was meant for the button that was there before. */
const REPEAT_GUARD_MS = 600;

// A held Enter key would otherwise walk through the actions
const ignoreRepeat = (event: KeyboardEvent) => {
  if (event.repeat) event.preventDefault();
};

interface TableDetailsProps {
  state: TableState;
  now: Date;
  timeZone: string;
  isBusy: boolean;
  onAction: (action: ServiceAction) => void;
  onOrder: () => void;
  onBack: () => void;
  /** Shown above the actions, where it stays in view. */
  notice?: ReactNode;
}

export function TableDetails({
  state: { table, status, visit, arrival, lateMinutes },
  now,
  timeZone,
  isBusy,
  onAction,
  onOrder,
  onBack,
  notice,
}: TableDetailsProps) {
  const t = useTranslations('Floor');
  const problems = useTranslations('Manage.problems');
  const format = useFormatter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [walkIns, setWalkIns] = useState(Math.min(2, table.seats));
  const missing = useServiceAction();
  const tab = visit?.tab;

  // What opened the details or was just pressed may be gone, which leaves the focus nowhere
  useEffect(() => {
    if (document.activeElement === document.body) {
      heading.current?.focus({ preventScroll: true });
    }
  });

  const pressedAt = useRef(-Infinity);
  const button = (
    label: string,
    run: () => void,
    variant: 'primary' | 'quiet' = 'primary',
  ) => (
    <Button
      variant={variant}
      size={variant === 'primary' ? 'lg' : 'md'}
      className={variant === 'primary' ? 'w-full px-4' : 'px-3'}
      isLoading={isBusy}
      onClick={(event: MouseEvent) => {
        if (event.timeStamp - pressedAt.current < REPEAT_GUARD_MS) return;
        pressedAt.current = event.timeStamp;
        run();
      }}
      onKeyDown={ignoreRepeat}
    >
      {label}
    </Button>
  );

  const at = (moment: string) => localTime(format, moment, timeZone);
  const since = (moment: string) =>
    t('duration', { time: at(moment), count: minutesSince(moment, now) });
  const nameOf = (name: string | null) => name ?? t('unnamed');

  const facts: [string, ReactNode][] = [];
  if (visit) {
    if (visit.guestName) facts.push([t('fields.guestName'), visit.guestName]);
    facts.push(
      [t('fields.guests'), visit.guests],
      [t('fields.seatedSince'), since(visit.tab.openedAt)],
    );
    if (visit.tab.payingSince) {
      facts.push([t('fields.billAsked'), since(visit.tab.payingSince)]);
    }
  }
  if (status === 'reserved' && arrival) {
    facts.push(
      [t('fields.guestName'), nameOf(arrival.name)],
      [t('fields.guests'), arrival.guests],
      [t('fields.reservedFor'), at(arrival.startsAt)],
    );
    if (arrival.note) facts.push([t('fields.note'), arrival.note]);
  } else {
    facts.push([
      t('fields.nextBooking'),
      arrival ? (
        <>
          <span className="block">
            {at(arrival.startsAt)}, {nameOf(arrival.name)}
          </span>
          <span className="block font-normal text-muted">
            {t('guests', { count: arrival.guests })}
          </span>
        </>
      ) : (
        t('noBooking')
      ),
    ]);
  }

  const seat = (variant?: 'quiet') =>
    arrival &&
    button(
      variant
        ? t('actions.seatEarly', { name: nameOf(arrival.name) })
        : t('actions.seatParty', { count: arrival.guests }),
      () => onAction({ type: 'seat', reservationId: arrival.reservationId }),
      variant,
    );

  const actions = () => {
    if (!tab) {
      if (status === 'reserved' && arrival) {
        return (
          <>
            {seat()}
            {Date.parse(arrival.startsAt) <= now.getTime() && (
              <ConfirmDialog
                trigger={
                  <Button variant="quiet" className="px-4">
                    {t('actions.noShow')}
                  </Button>
                }
                title={t('noShow.title')}
                description={t('noShow.text', {
                  name: nameOf(arrival.name),
                  label: table.label,
                })}
                confirmLabel={t('actions.noShow')}
                keepLabel={t('noShow.keep')}
                failedText={(error) => problems(serviceProblem(error))}
                onConfirm={() =>
                  missing.mutateAsync({
                    type: 'noShow',
                    reservationId: arrival.reservationId,
                  })
                }
              />
            )}
          </>
        );
      }
      return (
        <>
          <div className="flex w-full items-center justify-between gap-4">
            <span className="font-semibold">{t('walkIn')}</span>
            <Stepper
              label={t('walkIn')}
              value={walkIns}
              onValueChange={setWalkIns}
              min={1}
              max={table.seats}
              valueText={t('guests', { count: walkIns })}
              decreaseLabel={t('fewer')}
              increaseLabel={t('more')}
            />
          </div>
          {button(t('actions.seatWalkIn', { count: walkIns }), () =>
            onAction({
              type: 'seatWalkIn',
              tableId: table.id,
              partySize: walkIns,
            }),
          )}
          {seat('quiet')}
        </>
      );
    }
    const tabId = tab.id;
    if (isUnused(tab)) {
      return (
        <>
          {button(t('actions.takeOrder'), onOrder)}
          {button(
            t('actions.clear'),
            () => onAction({ type: 'close', tabId, total: 0 }),
            'quiet',
          )}
          <TableCode tabId={tabId} label={table.label} />
        </>
      );
    }
    if (tab.status === 'paying') {
      return (
        <>
          <PaymentButtons tab={tab} table={table.label} />
          {!tab.isPayingOnline &&
            button(
              t('actions.reopen'),
              () => onAction({ type: 'reopen', tabId }),
              'quiet',
            )}
        </>
      );
    }
    return (
      <>
        {button(t('actions.askBill'), () =>
          onAction({ type: 'askBill', tabId }),
        )}
        <div className="flex flex-wrap justify-center">
          {button(t('actions.orderMore'), onOrder, 'quiet')}
          <TableCode tabId={tabId} label={table.label} />
        </div>
      </>
    );
  };

  return (
    <>
      <div className="min-h-0 flex-1 px-4 pt-2 pb-4 md:overflow-y-auto">
        <div className="@xl:flex @xl:flex-row-reverse @xl:items-center @xl:justify-between @xl:gap-4">
          <Button
            variant="quiet"
            className="-ml-3 gap-2 px-3 @xl:-mr-3 @xl:ml-0"
            onClick={onBack}
          >
            <ArrowLeft aria-hidden size={20} strokeWidth={1.75} />
            {t('back')}
          </Button>

          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 @xl:mt-0">
            <h2
              ref={heading}
              data-table-heading
              tabIndex={-1}
              className="type-heading outline-none"
            >
              {t('tableShort', { label: table.label })}
            </h2>
            <StatusTag
              status={status}
              className="ml-auto @xl:order-last @xl:ml-0"
            >
              {t(`status.${status}`)}
            </StatusTag>
            <p className="w-full type-small text-muted tabular-nums @xl:w-auto">
              {t('seats', { count: table.seats })}
            </p>
          </div>
        </div>
        {lateMinutes > 0 && (
          <p className="mt-2 font-semibold text-danger">
            {t('late', { count: lateMinutes })}
          </p>
        )}

        <div className="grid gap-x-8 @xl:grid-cols-2">
          <dl className="mt-4 self-start border-t border-line">
            {facts.map(([name, value]) => (
              <div
                key={name}
                className="flex justify-between gap-4 border-b border-line py-2.5"
              >
                <dt className="shrink-0 text-muted">{name}</dt>
                <dd className="min-w-0 text-right font-semibold wrap-break-word tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {tab && (
            <section className="mt-6 @xl:mt-4">
              <h3 className="type-title">{t('order')}</h3>
              <Bill tab={tab} />
            </section>
          )}
        </div>
      </div>

      <div className="sticky bottom-0 flex shrink-0 flex-col gap-2 border-t border-line bg-surface p-4">
        {notice}
        {tab && !isUnused(tab) && <BillTotal tab={tab} />}
        {actions()}
      </div>
    </>
  );
}
