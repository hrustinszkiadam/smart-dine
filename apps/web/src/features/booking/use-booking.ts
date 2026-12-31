import type { FloorTable, Slot } from '@smartdine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { useRef, useState } from 'react';
import { ApiError } from '@/lib/api/api-error';
import { answerOf, api } from '@/lib/api/browser';
import { ensureUser } from '@/lib/api/session';
import {
  confirmReservation,
  getAvailability,
  holdTable,
  payDeposit,
} from '@/lib/api/generated';
import type { BookingDay, BookingStep, BookingVenue } from './types';
import { useChoices, type Choices } from './use-choices';
import { useDraft, type Hold } from './use-draft';

const refreshMs = 30_000;
const usualTime = '19:00';

export type BookingProblem = 'notBookable' | 'ended' | 'rateLimited' | 'failed';

interface TableAtTime {
  table: FloorTable;
  slot: Slot;
}

type Wanted = TableAtTime & Pick<Choices, 'partySize' | 'date'>;

interface Lost {
  table: FloorTable;
  time: string;
  startsAt: string;
}

/** The choices, the draft and the requests behind the booking page. */
export function useBooking(venue: BookingVenue, days: readonly BookingDay[]) {
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { choices, choose } = useChoices(venue, days);
  const { draft, changeDraft, emptyDraft } = useDraft(venue.slug);
  const [lost, setLost] = useState<Lost>();
  const [problem, setProblem] = useState<BookingProblem>();
  const attempt = useRef({ wanted: '', key: '' });
  const hasChangedMind = useRef(false);
  const { partySize, date } = choices;

  const availability = useQuery({
    queryKey: ['availability', venue.id, date],
    queryFn: ({ signal }) =>
      answerOf(
        getAvailability({
          client: api,
          path: { id: venue.id },
          query: { date },
          signal,
        }),
      ),
    refetchInterval: refreshMs,
  });
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: ['availability', venue.id] });

  const hold = heldFor(draft.hold, choices) ? draft.hold : undefined;
  const slots = (availability.data?.slots ?? []).map((slot) => ({
    ...slot,
    isFree: venue.tables.some(
      ({ id, seats }) => seats >= partySize && slot.freeTableIds.includes(id),
    ),
  }));
  const freeSlots = slots.filter(({ isFree }) => isFree);
  const slot = choices.time
    ? freeSlots.find(({ time }) => time === choices.time)
    : (freeSlots.find(({ time }) => time >= usualTime) ?? freeSlots.at(-1));
  const time = hold || availability.isPending ? choices.time : slot?.time;

  const stopWith = (reason: BookingProblem, step?: BookingStep) => {
    setProblem(reason);
    if (step) changeDraft({ hold: undefined, step });
  };

  const handleFailure = async (error: Error, wanted: Lost) => {
    const code = error instanceof ApiError ? error.code : undefined;
    if (!code) return stopWith('failed');
    if (code === 'RATE_LIMITED') return stopWith('rateLimited');
    await refresh();
    const hasStarted = Date.parse(wanted.startsAt) <= Date.now();
    if (code === 'NOT_BOOKABLE' || hasStarted) {
      choose({ time: undefined, tableId: undefined });
      return stopWith('notBookable', 'time');
    }
    choose({ tableId: undefined });
    if (code !== 'TABLE_TAKEN' && code !== 'HOLD_EXPIRED') {
      return stopWith('ended', 'table');
    }
    setLost(wanted);
    changeDraft({ hold: undefined, step: 'table' });
  };

  const lostOf = ({ tableId, time: heldTime, startsAt }: Hold): Lost => ({
    table: venue.tables.find(({ id }) => id === tableId)!,
    time: heldTime,
    startsAt,
  });

  const holding = useMutation({
    networkMode: 'always',
    mutationFn: async ({
      table,
      slot: { startsAt },
      partySize: guests,
    }: Wanted) => {
      const user = await ensureUser();
      const wanted = `${table.id} ${startsAt} ${guests}`;
      if (attempt.current.wanted !== wanted) {
        attempt.current = { wanted, key: crypto.randomUUID() };
      }
      const reservation = await answerOf(
        holdTable({
          client: api,
          path: { id: venue.id },
          headers: { 'Idempotency-Key': attempt.current.key },
          body: { tableId: table.id, startsAt, partySize: guests, locale },
        }),
      );
      return { user, reservation };
    },
    onMutate: () => {
      hasChangedMind.current = false;
      setProblem(undefined);
    },
    onSuccess: ({ user, reservation }, { table, slot: held, ...asked }) => {
      attempt.current = { wanted: '', key: '' };
      if (hasChangedMind.current) return;
      setLost(undefined);
      choose({ ...asked, time: held.time, tableId: table.id });
      const { details } = draft;
      const known =
        user && !user.isAnonymous
          ? { name: user.name, email: user.email }
          : undefined;
      changeDraft({
        step: 'details',
        hold: {
          reservationId: reservation.id,
          expiresAt: reservation.holdExpiresAt!,
          startsAt: held.startsAt,
          deposit: reservation.deposit?.amount ?? null,
          ...asked,
          time: held.time,
          tableId: table.id,
        },
        details: {
          ...details,
          ...known,
          ...Object.fromEntries(
            Object.entries(details).filter(([, typed]) => typed),
          ),
        },
      });
    },
    onError: (error, { table, slot: held }) => {
      if (error instanceof ApiError && error.code) {
        attempt.current = { wanted: '', key: '' };
      }
      if (hasChangedMind.current) return refresh();
      return handleFailure(error, {
        table,
        time: held.time,
        startsAt: held.startsAt,
      });
    },
  });

  const confirming = useMutation({
    networkMode: 'always',
    mutationFn: ({ reservationId }: Hold) =>
      answerOf(
        confirmReservation({
          client: api,
          path: { id: reservationId },
          body: draft.details,
        }),
      ),
    onMutate: () => setProblem(undefined),
    onSuccess: ({ id }, confirmed) => {
      changeDraft({
        ...emptyDraft,
        hold: undefined,
        booked: { ...confirmed, guestName: draft.details.name.trim() },
      });
      window.history.replaceState(null, '', `?booked=${id}`);
    },
    onError: (error, held) => handleFailure(error, lostOf(held)),
  });

  const paying = useMutation({
    networkMode: 'always',
    mutationFn: ({ reservationId }: Hold) =>
      answerOf(
        payDeposit({
          client: api,
          path: { id: reservationId },
          body: draft.details,
        }),
      ),
    onMutate: () => setProblem(undefined),
    onSuccess: ({ url }) => {
      // The next reservation in this tab starts from the beginning
      window.addEventListener(
        'pagehide',
        () => changeDraft({ step: 'party' }),
        { once: true },
      );
      window.location.assign(url);
    },
    onError: (error, held) => handleFailure(error, lostOf(held)),
  });

  // A second click can arrive before the button shows that it is busy
  const once = (start: () => void) => {
    if (queryClient.isMutating() === 0) start();
  };

  return {
    choices,
    choose: (change: Partial<Choices>) => {
      hasChangedMind.current = true;
      setProblem(undefined);
      setLost(undefined);
      choose(change);
    },
    draft,
    changeDraft,
    availability,
    slots,
    slot,
    time,
    hold,
    lost,
    problem,
    holdTable: (wanted: TableAtTime) =>
      once(() => holding.mutate({ ...wanted, partySize, date })),
    isHolding: holding.isPending,
    confirm: () =>
      hold && once(() => (hold.deposit ? paying : confirming).mutate(hold)),
    isConfirming: confirming.isPending || paying.isPending,
  };
}

function heldFor(hold: Hold | undefined, choices: Choices) {
  return (
    hold?.date === choices.date &&
    hold.time === choices.time &&
    hold.tableId === choices.tableId &&
    hold.partySize === choices.partySize
  );
}
