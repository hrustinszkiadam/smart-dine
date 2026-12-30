import type { Money } from '@smartdine/contracts';
import { useMemo, useSyncExternalStore } from 'react';
import type { Choices } from './use-choices';
import type { BookingStep, GuestDetails } from './types';

type Chosen = { [Name in keyof Choices]: NonNullable<Choices[Name]> };

export interface Hold extends Chosen {
  reservationId: string;
  startsAt: string;
  expiresAt: string;
  /** What has to be paid before the table is reserved. */
  deposit: Money | null;
}

export interface Draft {
  step: BookingStep;
  details: GuestDetails;
  hold?: Hold;
  booked?: Hold & { guestName: string };
}

const emptyDraft: Draft = {
  step: 'party',
  details: { name: '', email: '', phone: '', note: '' },
};

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const parse = (saved: string | null): Draft =>
  saved ? (JSON.parse(saved) as Draft) : emptyDraft;

/** What the guest typed, kept in this tab only, so that a new language or a reload loses nothing. */
export function useDraft(slug: string) {
  // A new version of Draft needs a new key
  const key = `booking:2:${slug}`;
  const saved = useSyncExternalStore(
    subscribe,
    () => sessionStorage.getItem(key),
    () => null,
  );
  const draft = useMemo(() => parse(saved), [saved]);

  const changeDraft = (change: Partial<Draft>) => {
    const next = { ...parse(sessionStorage.getItem(key)), ...change };
    sessionStorage.setItem(key, JSON.stringify(next));
    for (const listener of listeners) listener();
  };

  return { draft, changeDraft, emptyDraft };
}
