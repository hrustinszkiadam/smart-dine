'use client';

import {
  holdMinutes,
  type Availability,
  type FloorTable,
} from '@smartdine/contracts';
import type { UseQueryResult } from '@tanstack/react-query';
import { List, Map } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { PreferencesMenu } from '@/components/site/preferences-menu';
import { Button } from '@/components/ui/button';
import { ChoiceChips } from '@/components/ui/choice-chip';
import { Logo } from '@/components/ui/logo';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Stepper } from '@/components/ui/stepper';
import { FloorPlan } from '@/features/floor-plan/floor-plan';
import { boundsOf } from '@/features/floor-plan/geometry';
import { TableList } from '@/features/floor-plan/table-list';
import { isAvailable, type PlanTable } from '@/features/floor-plan/types';
import { DepositNotice } from '@/features/payments/deposit-notice';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';
import { alternativesTo } from './alternatives';
import { Confirmation } from './confirmation';
import { DetailsForm, loadDetailsForm } from './lazy-details-form';
import { tablePlace } from './table-place';
import { TableTakenNotice } from './table-taken-notice';
import {
  bookingSteps,
  type BookingDay,
  type BookingStep,
  type BookingVenue,
} from './types';
import { useBooking } from './use-booking';
import { useSheet } from './use-sheet';
import { Waitlist } from './waitlist';
import { useBookingFormat } from './use-booking-format';
import { maxPartySize } from './use-choices';

interface BookingProps {
  venue: BookingVenue;
  /** The restaurant's local date now. */
  today: string;
  days: readonly BookingDay[];
}

export function Booking({ venue, today, days }: BookingProps) {
  const bookedId = useSearchParams().get('booked');
  const booking = useBooking(venue, days);
  const { booked } = booking.draft;
  if (booked && booked.reservationId === bookedId) {
    return (
      <Confirmation
        venue={venue}
        today={today}
        booked={booked}
        table={venue.tables.find(({ id }) => id === booked.tableId)!}
      />
    );
  }
  return (
    <BookingSteps venue={venue} today={today} days={days} booking={booking} />
  );
}

