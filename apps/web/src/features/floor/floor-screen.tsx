'use client';

import type { Floor } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Notice } from '@/components/ui/notice';
import { Tab, TabList, TabPanel, Tabs } from '@/components/ui/tabs';
import { FloorPlan } from '@/features/floor-plan/floor-plan';
import { TableList } from '@/features/floor-plan/table-list';
import { OrderPad } from '@/features/orders/order-pad';
import { ManageBar } from '@/features/staff/manage-bar';
import { LoadingFailed, StaffLoading } from '@/features/staff/member-gate';
import { useStaff } from '@/features/staff/staff-context';
import { useLockWhenIdle } from '@/features/staff/use-lock-when-idle';
import {
  outdatedSince,
  serviceProblem,
  useFloor,
  useServiceAction,
} from '@/features/staff/use-service-action';
import { cn } from '@/lib/cn';
import { useNow } from '@/lib/use-now';
import { ArrivalList } from './arrival-list';
import { type TableState, tableStates } from './floor-state';
import { StatusFilters } from './status-filters';
import { TableDetails } from './table-details';
import { usePlanTables } from './use-plan-tables';

/** Where the details were opened from, and so where the focus returns. */
type Source = 'plan' | 'list' | 'arrival';

export function FloorScreen() {
  useLockWhenIdle();
  const floor = useFloor();

  if (floor.isPending) return <StaffLoading />;
  if (!floor.data) {
    return (
      <LoadingFailed isRetrying={floor.isFetching} onRetry={floor.refetch} />
    );
  }
  return <OpenFloor floor={floor.data} loadedAt={outdatedSince(floor)} />;
}

