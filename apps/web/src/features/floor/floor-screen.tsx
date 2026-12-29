'use client';

import type { FloorTable, Room, TableStatus } from '@smartdine/contracts';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ManageBar } from '@/components/manage/manage-bar';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/tabs';
import { FloorPlan } from '@/features/floor-plan/floor-plan';
import { TableList } from '@/features/floor-plan/table-list';
import type { PlanTable } from '@/features/floor-plan/types';
import { clockTime } from '@/lib/clock-time';
import { cn } from '@/lib/cn';
import { FloorQueue } from './floor-queue';
import {
  applyAction,
  arrivalFor,
  type FloorAction,
  type FloorState,
  minutesBetween,
} from './floor-state';
import { StatusFilters } from './status-filters';
import { TableDetails } from './table-details';
import type { Arrival, OrderLine, TableVisit, WaitingParty } from './types';

const NOTICE_MS = 10_000;

/** Where the details were opened from, and so where the focus returns. */
type Source = 'plan' | 'list' | 'arrival';

interface FloorScreenProps {
  restaurant: { name: string; lang?: string };
  /** The restaurant's local time, "HH:mm". */
  now: string;
  room: Room;
  tables: readonly FloorTable[];
  visits: readonly TableVisit[];
  arrivals: readonly Arrival[];
  waitlist: readonly WaitingParty[];
  /** Open orders by table label. */
  orders: Partial<Record<string, readonly OrderLine[]>>;
  initialTable?: string;
  offlineSince?: string;
}