function BookingSteps({
  venue,
  today,
  days,
  booking,
}: BookingProps & { booking: ReturnType<typeof useBooking> }) {
  const t = useTranslations('Booking');
  const format = useBookingFormat(today);
  const locale = useLocale();
  const formId = useId();
  const { choices, choose, draft, changeDraft, availability } = booking;
  const { slots, slot, time, hold, lost, problem } = booking;
  const { partySize, date } = choices;
  const [isList, setIsList] = useState(false);

  const reasonAgainst = (table: FloorTable) => {
    if (table.seats < partySize) return t('reason.small', { count: partySize });
    if (slot && !slot.freeTableIds.includes(table.id)) {
      return t('reason.taken', { time: format.time(slot.time) });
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
  const chosen = venue.tables.find(({ id }) => id === choices.tableId);
  // A larger party or another time can rule out the table chosen before
  const table = hold
    ? chosen
    : free.find((item) => item.table === chosen)?.table;
  const dropped = !table && time ? chosen : undefined;

  // A table needs a time, and the details need a table that is held
  const reachable = (wanted: BookingStep) => {
    if (!time && (wanted === 'table' || wanted === 'details')) return 'time';
    return wanted === 'details' && !hold ? 'table' : wanted;
  };
  const shownStep = reachable(draft.step);
  const goTo = (next: BookingStep) => changeDraft({ step: reachable(next) });

  // Another step always opens the sheet again
  const [isLowered, setLowered] = useState(false);
  const [sheetStep, setSheetStep] = useState(shownStep);
  if (sheetStep !== shownStep) {
    setSheetStep(shownStep);
    setLowered(false);
  }
  const sheet = useSheet(isLowered, setLowered);

  useEffect(() => {
    if (shownStep !== 'party') void loadDetailsForm();
  }, [shownStep]);

  const heading = useRef<HTMLHeadingElement>(null);
  const focusedStep = useRef(shownStep);
  useEffect(() => {
    if (focusedStep.current === shownStep) return;
    focusedStep.current = shownStep;
    heading.current?.focus({ preventScroll: true });
  }, [shownStep]);

  const selectTable = (id: string) => {
    choose({ time, tableId: id });
    goTo('table');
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

  const body: Record<BookingStep, ReactNode> = {
    party: (
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <span aria-hidden className="font-semibold">
            {t('party.size')}
          </span>
          <Stepper
            label={t('party.size')}
            value={partySize}
            onValueChange={(count) => choose({ partySize: count })}
            min={1}
            max={maxPartySize(venue)}
            valueText={t('people', { count: partySize })}
            decreaseLabel={t('party.fewer')}
            increaseLabel={t('party.more')}
          />
        </div>
        <ChoiceChips
          label={t('party.day')}
          value={date}
          onValueChange={(day) => choose({ date: day })}
          scrollable
          className="sm:m-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:p-0 sm:*:min-w-0 sm:*:px-2 sm:*:data-[state=checked]:pl-6"
          options={days.map((day) => ({
            value: day.date,
            label: format.weekday(day.date),
            detail: format.monthDay(day.date),
            disabled: !day.isOpen,
          }))}
        />
      </div>
    ),
    time: (
      <>
        <Times
          availability={availability}
          isEmpty={!slots.some(({ isFree }) => isFree)}
        >
          <ChoiceChips
            label={t('steps.time')}
            value={time}
            onValueChange={(value) => choose({ time: value })}
            className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3"
            options={slots.map((option) => ({
              value: option.time,
              label: format.time(option.time),
              disabled: !option.isFree,
            }))}
          />
        </Times>
        {availability.data?.hasWaitlist &&
          slots.some(({ isFree }) => !isFree) && (
            <Waitlist
              key={date}
              restaurantId={venue.id}
              date={date}
              partySize={partySize}
              slots={slots}
              details={draft.details}
              onDetailsChange={(details) => changeDraft({ details })}
              day={format.longDay(date)}
              formatTime={format.time}
            />
          )}
      </>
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
              {t('table.hold', { count: holdMinutes })}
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
    details: hold && (
      <div className="flex flex-col gap-4">
        <HeldUntil key={hold.reservationId} expiresAt={hold.expiresAt} />
        <DetailsForm
          id={formId}
          value={draft.details}
          onChange={(details) => changeDraft({ details })}
          onSubmit={booking.confirm}
        />
        {hold.deposit && <DepositNotice amount={hold.deposit} />}
      </div>
    ),
  };

  const isFindingTables = availability.isPending && shownStep !== 'party';
  const next = {
    party: { label: t('next.time'), run: () => goTo('time') },
    time: {
      label: t('next.table'),
      run: () => {
        choose({ time });
        goTo('table');
      },
    },
    table: {
      label: t('next.details'),
      run: () => {
        if (hold) goTo('details');
        else if (table && slot) booking.holdTable({ table, slot });
      },
    },
  };

  const action = (
    <div className="flex flex-col gap-3">
      {problem && (
        <Notice tone="danger" role="alert">
          {t(`problem.${problem}`)}
        </Notice>
      )}
      {shownStep === 'details' ? (
        table &&
        time && (
          <Button
            key="reserve"
            type="submit"
            form={formId}
            size="lg"
            isLoading={booking.isConfirming}
            className="w-full tabular-nums"
          >
            {hold?.deposit
              ? t('payDeposit', { amount: formatMoney(hold.deposit, locale) })
              : t('reserve', { label: table.label, time: format.time(time) })}
          </Button>
        )
      ) : (
        <Button
          key="next"
          size="lg"
          className="w-full"
          isLoading={booking.isHolding}
          disabled={
            isFindingTables ||
            (shownStep === 'time' && !time) ||
            (shownStep === 'table' && !table)
          }
          onClick={next[shownStep].run}
        >
          {next[shownStep].label}
        </Button>
      )}
    </div>
  );

  return (
    <main className="flex h-dvh min-h-[36rem] flex-col overflow-clip lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:grid-rows-[minmax(0,1fr)]">
      <header className="border-b border-line px-4 pt-3 pb-1 lg:hidden">
        <BookingTitle venue={venue} />
        <nav aria-label={t('summary')} className="-mx-2 flex flex-wrap">
          {bookingSteps.map(
            (name) =>
              summary[name] && (
                <button
                  key={name}
                  type="button"
                  aria-current={name === shownStep ? 'step' : undefined}
                  onClick={() => goTo(name)}
                  className="min-h-11 rounded-md px-2 type-small text-on-bg-muted tabular-nums underline decoration-line underline-offset-4 hover:decoration-current aria-[current=step]:font-semibold aria-[current=step]:text-on-bg aria-[current=step]:decoration-current"
                >
                  {summary[name]}
                </button>
              ),
          )}
        </nav>
      </header>

      <section
        aria-label={t('plan.region')}
        // The plan reaches under the sheet, so there is something to see when it goes down
        style={{ '--under': `${sheet.range}px` } as object}
        className={cn(
          'flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4 max-lg:-mb-(--under) max-lg:pb-[calc(1rem+var(--under))] lg:p-6',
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
        {lost && (
          <TableTakenNotice
            key={`${lost.table.id} ${lost.startsAt}`}
            lostLabel={lost.table.label}
            lostTime={lost.time}
            alternatives={alternativesTo(lost, {
              tables: venue.tables,
              slots,
              partySize,
            })}
            formatTime={format.time}
            isBusy={booking.isHolding}
            onChoose={booking.holdTable}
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
        className={cn(
          'relative flex min-h-0 flex-col text-ink max-lg:pointer-events-none lg:border-l lg:border-line',
          shownStep === 'details' ? 'max-lg:flex-1' : 'max-lg:max-h-[60%]',
        )}
      >
        <div
          ref={sheet.panel}
          data-surface
          className="pointer-events-auto flex min-h-0 flex-1 flex-col border-line bg-surface max-lg:rounded-t-lg max-lg:border-t lg:translate-none!"
        >
          <div
            ref={sheet.peek}
            className={cn(
              'shrink-0 lg:hidden',
              shownStep === 'details' && 'hidden',
            )}
          >
            <button
              type="button"
              aria-expanded={!isLowered}
              aria-label={t('sheet')}
              {...sheet.handle}
              className="flex h-11 w-full cursor-grab touch-none items-center justify-center rounded-t-lg focus-visible:-outline-offset-3 active:cursor-grabbing"
            >
              <span aria-hidden className="h-1 w-10 rounded-full bg-wall" />
            </button>
          </div>
          <div
            inert={isLowered && sheet.range > 0}
            className={cn(
              'min-h-0 flex-1 overflow-y-auto px-4 pb-2 lg:px-6 lg:pt-6',
              shownStep === 'details' && 'max-lg:pt-4',
            )}
          >
            <header className="mb-4 hidden border-b border-line pb-4 lg:block">
              <BookingTitle venue={venue} />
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
                      <p
                        aria-live="polite"
                        className="font-semibold empty:-mt-3"
                      >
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
        </div>
        <div
          data-surface
          className={cn(
            // The ring hides the seam that a fractional edge leaves above a moving sheet
            'pointer-events-auto relative bg-surface px-4 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] ring-surface max-lg:ring-1 lg:px-6 lg:pb-6',
            shownStep === 'details' ? 'border-t border-line pt-3' : 'lg:hidden',
          )}
        >
          <div className="mx-auto max-w-xl lg:max-w-none">{action}</div>
        </div>
      </div>
    </main>
  );
}

function BookingTitle({ venue }: { venue: BookingVenue }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h1 className="type-title">
        <Link
          href={`/r/${venue.slug}`}
          className="flex min-h-11 items-center gap-2 rounded-md underline-offset-4 hover:underline"
        >
          <Logo />
          <span lang={venue.lang}>{venue.name}</span>
        </Link>
      </h1>
      <PreferencesMenu />
    </div>
  );
}

function Times({
  availability: { isPending, isError, data, refetch, isFetching },
  isEmpty,
  children,
}: {
  availability: Pick<
    UseQueryResult<Availability>,
    'isPending' | 'isError' | 'data' | 'refetch' | 'isFetching'
  >;
  isEmpty: boolean;
  children: ReactNode;
}) {
  const t = useTranslations('Booking.times');

  if (isPending) {
    return (
      <>
        <output className="sr-only">{t('loading')}</output>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3">
          {Array.from({ length: 9 }, (_, index) => (
            <Skeleton key={index} className="h-12" />
          ))}
        </div>
      </>
    );
  }
  if (isError && !data) {
    return (
      <Notice
        tone="danger"
        role="alert"
        action={
          <Button
            variant="secondary"
            isLoading={isFetching}
            onClick={() => refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {t('failed')}
      </Notice>
    );
  }
  return isEmpty ? <p>{t('none')}</p> : children;
}

function HeldUntil({ expiresAt }: { expiresAt: string }) {
  const t = useTranslations('Booking.details');
  const format = useFormatter();
  const [isOver, setIsOver] = useState(false);

  useEffect(() => {
    const timer = setTimeout(
      () => setIsOver(true),
      Date.parse(expiresAt) - Date.now(),
    );
    return () => clearTimeout(timer);
  }, [expiresAt]);

  return (
    <p aria-live="polite" className="type-small text-muted tabular-nums">
      {isOver
        ? t('holdEnded')
        : t('held', {
            until: format.dateTime(new Date(expiresAt), {
              hour: '2-digit',
              minute: '2-digit',
              hourCycle: 'h23',
              timeZone: new Intl.DateTimeFormat().resolvedOptions().timeZone,
            }),
          })}
    </p>
  );
}