function OpenFloor({
  floor,
  loadedAt,
}: {
  floor: Floor;
  /** Set while newer data can't be loaded. */
  loadedAt?: Date;
}) {
  const t = useTranslations('Floor');
  const problems = useTranslations('Manage.problems');
  const now = useNow();
  const { timeZone } = floor.restaurant;
  const states = tableStates(floor, now);
  const action = useServiceAction();
  const [selectedId, setSelectedId] = useState<string>();
  const [filter, setFilter] = useState<TableState['status']>();
  const [view, setView] = useState('plan');
  /** A sent order, by its bill. */
  const [done, setDone] = useState<{ tabId: string; round: number }>();
  const [orderingTabId, setOrderingTabId] = useState<string>();
  const { drafts, setDrafts, attemptsRef } = useStaff();
  const root = useRef<HTMLDivElement>(null);
  const opener = useRef<{ source: Source; scrollY: number }>({
    source: 'plan',
    scrollY: 0,
  });

  const selected = states.find(({ table }) => table.id === selectedId);
  const tab = selected?.visit?.tab;
  const planTables = usePlanTables(states, now, timeZone).map((item) => ({
    ...item,
    // With the details open the filters are gone, so nothing would explain the fading
    dimmed: Boolean(filter) && !selected && item.status !== filter,
  }));

  const forget = () => {
    setDone(undefined);
    action.reset();
  };

  const open = (id: string, source: Source) => {
    opener.current = { source, scrollY: window.scrollY };
    if (id !== selectedId) forget();
    setSelectedId(id);
  };

  // Focuses the first of these that is on screen
  const focusFirst = (...selectors: string[]) => {
    for (const selector of selectors) {
      const element = root.current?.querySelector<HTMLElement>(selector);
      element?.focus({ preventScroll: true });
      if (element && document.activeElement === element) return;
    }
  };

  const close = () => {
    if (!selectedId) return;
    const { source, scrollY } = opener.current;
    flushSync(() => {
      setSelectedId(undefined);
    });
    window.scrollTo(0, scrollY);
    focusFirst(
      ...(source === 'arrival' ? [`[data-arrival-table="${selectedId}"]`] : []),
      ...(source === 'list' ? [`[data-list-table="${selectedId}"]`] : []),
      `[data-table="${selectedId}"]`,
      `[data-list-table="${selectedId}"]`,
    );
  };

  const onKeyDown = useEffectEvent((event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.defaultPrevented) close();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKeyDown(event);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const notice = (
    <>
      {action.isError && (
        <Notice tone="danger" role="alert">
          {problems(serviceProblem(action.error))}
        </Notice>
      )}
      <output className="empty:absolute">
        {!action.isError && done && done.tabId === tab?.id && (
          <Notice tone="success">
            {t('orderSent', { round: done.round })}
          </Notice>
        )}
      </output>
    </>
  );

  // Nobody can send an order for a bill that was closed on another device
  const billIds = states.flatMap(({ visit }) => visit?.tab?.id ?? []);
  const orphan = Object.keys(drafts).find((id) => !billIds.includes(id));
  useEffect(() => {
    if (!orphan) return;
    setDrafts((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([id]) => id !== orphan),
      ),
    );
  }, [orphan, setDrafts]);

  const filters = (
    <StatusFilters
      tables={states}
      active={filter}
      onToggle={(status) =>
        setFilter((current) => (current === status ? undefined : status))
      }
    />
  );

  return (
    <div
      ref={root}
      className="flex min-h-dvh flex-col md:h-dvh md:min-h-0 md:overflow-hidden"
    >
      <ManageBar
        view="floor"
        now={now}
        timeZone={timeZone}
        outdatedSince={loadedAt}
      />
      <main className="flex min-h-0 flex-1 flex-col md:landscape:flex-row">
        <h1 className="sr-only">{t('title')}</h1>
        <Tabs
          value={view}
          onValueChange={setView}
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
              room={floor.room}
              tables={planTables}
              selectedId={selectedId}
              onSelect={(id) => open(id, 'plan')}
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
                selectedId={selectedId}
                onSelect={(id) => open(id, 'list')}
                isSelectable={selectAll}
                label={t('tablesLabel')}
              />
            </div>
          </TabPanel>
        </Tabs>

        <aside
          className={cn(
            '@container flex flex-1 flex-col border-t border-line bg-surface text-ink md:min-h-0 md:landscape:w-80 md:landscape:flex-none md:landscape:border-t-0 md:landscape:border-l xl:landscape:w-[380px]',
            view === 'tables' && !selected && 'max-md:hidden',
          )}
        >
          {selected ? (
            <TableDetails
              key={selected.table.id}
              state={selected}
              now={now}
              timeZone={timeZone}
              isBusy={action.isPending}
              onAction={(next) => {
                setDone(undefined);
                action.mutate(next);
              }}
              onOrder={() => {
                forget();
                setOrderingTabId(tab?.id);
              }}
              onBack={close}
              notice={notice}
            />
          ) : (
            <div className="min-h-0 flex-1 p-4 md:overflow-y-auto">
              {filters}
              <div className="mt-4 border-t border-line pt-4">
                <ArrivalList
                  arrivals={floor.arrivals}
                  tables={floor.tables}
                  now={now}
                  timeZone={timeZone}
                  onSelectTable={(id) => open(id, 'arrival')}
                />
              </div>
            </div>
          )}
        </aside>
      </main>
      {selected && tab && (
        <OrderPad
          open={orderingTabId === tab.id && tab.status === 'open'}
          onClose={() => setOrderingTabId(undefined)}
          attemptsRef={attemptsRef}
          tabId={tab.id}
          table={selected.table.label}
          currency={tab.total.currency}
          lines={drafts[tab.id] ?? []}
          onChange={(lines) =>
            setDrafts((current) => ({ ...current, [tab.id]: lines }))
          }
          onSent={(round) => setDone({ tabId: tab.id, round })}
        />
      )}
    </div>
  );
}

const selectAll = () => true;

const phoneTab =
  'min-h-11 flex-1 rounded-sm border-b-0 data-[state=active]:bg-ink data-[state=active]:text-surface data-[state=active]:hover:text-surface';
