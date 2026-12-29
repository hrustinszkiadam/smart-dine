'use client';

import type { FloorTable } from '@smartdine/contracts';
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
import { StatusTag } from '@/components/ui/status-tag';
import { Stepper } from '@/components/ui/stepper';
import { clockTime } from '@/lib/clock-time';
import { type FloorAction, minutesBetween } from './floor-state';
import { Localized } from './localized';
import { OrderLines, OrderTotal } from './order-lines';
import type { Arrival, OrderLine, TableVisit } from './types';

/** A second tap this soon was meant for the button that was there before. */
const REPEAT_GUARD_MS = 600;

// A held Enter key would otherwise walk through the actions
const ignoreRepeat = (event: KeyboardEvent) => {
  if (event.repeat) event.preventDefault();
};

interface TableDetailsProps {
  table: FloorTable;
  visit: TableVisit;
  arrival?: Arrival;
  order?: readonly OrderLine[];
  now: string;
  onAction: (action: FloorAction) => void;
  onBack: () => void;
  /** Shown above the actions, where it stays in view. */
  notice?: ReactNode;
}

export function TableDetails({
  table,
  visit,
  arrival,
  order,
  now,
  onAction,
  onBack,
  notice,
}: TableDetailsProps) {
  const t = useTranslations('Floor');
  const format = useFormatter();
  const heading = useRef<HTMLHeadingElement>(null);
  const [walkIns, setWalkIns] = useState(Math.min(2, table.seats));
  const { status, guests, time, orderTakenAt } = visit;
  const hasOrder = Boolean(order ?? orderTakenAt);

  // What opened the details or was just pressed may be gone, which leaves the focus nowhere
  useEffect(() => {
    if (document.activeElement === document.body) heading.current?.focus();
  });

  const pressedAt = useRef(-Infinity);
  const press = (action: FloorAction) => (event: MouseEvent) => {
    if (event.timeStamp - pressedAt.current < REPEAT_GUARD_MS) return;
    pressedAt.current = event.timeStamp;
    onAction(action);
  };

  const at = (value: string) => clockTime(format, value);
  const since = (value: string) =>
    t('duration', { time: at(value), count: minutesBetween(value, now) });

  const facts: [string, ReactNode][] = [];
  if (status === 'reserved') {
    facts.push(
      [t('fields.guestName'), visit.guestName],
      [t('fields.guests'), guests],
      [t('fields.reservedFor'), time && at(time)],
    );
  } else if (status === 'free') {
    facts.push([
      t('fields.nextBooking'),
      arrival ? (
        <>
          <span className="block">
            {at(arrival.time)}, {arrival.name}
          </span>
          <span className="block font-normal text-muted">
            {t('guests', { count: arrival.guests })}
          </span>
        </>
      ) : time ? (
        at(time)
      ) : (
        t('noBooking')
      ),
    ]);
  } else {
    facts.push(
      [t('fields.guests'), guests],
      [
        t(status === 'paying' ? 'fields.billAsked' : 'fields.seatedSince'),
        time && since(time),
      ],
    );
  }
  if (status === 'reserved' && arrival?.note) {
    facts.push([
      t('fields.note'),
      <Localized key="note" text={arrival.note} />,
    ]);
  }

  const primary: [string, FloorAction] = {
    free: [
      t('actions.seatWalkIn', { count: walkIns }),
      { type: 'seated', guests: walkIns },
    ],
    reserved: [
      t('actions.seatParty', { count: guests ?? table.seats }),
      { type: 'seated', guests: guests ?? table.seats },
    ],
    seated: hasOrder
      ? [t('actions.closeBill'), { type: 'billClosed' }]
      : [t('actions.takeOrder'), { type: 'orderTaken' }],
    paying: [t('actions.paid'), { type: 'paid' }],
    unavailable: [t('actions.clear'), { type: 'cleared' }],
  }[status] as [string, FloorAction];

  const quiet: Partial<Record<TableVisit['status'], [string, FloorAction]>> = {
    reserved: [t('actions.noShow'), { type: 'noShow' }],
    // An open order leaves only through the bill
    seated: hasOrder ? undefined : [t('actions.clear'), { type: 'cleared' }],
    paying: [t('actions.reopen'), { type: 'reopened' }],
  };
  const secondary = quiet[status];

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
        {Boolean(visit.lateMinutes) && (
          <p className="mt-2 font-semibold text-danger">
            {t('late', { count: visit.lateMinutes! })}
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

          {/* A bill that is waiting to be paid never says that there is no order */}
          {(status === 'seated' || (status === 'paying' && hasOrder)) && (
            <section className="mt-6 @xl:mt-4">
              <h3 className="type-title">{t('order')}</h3>
              {order ? (
                <OrderLines lines={order} />
              ) : (
                <p className="mt-1 text-muted tabular-nums">
                  {orderTakenAt
                    ? t('orderTaken', { time: at(orderTakenAt) })
                    : t('noOrder')}
                </p>
              )}
            </section>
          )}
        </div>
      </div>

      <div className="sticky bottom-0 flex shrink-0 flex-col gap-2 border-t border-line bg-surface p-4">
        {notice}
        {order && (status === 'seated' || status === 'paying') && (
          <OrderTotal lines={order} />
        )}
        {status === 'free' && (
          <div className="flex items-center justify-between gap-4">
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
        )}
        <div className="flex flex-col gap-1 @xl:flex-row-reverse @xl:gap-3">
          <Button
            size="lg"
            className="w-full px-4 @xl:flex-1"
            onClick={press(primary[1])}
            onKeyDown={ignoreRepeat}
          >
            {primary[0]}
          </Button>
          {secondary && (
            <Button
              variant="quiet"
              onClick={press(secondary[1])}
              onKeyDown={ignoreRepeat}
            >
              {secondary[0]}
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
