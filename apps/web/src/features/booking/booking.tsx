'use client';

import type { FloorTable } from '@smartdine/contracts';
import { List, Map } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChoiceChips } from '@/components/ui/choice-chip';
import { Logo } from '@/components/ui/logo';
import { Stepper } from '@/components/ui/stepper';
import { FloorPlan } from '@/features/floor-plan/floor-plan';
import { boundsOf } from '@/features/floor-plan/geometry';
import { TableList } from '@/features/floor-plan/table-list';
import { isAvailable, type PlanTable } from '@/features/floor-plan/types';
import { cn } from '@/lib/cn';
import { Confirmation } from './confirmation';
import { DetailsForm } from './details-form';
import { tablePlace } from './table-place';
import { TableTakenNotice, type Alternative } from './table-taken-notice';
import {
  bookingSteps,
  type BookingStep,
  type BookingTime,
  type BookingVenue,
  type GuestDetails,
} from './types';
import { useBookingFormat } from './use-booking-format';

const HOLD_MINUTES = 5;

export interface BookingProps {
  venue: BookingVenue;
  /** The restaurant's local date and time now. */
  now: { date: string; time: string };
  days: readonly string[];
  times: readonly BookingTime[];
  takenTableIds: readonly string[];
  initial: {
    partySize: number;
    time: string;
    tableId?: string;
    details?: GuestDetails;
    /** Someone else took `tableId` while the guest was typing. */
    isTableLost?: boolean;
  };
}

const noDetails: GuestDetails = { name: '', email: '', phone: '', note: '' };