export function FloorScreen({
  restaurant,
  now,
  room,
  tables,
  visits,
  arrivals,
  waitlist,
  orders,
  initialTable,
  offlineSince,
}: FloorScreenProps) {
  const t = useTranslations('Floor');
  const format = useFormatter();
  const [floor, setFloor] = useState<FloorState>({ visits, arrivals });
  // The order of a table leaves with its guests
  const [openOrders, setOpenOrders] = useState(orders);
  const [selected, setSelected] = useState(() =>
    tables.find((table) => table.label === initialTable),
  );
  const [filter, setFilter] = useState<TableStatus>();
  const [tab, setTab] = useState('plan');
  const [last, setLast] = useState<{
    done: FloorAction['type'];
    label: string;
    floor: FloorState;
    orders: typeof orders;
  }>();
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<{ source: Source; scrollY: number }>({
    source: 'plan',
    scrollY: 0,
  });

  // The notice stays while the mouse or the focus is on it
  useEffect(() => {
    if (!last) return;
    let timer: ReturnType<typeof setTimeout>;
    const expire = () => {
      if (
        root.current?.querySelector(
          'output[data-undo]:is(:hover, :focus-within)',
        )
      ) {
        timer = setTimeout(expire, NOTICE_MS);
      } else {
        setLast(undefined);
      }
    };
    timer = setTimeout(expire, NOTICE_MS);
    return () => clearTimeout(timer);
  }, [last]);

  const visitOf = (label: string) =>
    floor.visits.find((visit) => visit.label === label) ?? {
      label,
      status: 'free' as const,
    };

  const planTables: PlanTable[] = tables.map((table) => {
    const { status, guests, time, lateMinutes } = visitOf(table.label);
    const item: PlanTable = {
      table,
      status,
      // With the details open the filters are gone, so nothing would explain the fading
      dimmed: Boolean(filter) && !selected && status !== filter,
    };
    if (lateMinutes) {
      item.lateText = t('late', { count: lateMinutes });
      item.lateShort = t('minutes', { count: lateMinutes });
    }
    if (status === 'seated' && guests) {
      item.detail = String(guests);
      item.longDetail = t('guests', { count: guests });
    } else if (status === 'paying' && time) {
      const count = minutesBetween(time, now);
      item.detail = t('minutes', { count });
      item.shortDetail = t('minutesShort', { count });
      item.longDetail = t('billSince', { count });
    } else if (time) {
      item.detail = clockTime(format, time);
      if (status === 'free') {
        item.longDetail = t('nextAt', { time: item.detail });
      }
    }
    item.headline =
      status === 'paying' && time
        ? item.longDetail
        : [t(`status.${status}`), item.longDetail ?? item.detail]
            .filter(Boolean)
            .join(' · ');
    return item;
  });

  const toggleFilter = (status: TableStatus) =>
    setFilter((current) => (current === status ? undefined : status));

  const open = (table: FloorTable | undefined, source: Source) => {
    if (!table) return;
    opener.current = { source, scrollY: window.scrollY };
    if (last && last.label !== table.label) setLast(undefined);
    setSelected(table);
  };
  const openById = (id: string, source: Source) =>
    open(
      tables.find((table) => table.id === id),
      source,
    );

  // Focuses the first of these that is on screen
  const focusFirst = (...selectors: string[]) => {
    for (const selector of selectors) {
      const element = root.current?.querySelector<HTMLElement>(selector);
      element?.focus({ preventScroll: true });
      if (element && document.activeElement === element) return;
    }
  };
  const openersOf = ({ id, label }: FloorTable, source: Source) => [
    ...(source === 'arrival' ? [`[data-arrival-table="${label}"]`] : []),
    ...(source === 'list' ? [`[data-list-table="${id}"]`] : []),
    `[data-table="${id}"]`,
    `[data-list-table="${id}"]`,
  ];

  const close = () => {
    if (!selected) return;
    const { source, scrollY } = opener.current;
    flushSync(() => {
      setSelected(undefined);
    });
    window.scrollTo(0, scrollY);
    focusFirst(...openersOf(selected, source));
  };

  const closeOnEscape = useRef(close);
  useEffect(() => {
    closeOnEscape.current = close;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        closeOnEscape.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const act = (label: string, action: FloorAction) => {
    setLast({ done: action.type, label, floor, orders: openOrders });
    setFloor(applyAction(floor, label, action, now));
    if (['seated', 'cleared', 'paid'].includes(action.type)) {
      setOpenOrders({ ...openOrders, [label]: undefined });
    }
  };

  const undo = () => {
    if (!last) return;
    flushSync(() => {
      setFloor(last.floor);
      setOpenOrders(last.orders);
      setLast(undefined);
    });
    const table = tables.find((item) => item.label === last.label)!;
    focusFirst('[data-table-heading]', ...openersOf(table, 'arrival'));
  };

  const notice = last && (
    <output data-undo className="block">
      <Notice
        // Nothing has been saved anywhere else yet, so no success mark while offline
        tone={offlineSince ? 'info' : 'success'}
        className="py-1 pr-1"
        action={
          <Button variant="quiet" className="px-3 underline" onClick={undo}>
            {t('undo')}
          </Button>
        }
      >
        {t(`done.${last.done}`, { label: last.label })}
        {offlineSince && ` ${t('pendingSync')}`}
      </Notice>
    </output>
  );

  const filters = (
    <StatusFilters
      visits={floor.visits}
      active={filter}
      onToggle={toggleFilter}
    />
  );

  return (
    <div
      ref={root}
      className="flex min-h-dvh flex-col md:h-dvh md:min-h-0 md:overflow-hidden"
    >
      <ManageBar
        restaurant={restaurant}
        time={now}
        view="floor"
        offlineSince={offlineSince}
      />
      <main className="flex min-h-0 flex-1 flex-col md:landscape:flex-row">
        <h1 className="sr-only">{t('title')}</h1>
        <Tabs
          value={tab}
          onValueChange={setTab}
          className="flex min-w-0 flex-col md:min-h-0 md:portrait:h-[calc(65vw+1.5rem)] md:portrait:max-h-[65%] md:portrait:shrink-0 md:landscape:flex-1"
        >
          {/* Looks like a switch, so that it isn't taken for more of the bar's views */}
          <TabList
            className={cn(
              'mx-4 mt-3 gap-0 rounded-md border-2 border-wall bg-surface p-0 md:hidden',
              selected && 'max-md:hidden',
            )}
          >
            <Tab value="plan" className={phoneTab}>
              {t('planTab')}
            </Tab>
            <Tab value="tables" className={phoneTab}>
              {t('tablesTab')}
            </Tab>
          </TabList>
          <TabPanel
            value="plan"
            forceMount
            className="flex flex-col p-2 max-md:data-[state=inactive]:hidden md:min-h-0 md:flex-1 md:p-4"
          >
            <FloorPlan
              fill
              align="top"
              overlayControls="left"
              room={room}
              tables={planTables}
              selectedId={selected?.id}
              onSelect={(id) => openById(id, 'plan')}
              isSelectable={selectAll}
              label={t('planLabel')}
              className="min-h-0 flex-1"
            />
          </TabPanel>
          <TabPanel
            value="tables"
            forceMount
            className={cn(
              '@container px-4 py-2 data-[state=inactive]:hidden md:hidden',
              selected && 'hidden',
            )}
          >
            {filters}
            <div className="mt-2">
              <TableList
                tables={planTables.filter((item) => !item.dimmed)}
                selectedId={selected?.id}
                onSelect={(id) => openById(id, 'list')}
                isSelectable={selectAll}
                label={t('tablesLabel')}
              />
            </div>
          </TabPanel>
        </Tabs>

        <aside
          className={cn(
            '@container flex flex-1 flex-col border-t border-line bg-surface text-ink md:min-h-0 md:landscape:w-80 md:landscape:flex-none md:landscape:border-t-0 md:landscape:border-l xl:landscape:w-[380px]',
            tab === 'tables' && !selected && 'max-md:hidden',
          )}
        >
          {offlineSince && (
            <p className="shrink-0 px-4 pt-3 type-small font-semibold text-muted tabular-nums">
              {t('lastUpdated', { time: clockTime(format, offlineSince) })}
            </p>
          )}
          {selected ? (
            <TableDetails
              key={selected.id}
              table={selected}
              visit={visitOf(selected.label)}
              arrival={arrivalFor(floor.arrivals, selected.label)}
              order={openOrders[selected.label]}
              now={now}
              onAction={(action) => act(selected.label, action)}
              onBack={close}
              notice={notice}
            />
          ) : (
            <>
              <div className="min-h-0 flex-1 p-4 md:overflow-y-auto">
                {filters}
                <div className="mt-4 border-t border-line pt-4">
                  <FloorQueue
                    arrivals={floor.arrivals}
                    waitlist={waitlist}
                    now={now}
                    onSelectTable={(label) =>
                      open(
                        tables.find((table) => table.label === label),
                        'arrival',
                      )
                    }
                  />
                </div>
              </div>
              {notice && (
                <div className="sticky bottom-0 shrink-0 border-t border-line bg-surface p-4">
                  {notice}
                </div>
              )}
            </>
          )}
        </aside>
      </main>
    </div>
  );
}

const selectAll = () => true;

const phoneTab =
  'min-h-11 flex-1 rounded-sm border-b-0 data-[state=active]:bg-ink data-[state=active]:text-surface data-[state=active]:hover:text-surface';
