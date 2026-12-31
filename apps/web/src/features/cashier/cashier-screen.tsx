'use client';

import type { Floor, Visit } from '@smartdine/contracts';
import { ArrowLeft } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { contentId } from '@/components/site/skip-link';
import { Button } from '@/components/ui/button';
import { StatusTag } from '@/components/ui/status-tag';
import { useForgetClosedBills } from '@/features/floor/use-forget-closed-bills';
import { minutesSince } from '@/features/floor/floor-state';
import { Bill, isUnused, PaymentButtons } from '@/features/orders/bill';
import { BillTotal } from '@/features/orders/bill-total';
import { ManageBar } from '@/features/staff/manage-bar';
import { LoadingFailed, StaffLoading } from '@/features/staff/member-gate';
import { useLockWhenIdle } from '@/features/staff/use-lock-when-idle';
import { outdatedSince, useFloor } from '@/features/staff/use-service-action';
import { cn } from '@/lib/cn';
import { localTime } from '@/lib/local-time';
import { formatMoney } from '@/lib/money';
import { useNow } from '@/lib/use-now';

export function CashierScreen() {
  useLockWhenIdle();
  const floor = useFloor();

  if (floor.isPending) return <StaffLoading />;
  if (!floor.data) {
    return (
      <LoadingFailed isRetrying={floor.isFetching} onRetry={floor.refetch} />
    );
  }
  return <Bills floor={floor.data} loadedAt={outdatedSince(floor)} />;
}

/** Those who asked for the bill first, the longest wait on top. */
function inOrder(visits: readonly Visit[]) {
  const [paying, open] = [
    visits.filter(({ tab }) => tab.payingSince),
    visits.filter(({ tab }) => !tab.payingSince),
  ];
  return [
    ...paying.toSorted((a, b) =>
      a.tab.payingSince!.localeCompare(b.tab.payingSince!),
    ),
    ...open,
  ];
}

function Bills({
  floor,
  loadedAt,
}: {
  floor: Floor;
  /** Set while newer data can't be loaded. */
  loadedAt?: Date;
}) {
  const t = useTranslations('Cashier');
  const views = useTranslations('Manage');
  const service = useTranslations('Floor');
  const locale = useLocale();
  const format = useFormatter();
  const now = useNow();
  const [selectedId, setSelectedId] = useState<string>();
  const { timeZone } = floor.restaurant;
  useForgetClosedBills(floor);
  const visits = inOrder(floor.visits);
  const selected = visits.find(({ tab }) => tab.id === selectedId);
  const heading = useRef<HTMLHeadingElement>(null);
  const billHeading = useRef<HTMLHeadingElement>(null);
  const isGone = Boolean(selectedId) && !selected;

  // The button that closed the bill had the focus and left with it
  useEffect(() => {
    if (isGone) heading.current?.focus();
  }, [isGone]);

  // On a phone, the pressed button makes way for the bill. A cancelled item's button is gone too.
  useEffect(() => {
    if (document.activeElement === document.body) {
      billHeading.current?.focus({ preventScroll: true });
    }
  });

  const showAll = () => {
    const pressed = `[data-bill="${selectedId}"]`;
    flushSync(() => setSelectedId(undefined));
    document.querySelector<HTMLElement>(pressed)?.focus();
  };

  const labelOf = ({ tableId }: Visit) =>
    floor.tables.find(({ id }) => id === tableId)!.label;

  return (
    <div className="flex min-h-dvh flex-col md:h-dvh md:min-h-0">
      <ManageBar
        view="cashier"
        now={now}
        timeZone={timeZone}
        outdatedSince={loadedAt}
      />
      <main
        id={contentId}
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col outline-none md:flex-row"
      >
        <h1 className="sr-only">{views('cashier')}</h1>
        <section
          aria-labelledby="bills"
          className={cn(
            'min-h-0 flex-1 overflow-y-auto p-4',
            selected && 'max-md:hidden',
          )}
        >
          <h2
            id="bills"
            ref={heading}
            tabIndex={-1}
            className="type-heading outline-none"
          >
            {t('title')}
          </h2>
          {visits.length === 0 && (
            <p className="mt-2 text-on-bg-muted">{t('none')}</p>
          )}
          <ul className="mt-4 grid gap-3 xl:grid-cols-2">
            {visits.map((visit) => {
              const { tab, guests } = visit;
              const since = tab.payingSince ?? tab.openedAt;
              return (
                <li key={tab.id}>
                  <button
                    type="button"
                    data-bill={tab.id}
                    aria-pressed={tab.id === selectedId}
                    onClick={() => setSelectedId(tab.id)}
                    className="flex min-h-20 w-full flex-wrap items-center gap-x-4 gap-y-1 rounded-md border-2 border-line bg-surface p-4 text-left text-ink tabular-nums transition-colors duration-200 hover:bg-sunken aria-pressed:border-ink"
                  >
                    <span className="flex-1 type-title">
                      {service('tableShort', { label: labelOf(visit) })}
                    </span>
                    <span className="type-title">
                      {formatMoney(tab.due, locale)}
                    </span>
                    <span className="flex w-full items-center justify-between gap-4 type-small text-muted">
                      {service('guests', { count: guests })}
                      <StatusTag status={tab.payingSince ? 'paying' : 'seated'}>
                        {service(tab.payingSince ? 'billSince' : 'seatedFor', {
                          count: minutesSince(since, now),
                        })}
                      </StatusTag>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <aside
          className={cn(
            'flex min-h-0 flex-col border-line bg-surface text-ink max-md:flex-1 md:w-90 md:border-l xl:w-105',
            !selected && 'max-md:hidden',
          )}
        >
          {selected ? (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <Button
                  variant="quiet"
                  className="-ml-3 px-3 md:hidden"
                  onClick={showAll}
                >
                  <ArrowLeft aria-hidden size={20} strokeWidth={1.75} />
                  {t('back')}
                </Button>
                <h2
                  ref={billHeading}
                  tabIndex={-1}
                  className="type-heading outline-none"
                >
                  {service('tableShort', { label: labelOf(selected) })}
                </h2>
                <p className="type-small text-muted tabular-nums">
                  {service('guests', { count: selected.guests })} ·{' '}
                  {service('seatedAt', {
                    time: localTime(format, selected.tab.openedAt, timeZone),
                  })}
                </p>
                <Bill tab={selected.tab} />
              </div>
              <div className="flex shrink-0 flex-col gap-3 border-t border-line p-4">
                <BillTotal tab={selected.tab} />
                {!isUnused(selected.tab) && (
                  <PaymentButtons
                    tab={selected.tab}
                    table={labelOf(selected)}
                  />
                )}
              </div>
            </>
          ) : (
            <p className="p-4 text-muted">{t('choose')}</p>
          )}
        </aside>
      </main>
    </div>
  );
}
