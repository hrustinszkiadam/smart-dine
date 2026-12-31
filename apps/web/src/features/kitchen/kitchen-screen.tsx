'use client';

import type { Kitchen, KitchenTicket } from '@smartdine/contracts';
import { CirclePause, TriangleAlert, Undo2, WifiOff } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { contentId } from '@/components/site/skip-link';
import { Button } from '@/components/ui/button';
import { useStaff } from '@/features/staff/staff-context';
import { LoadingFailed, StaffLoading } from '@/features/staff/member-gate';
import type { Connection } from '@/features/staff/use-live';
import {
  outdatedSince,
  serviceProblem,
} from '@/features/staff/use-service-action';
import { cn } from '@/lib/cn';
import { localTime } from '@/lib/local-time';
import { useNow } from '@/lib/use-now';
import { barButton, KitchenBar } from './kitchen-bar';
import { moved, withTicket } from './kitchen-state';
import { TicketCard } from './ticket-card';
import { useHiddenCount, useReturnToStart } from './use-hidden-count';
import { type Move, useKitchen } from './use-kitchen';
import { useRailMotion } from './use-rail-motion';

const UNDO_MS = 8000;
const TICK_MS = 250;
const PROBLEM_MS = 10_000;
// One wet finger often lands twice
const REPEAT_MS = 600;

const nextStatus = {
  queued: 'preparing',
  preparing: 'ready',
  ready: 'served',
} as const;

interface UndoEntry {
  before: KitchenTicket;
  after: KitchenTicket;
  msLeft: number;
}

function ticketButton(rail: HTMLElement | null, id: string) {
  return rail?.querySelector<HTMLElement>(`[data-ticket="${id}"] button`);
}

/** Keeps the keyboard focus on the rail when the focused ticket is about to leave it. */
function passFocus(rail: HTMLElement | null, leaving: string[]) {
  const items = [...(rail?.children ?? [])] as HTMLElement[];
  const index = items.findIndex((item) =>
    item.contains(document.activeElement),
  );
  const stays = (item: HTMLElement) => !leaving.includes(item.dataset.ticket!);
  if (index < 0 || stays(items[index]!)) return;

  const neighbor =
    items.slice(index + 1).find(stays) ?? items.slice(0, index).findLast(stays);
  neighbor?.querySelector('button')?.focus();
}

export function KitchenScreen() {
  const { kitchen, move } = useKitchen();

  if (kitchen.isPending) return <StaffLoading />;
  if (!kitchen.data) {
    return (
      <LoadingFailed
        isRetrying={kitchen.isFetching}
        onRetry={kitchen.refetch}
      />
    );
  }
  return (
    <KitchenDisplay
      kitchen={kitchen.data}
      loadedAt={outdatedSince(kitchen)}
      onMove={move}
    />
  );
}