function addMinutes(time: string, minutes: number) {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  const total = hour * 60 + minute + minutes;
  return [Math.floor(total / 60) % 24, total % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
}

const minutesOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

export function Booking({
  venue,
  now,
  days,
  times,
  takenTableIds,
  initial,
}: BookingProps) {
  const t = useTranslations('Booking');
  const format = useBookingFormat(now.date);
  const formId = useId();

  const lost = initial.isTableLost
    ? venue.tables.find(({ id }) => id === initial.tableId)
    : undefined;
  const [partySize, setPartySize] = useState(initial.partySize);
  const [date, setDate] = useState(now.date);
  const [time, setTime] = useState<string | undefined>(initial.time);
  const [tableId, setTableId] = useState(lost ? undefined : initial.tableId);
  const [details, setDetails] = useState(initial.details ?? noDetails);
  const [step, setStep] = useState<BookingStep>(lost ? 'table' : 'party');
  const [isLostShown, setIsLostShown] = useState(Boolean(lost));
  const [isList, setIsList] = useState(false);
  const [isConfirmed, setIsConfirmed] = useState(false);

  const slotsOn = (day: string) =>
    times.map((slot) => ({
      time: slot.time,
      isFree: slot.isFree && (day !== now.date || slot.time > now.time),
    }));
  const slots = slotsOn(date);
  const changeDate = (day: string) => {
    setDate(day);
    if (!slotsOn(day).some((slot) => slot.time === time && slot.isFree)) {
      setTime(undefined);
    }
  };

  const reasonAgainst = (table: FloorTable) => {
    if (table.seats < partySize) return t('reason.small', { count: partySize });
    const isTaken =
      takenTableIds.includes(table.id) ||
      (table.id === lost?.id && time === initial.time);
    if (isTaken && time) {
      return t('reason.taken', { time: format.time(time) });
    }
  };
  const planTables: PlanTable[] = venue.tables.map((table) => {
    const reason = reasonAgainst(table);
    return {
      table,
      status: reason ? 'unavailable' : 'free',
      longDetail: reason ?? t(`place.${tablePlace(table, venue.room)}`),
    };
  });
  const free = planTables.filter(({ status }) => status === 'free');
  // A larger party or another time can rule out the table chosen before
  const table = free.find((item) => item.table.id === tableId)?.table;

  const chosen = venue.tables.find(({ id }) => id === tableId);
  const dropped = !table && time ? chosen : undefined;

  // A table needs a time, and the details need a table
  const reachable = (wanted: BookingStep) => {
    if (!time && (wanted === 'table' || wanted === 'details')) return 'time';
    return wanted === 'details' && !table ? 'table' : wanted;
  };
  const shownStep = reachable(step);
  const goTo = (next: BookingStep) => setStep(reachable(next));

  const heading = useRef<HTMLHeadingElement>(null);
  const focusedStep = useRef(shownStep);
  useEffect(() => {
    if (focusedStep.current === shownStep) return;
    focusedStep.current = shownStep;
    heading.current?.focus({ preventScroll: true });
  }, [shownStep]);

  const selectTable = (id: string) => {
    setTableId(id);
    setIsLostShown(false);
    if (shownStep !== 'details') goTo('table');
  };

  if (isConfirmed && table && time) {
    return (
      <Confirmation
        {...{ venue, date, time, partySize, table, details }}
        today={now.date}
      />
    );
  }

  const alternatives = (): Alternative[] => {
    if (!lost) return [];
    const away = ({ table: other }: PlanTable) =>
      Math.hypot(other.x - lost.x, other.y - lost.y);
    const tables = free
      .filter(({ table: other }) => other.id !== lost.id)
      .toSorted((a, b) => a.table.seats - b.table.seats || away(a) - away(b))
      .slice(0, 2)
      .map((item) => ({ table: item.table, time: initial.time }));
    const later = slots
      .filter(
        (slot) =>
          lost.seats >= partySize && slot.isFree && slot.time !== initial.time,
      )
      .toSorted(
        (a, b) =>
          Math.abs(minutesOf(a.time) - minutesOf(initial.time)) -
          Math.abs(minutesOf(b.time) - minutesOf(initial.time)),
      )
      .slice(0, 2)
      .map((slot) => ({ table: lost, time: slot.time }));
    return [...tables, ...later];
  };

  const current = bookingSteps.indexOf(shownStep);
  const summary: Record<BookingStep, string | undefined> = {
    party: `${t('people', { count: partySize })} · ${format.shortDay(date)}`,
    time: time && format.time(time),
    table: table && t('table.name', { label: table.label }),
    details: undefined,
  };
  const planLabel = time
    ? t('plan.label', { time: format.time(time) })
    : t('plan.region');
  const bounds = boundsOf(venue.room.outline, 12);
  const shared = {
    tables: planTables,
    selectedId: table?.id,
    onSelect: selectTable,
    label: planLabel,
  };

  const body: Record<BookingStep, React.ReactNode> = {
    party: (
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <span aria-hidden className="font-semibold">
            {t('party.size')}
          </span>
          <Stepper
            label={t('party.size')}
            value={partySize}
            onValueChange={setPartySize}
            min={1}
            max={8}
            valueText={t('people', { count: partySize })}
            decreaseLabel={t('party.fewer')}
            increaseLabel={t('party.more')}
          />
        </div>
        <ChoiceChips
          label={t('party.day')}
          value={date}
          onValueChange={changeDate}
          scrollable
          className="sm:m-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:p-0 sm:*:min-w-0 sm:*:px-2 sm:*:data-[state=checked]:pl-6"
          options={days.map((day) => ({
            value: day,
            label: format.weekday(day),
            detail: format.monthDay(day),
          }))}
        />
      </div>
    ),
    time: (
      <ChoiceChips
        label={t('steps.time')}
        value={time}
        onValueChange={setTime}
        className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3"
        options={slots.map((slot) => ({
          value: slot.time,
          label: format.time(slot.time),
          disabled: !slot.isFree,
        }))}
      />
    ),
    table: (
      <div className="min-h-20">
        {table ? (
          <>
            <p>
              {t('table.seats', { count: table.seats })} ·{' '}
              {t(`place.${tablePlace(table, venue.room)}`)}
            </p>
            <p className="mt-1 type-small text-muted">
              {t('table.hold', { count: HOLD_MINUTES })}
            </p>
          </>
        ) : (
          <p className="text-muted">
            {free.length > 0
              ? t('table.choose')
              : t('table.none', { count: partySize })}
          </p>
        )}
      </div>
    ),
    details: table && (
      <div className="flex flex-col gap-4">
        <p className="type-small text-muted tabular-nums">
          {t('details.held', {
            until: format.time(addMinutes(now.time, HOLD_MINUTES)),
          })}
        </p>
        <DetailsForm
          id={formId}
          value={details}
          onChange={setDetails}
          onSubmit={() => setIsConfirmed(true)}
        />
      </div>
    ),
  };

  const next = {
    party: { label: t('next.time'), to: 'time' },
    time: { label: t('next.table'), to: 'table' },
    table: { label: t('next.details'), to: 'details' },
  } as const;

  const action =
    shownStep === 'details' ? (
      table &&
      time && (
        <Button
          key="reserve"
          type="submit"
          form={formId}
          size="lg"
          className="w-full tabular-nums"
        >
          {t('reserve', { label: table.label, time: format.time(time) })}
        </Button>
      )
    ) : (
      <Button
        key="next"
        size="lg"
        className="w-full"
        disabled={
          (shownStep === 'time' && !time) || (shownStep === 'table' && !table)
        }
        onClick={() => goTo(next[shownStep].to)}
      >
        {next[shownStep].label}
      </Button>
    );

  return (
    <main className="flex h-dvh min-h-[36rem] flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[minmax(0,1fr)]">
      <header className="border-b border-line px-4 pt-3 pb-1 lg:hidden">
        <h1 className="flex items-center gap-2 type-title">
          <Logo />
          <span lang={venue.lang}>{venue.name}</span>
        </h1>
        <nav aria-label={t('summary')} className="-mx-2 flex flex-wrap">
          {bookingSteps.map(
            (name) =>
              summary[name] && (
                <button
                  key={name}
                  type="button"
                  aria-current={name === shownStep ? 'step' : undefined}
                  onClick={() => goTo(name)}
                  className="min-h-11 rounded-md px-2 type-small text-on-bg-muted tabular-nums underline decoration-line underline-offset-4 aria-[current=step]:font-semibold aria-[current=step]:text-on-bg aria-[current=step]:decoration-current"
                >
                  {summary[name]}
                </button>
              ),
          )}
        </nav>
      </header>

      <section
        aria-label={t('plan.region')}
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 lg:p-6',
          shownStep === 'details' && 'max-lg:hidden',
        )}
      >
        <div className="mx-auto flex w-full max-w-xl items-center justify-between gap-3 lg:max-w-none">
          <p className="font-semibold tabular-nums" aria-live="polite">
            {t('plan.free', { count: free.length, guests: partySize })}
          </p>
          <Button
            variant="quiet"
            className="-mr-2 shrink-0 px-2"
            onClick={() => setIsList(!isList)}
          >
            {isList ? (
              <Map aria-hidden size={20} strokeWidth={1.75} />
            ) : (
              <List aria-hidden size={20} strokeWidth={1.75} />
            )}
            {isList ? t('plan.showPlan') : t('plan.showList')}
          </Button>
        </div>
        {lost && isLostShown && (
          <TableTakenNotice
            lostLabel={lost.label}
            lostTime={initial.time}
            alternatives={alternatives()}
            formatTime={format.time}
            onChoose={(choice) => {
              setTime(choice.time);
              setTableId(choice.table.id);
              setIsLostShown(false);
              setStep('details');
            }}
          />
        )}
        {isList ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <TableList
              {...shared}
              tables={planTables.toSorted(
                (a, b) => Number(!isAvailable(a)) - Number(!isAvailable(b)),
              )}
            />
          </div>
        ) : (
          <div
            // Below lg the sheet changes height, so the plan keeps its own
            style={
              { '--ratio': `${bounds.width} / ${bounds.height}` } as object
            }
            className="mx-auto aspect-(--ratio) w-full max-w-xl shrink-0 lg:aspect-auto lg:min-h-80 lg:max-w-none lg:flex-1 lg:shrink"
          >
            <FloorPlan
              fill
              overlayControls
              className="h-full"
              room={venue.room}
              {...shared}
            />
          </div>
        )}
      </section>

      <div
        data-surface
        className={cn(
          'flex min-h-0 flex-col border-line bg-surface text-ink max-lg:rounded-t-lg max-lg:border-t lg:border-l',
          shownStep === 'details' ? 'max-lg:flex-1' : 'max-lg:max-h-[60%]',
        )}
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-4 pb-2 lg:px-6 lg:pt-6">
          <header className="mb-4 hidden border-b border-line pb-4 lg:block">
            <h1 className="flex items-center gap-2 type-title">
              <Logo />
              <span lang={venue.lang}>{venue.name}</span>
            </h1>
            <p className="text-muted">{t('title')}</p>
          </header>
          <ol className="mx-auto max-w-xl lg:max-w-none">
            {bookingSteps.map((name, index) => (
              <li
                key={name}
                aria-current={name === shownStep ? 'step' : undefined}
                className={cn(
                  name !== shownStep &&
                    'border-b border-line last:border-0 max-lg:hidden',
                )}
              >
                {name === shownStep ? (
                  <div
                    aria-live={name === 'table' ? 'polite' : undefined}
                    className={cn(
                      'flex flex-col gap-3 lg:py-3',
                      index < bookingSteps.length - 1 &&
                        'lg:border-b lg:border-line lg:pb-5',
                    )}
                  >
                    <h2
                      ref={heading}
                      tabIndex={-1}
                      className="type-title outline-none"
                    >
                      {name !== 'table'
                        ? t(`steps.${name}`)
                        : table
                          ? t('table.name', { label: table.label })
                          : t('table.heading')}
                    </h2>
                    <p aria-live="polite" className="font-semibold empty:-mt-3">
                      {dropped &&
                        (dropped.seats < partySize
                          ? t('table.tooSmall', { count: partySize })
                          : t('table.gone'))}
                    </p>
                    {body[name]}
                    {name !== 'details' && (
                      <div className="mt-1 hidden lg:block">{action}</div>
                    )}
                  </div>
                ) : (
                  <div className="flex min-h-12 items-center justify-between gap-3">
                    <div className="flex flex-wrap items-baseline gap-x-3 py-1">
                      <h2
                        className={cn(
                          'text-muted',
                          index < current && 'w-28 type-small',
                        )}
                      >
                        {t(`steps.${name}`)}
                      </h2>
                      {index < current && (
                        <p className="font-semibold tabular-nums">
                          {summary[name]}
                        </p>
                      )}
                    </div>
                    {index < current && (
                      <Button
                        variant="quiet"
                        className="-mr-2 px-2 underline"
                        aria-label={t('changeStep', {
                          step: t(`steps.${name}`),
                        })}
                        onClick={() => goTo(name)}
                      >
                        {t('change')}
                      </Button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ol>
        </div>
        <div
          className={cn(
            'px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] lg:px-6 lg:pb-6',
            shownStep === 'details' ? 'border-t border-line pt-3' : 'lg:hidden',
          )}
        >
          <div className="mx-auto max-w-xl lg:max-w-none">{action}</div>
        </div>
      </div>
    </main>
  );
}
