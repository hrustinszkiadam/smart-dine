'use client';

import { Undo2, WifiOff } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { barButton, KitchenBar } from './kitchen-bar';
import { TicketCard } from './ticket-card';
import type { KitchenTicket, TicketState } from './types';
import { useHiddenCount, useReturnToStart } from './use-hidden-count';

const UNDO_MS = 8000;
const TICK_MS = 250;
// One wet finger often lands twice
const REPEAT_MS = 600;

const nextState: Record<TicketState, TicketState | null> = {
  queued: 'preparing',
  preparing: 'ready',
  ready: null,
};

interface UndoEntry {
  ticket: KitchenTicket;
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

interface KitchenDisplayProps {
  tickets: KitchenTicket[];
  dishLocale: string;
  now: Date;
  timeZone: string;
  lastOrderAt: Date;
  /** Set while the connection is down. */
  offlineSince?: Date;
}

export function KitchenDisplay({
  tickets,
  dishLocale,
  now,
  timeZone,
  lastOrderAt,
  offlineSince,
}: KitchenDisplayProps) {
  const t = useTranslations('Kitchen');
  const format = useFormatter();
  // null: served
  const [moved, setMoved] = useState<Record<string, TicketState | null>>({});
  // Oldest press first, one entry per ticket
  const [undos, setUndos] = useState<UndoEntry[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const [isHovered, setHovered] = useState(false);
  const [isFocused, setFocused] = useState(false);
  const [rail, setRail] = useState<HTMLUListElement | null>(null);
  const lastPress = useRef(new Map<string, number>());

  const stateOf = (ticket: KitchenTicket) =>
    ticket.id in moved ? moved[ticket.id]! : ticket.state;
  // A served ticket holds its place while it can be undone
  const shown = tickets.flatMap((ticket) => {
    const state = stateOf(ticket);
    const isKept = state || undos.some((undo) => undo.ticket.id === ticket.id);
    return isKept ? [{ ...ticket, state }] : [];
  });
  const counts = { queued: 0, preparing: 0, ready: 0 };
  for (const { state } of shown) if (state) counts[state] += 1;
  const hidden = useHiddenCount(rail);
  useReturnToStart(rail);
  const latest = undos.at(-1)?.ticket;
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
            ({ ticket, msLeft }) => msLeft <= 0 && moved[ticket.id] === null,
          )
          .map(({ ticket }) => ticket.id),
      );
      setUndos(next.filter((undo) => undo.msLeft > 0));
    }, TICK_MS);
    return () => clearTimeout(timer);
  }, [undos, isPaused, rail, moved]);

  function isRepeat(key: string, time: number) {
    if (time - (lastPress.current.get(key) ?? -REPEAT_MS) < REPEAT_MS) {
      return true;
    }
    lastPress.current.set(key, time);
    return false;
  }

  function advance(ticket: KitchenTicket, time: number) {
    if (isRepeat(ticket.id, time)) return;
    setMoved({ ...moved, [ticket.id]: nextState[ticket.state] });
    setUndos([
      ...undos.filter((undo) => undo.ticket.id !== ticket.id),
      { ticket, msLeft: UNDO_MS },
    ]);
    setAnnouncement(
      t(`done.${ticket.state}`, { table: ticket.table, round: ticket.round }),
    );
  }

  function revert(ticket: KitchenTicket, time: number) {
    if (isRepeat('undo', time)) return;
    setMoved({ ...moved, [ticket.id]: ticket.state });
    setUndos(undos.filter((undo) => undo.ticket.id !== ticket.id));
    setAnnouncement('');
    // The button unmounts with the last entry and would never report leaving
    if (undos.length === 1) {
      setHovered(false);
      setFocused(false);
    }
    ticketButton(rail, ticket.id)?.focus();
  }

  function scroll(direction: -1 | 1) {
    rail?.scrollBy({ left: direction * rail.clientWidth });
  }

  const time = (date: Date) =>
    format.dateTime(date, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    });

  return (
    <div
      data-theme="kitchen"
      className="grid h-dvh grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_auto_minmax(0,1fr)_auto] bg-bg md:flex md:flex-col"
    >
      {offlineSince && (
        <div
          role="alert"
          className="col-span-2 row-start-1 flex shrink-0 items-center gap-4 bg-danger px-4 py-3 text-[1.25rem] font-bold text-on-danger font-stretch-[85%] xl:px-6 xl:text-[2.125rem]"
        >
          <WifiOff aria-hidden className="size-[1.4em] shrink-0" />
          <p>{t('outOfDate', { time: time(offlineSince) })}</p>
        </div>
      )}
      <KitchenBar
        counts={counts}
        hidden={hidden}
        onScroll={scroll}
        now={now}
        timeZone={timeZone}
        isOnline={!offlineSince}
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
                {t('undo', { table: latest.table })}
              </Button>
            </div>
          )
        }
      />

      <main className="col-span-2 row-start-3 flex min-h-0 flex-1 flex-col">
        {shown.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-[2.5rem] leading-tight font-bold text-balance font-stretch-[85%] xl:text-[5rem]">
              {t('empty')}
            </p>
            <p className="text-[1.25rem] text-on-bg-muted tabular-nums xl:text-[2.125rem]">
              {t('lastOrder', { time: time(lastOrderAt) })}
            </p>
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
                dishLocale={dishLocale}
                onAdvance={(at) => {
                  const { state } = ticket;
                  if (state) advance({ ...ticket, state }, at);
                }}
              />
            ))}
          </ul>
        )}
      </main>

      <output className="sr-only">{announcement}</output>
    </div>
  );
}