function KitchenDisplay({
  kitchen: { restaurant, tickets, lastOrderAt },
  loadedAt,
  onMove,
}: {
  kitchen: Kitchen;
  /** Set while newer orders can't be loaded. */
  loadedAt?: Date;
  onMove: (move: Move) => Promise<unknown>;
}) {
  const t = useTranslations('Kitchen');
  const problems = useTranslations('Manage.problems');
  const format = useFormatter();
  const now = useNow();
  const { connection: live, resume } = useStaff();
  const connection: Connection =
    loadedAt && !('since' in live) ? { state: 'lost', since: loadedAt } : live;
  // Oldest press first, one entry per ticket
  const [undos, setUndos] = useState<UndoEntry[]>([]);
  /** A served ticket whose return isn't among the loaded ones yet. */
  const [returning, setReturning] = useState<KitchenTicket>();
  const [problem, setProblem] = useState<ReturnType<typeof serviceProblem>>();
  const [announcement, setAnnouncement] = useState('');
  const [isHovered, setHovered] = useState(false);
  const [isFocused, setFocused] = useState(false);
  const [rail, setRail] = useState<HTMLUListElement | null>(null);
  const main = useRef<HTMLElement>(null);
  const exits = useRef<HTMLDivElement>(null);
  useRailMotion(main, exits);
  const lastPress = useRef(new Map<string, number>());

  const unserved = tickets.filter(({ status }) => status !== 'served');
  // A served ticket holds its place while it can be undone
  const kept = undos.flatMap(({ after }) =>
    after.status === 'served' ? [after] : [],
  );
  if (returning) kept.push(returning);
  const shown = kept
    .filter((ticket) => !unserved.some(({ id }) => id === ticket.id))
    .reduce(withTicket, unserved);
  const countOf = (status: KitchenTicket['status']) =>
    unserved.filter((ticket) => ticket.status === status).length;
  const hidden = useHiddenCount(rail);
  useReturnToStart(rail);
  const latest = undos.at(-1);
  const isPaused = isHovered || isFocused;

  useEffect(() => {
    if (undos.length === 0 || isPaused) return;
    const timer = setTimeout(() => {
      const next = undos.map((undo) => ({
        ...undo,
        msLeft: undo.msLeft - TICK_MS,
      }));
      passFocus(
        rail,
        next
          .filter(
            ({ after, msLeft }) => msLeft <= 0 && after.status === 'served',
          )
          .map(({ after }) => after.id),
      );
      setUndos(next.filter((undo) => undo.msLeft > 0));
    }, TICK_MS);
    return () => clearTimeout(timer);
  }, [undos, isPaused, rail]);

  useEffect(() => {
    if (!problem) return;
    const timer = setTimeout(() => setProblem(undefined), PROBLEM_MS);
    return () => clearTimeout(timer);
  }, [problem]);

  function isRepeat(key: string, time: number) {
    if (time - (lastPress.current.get(key) ?? -REPEAT_MS) < REPEAT_MS) {
      return true;
    }
    lastPress.current.set(key, time);
    return false;
  }

  const withoutUndo = (id: string) => (entries: UndoEntry[]) =>
    entries.filter(({ after }) => after.id !== id);

  async function send(move: Move) {
    setProblem(undefined);
    try {
      await onMove(move);
    } catch (error) {
      setUndos(withoutUndo(move.ticket.id));
      setAnnouncement('');
      setProblem(serviceProblem(error as Error));
    } finally {
      setReturning(undefined);
    }
  }

  function advance(ticket: KitchenTicket, time: number) {
    if (ticket.status === 'served' || isRepeat(ticket.id, time)) return;
    const status = nextStatus[ticket.status];
    setUndos([
      ...withoutUndo(ticket.id)(undos),
      { before: ticket, after: moved(ticket, status), msLeft: UNDO_MS },
    ]);
    setAnnouncement(
      t(`done.${ticket.status}`, { table: ticket.table, round: ticket.round }),
    );
    void send({ ticket, status });
  }

  function revert({ before, after }: UndoEntry, time: number) {
    if (isRepeat('undo', time)) return;
    setReturning(moved(after, before.status));
    setUndos(withoutUndo(after.id));
    setAnnouncement('');
    // The button unmounts with the last entry and would never report leaving
    if (undos.length === 1) {
      setHovered(false);
      setFocused(false);
    }
    ticketButton(rail, after.id)?.focus();
    void send({ ticket: after, status: before.status });
  }

  function scroll(direction: -1 | 1) {
    rail?.scrollBy({ left: direction * rail.clientWidth });
  }

  const time = (moment: Date | string) =>
    localTime(format, moment, restaurant.timeZone);

  return (
    <div
      data-theme="kitchen"
      className="grid h-dvh grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_minmax(0,1fr)_auto] bg-bg md:flex md:flex-col"
    >
      <div className="col-span-2 row-start-1 shrink-0">
        {connection.state === 'lost' && (
          <Alarm icon={<WifiOff aria-hidden className={alarmIcon} />}>
            {t('outOfDate', { time: time(connection.since) })}
          </Alarm>
        )}
        {connection.state === 'paused' && (
          <Alarm
            icon={<CirclePause aria-hidden className={alarmIcon} />}
            action={
              <Button
                variant="secondary"
                className={cn(barButton, 'ml-auto shrink-0 text-ink')}
                onClick={resume}
              >
                {t('resume')}
              </Button>
            }
          >
            {t('paused', { time: time(connection.since) })}
          </Alarm>
        )}
        {problem && (
          <Alarm icon={<TriangleAlert aria-hidden className={alarmIcon} />}>
            {problems(problem)}
          </Alarm>
        )}
      </div>
      <KitchenBar
        connection={connection}
        counts={{
          queued: countOf('queued'),
          preparing: countOf('preparing'),
          ready: countOf('ready'),
        }}
        hidden={hidden}
        onScroll={scroll}
        now={now}
        timeZone={restaurant.timeZone}
        undo={
          latest && (
            <div className="col-span-2 row-start-4 px-4 py-3 md:min-w-0 md:p-0">
              <Button
                variant="secondary"
                className={cn(barButton, 'w-full')}
                onClick={(event) => revert(latest, event.timeStamp)}
                onPointerEnter={() => setHovered(true)}
                onPointerLeave={() => setHovered(false)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
              >
                <Undo2 aria-hidden className="size-[1.2em] shrink-0" />
                {t('undo', { table: latest.after.table })}
              </Button>
            </div>
          )
        }
      />

      <main
        ref={main}
        id={contentId}
        tabIndex={-1}
        className="relative col-span-2 row-start-3 flex min-h-0 flex-1 flex-col outline-none"
      >
        {shown.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-[2.5rem] leading-tight font-bold text-balance font-stretch-[85%] xl:text-[5rem]">
              {t('empty')}
            </p>
            {lastOrderAt && (
              <p className="text-[1.25rem] text-on-bg-muted tabular-nums xl:text-[2.125rem]">
                {t('lastOrder', { time: time(lastOrderAt) })}
              </p>
            )}
          </div>
        ) : (
          // The side margin clips the next column, the padding leaves room for focus rings
          <ul
            ref={setRail}
            className="relative flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 pt-1.5 pb-4 motion-safe:scroll-smooth md:mx-2.5 md:flex-wrap md:content-start md:px-1.5 xl:mx-4.5"
          >
            {shown.map((ticket) => (
              <TicketCard
                key={ticket.id}
                ticket={ticket}
                now={now}
                dishLocale={restaurant.defaultLocale}
                onAdvance={(at) => advance(ticket, at)}
              />
            ))}
          </ul>
        )}
        <div
          ref={exits}
          inert
          className="pointer-events-none absolute inset-0 overflow-clip"
        />
      </main>

      <output className="sr-only">{announcement}</output>
    </div>
  );
}

const alarmIcon = 'size-[1.4em] shrink-0';

function Alarm({
  icon,
  action,
  children,
}: {
  icon: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div
      role="alert"
      className="flex items-center gap-4 bg-danger px-4 py-3 text-[1.25rem] font-bold text-on-danger font-stretch-[85%] xl:px-6 xl:text-[2.125rem]"
    >
      {icon}
      <p>{children}</p>
      {action}
    </div>
  );
}
