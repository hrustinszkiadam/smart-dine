import type { LiveEvent } from '@smartdine/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const quietMs = 3000;
const idleMs = 10 * 60_000;
const hiddenMs = 60_000;
const retryMs = { min: 1000, spread: 4000 };

/** What each event makes outdated. */
const screens: Record<LiveEvent, string[]> = {
  'tables.changed': ['floor'],
  'tickets.changed': ['floor', 'kitchen'],
};

export type Connection =
  | { state: 'connecting' | 'connected' }
  /** `paused` saves the server's memory while nobody uses the screen. */
  | { state: 'lost' | 'paused'; since: Date };

/**
 * Loads the staff screens again when something changes at the restaurant. Events can get lost,
 * so everything is also loaded after each connect.
 */
export function useLive(restaurantId: string, onRefused: () => void) {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<Connection>({
    state: 'connecting',
  });
  const resume = useRef(() => {});
  const refuse = useEffectEvent(onRefused);

  useEffect(() => {
    const socket = io('/live', {
      path: '/api/socket.io',
      addTrailingSlash: false,
      transports: ['websocket'],
      auth: { restaurantId },
      forceNew: true,
    });
    let lostAt: Date | undefined;
    const timers: Partial<
      Record<
        'quiet' | 'idle' | 'hidden' | 'retry',
        ReturnType<typeof setTimeout>
      >
    > = {};

    const reload = (names: string[]) => {
      for (const name of names) {
        void queryClient.invalidateQueries({ queryKey: [name, restaurantId] });
      }
    };
    const lose = () => {
      if (lostAt) return;
      const since = new Date();
      lostAt = since;
      timers.quiet = setTimeout(
        () => setConnection({ state: 'lost', since }),
        quietMs,
      );
    };
    const retry = () => {
      clearTimeout(timers.retry);
      timers.retry = setTimeout(
        () => socket.connect(),
        retryMs.min + Math.random() * retryMs.spread,
      );
    };
    const pause = () => {
      clearTimeout(timers.quiet);
      clearTimeout(timers.retry);
      lostAt ??= new Date();
      socket.disconnect();
      setConnection({ state: 'paused', since: lostAt });
    };
    const stayAwake = () => {
      clearTimeout(timers.idle);
      timers.idle = setTimeout(pause, idleMs);
      if (socket.active) return;
      if (lostAt) setConnection({ state: 'lost', since: lostAt });
      socket.connect();
    };
    const onVisibility = () => {
      clearTimeout(timers.hidden);
      if (document.hidden) timers.hidden = setTimeout(pause, hiddenMs);
      else stayAwake();
    };

    socket.on('connect', () => {
      clearTimeout(timers.quiet);
      lostAt = undefined;
      setConnection({ state: 'connected' });
      reload(['floor', 'kitchen']);
    });
    socket.on('disconnect', (reason) => {
      if (reason === 'io client disconnect') return;
      lose();
      if (!socket.active) retry();
    });
    socket.on('connect_error', ({ message }) => {
      lose();
      // While it is active, it connects again by itself
      if (socket.active) return;
      if (message === 'UNAUTHENTICATED' || message === 'FORBIDDEN') refuse();
      else retry();
    });
    for (const [event, names] of Object.entries(screens)) {
      socket.on(event, () => {
        stayAwake();
        reload(names);
      });
    }

    lose();
    stayAwake();
    resume.current = stayAwake;
    const inputs = ['pointerdown', 'keydown'];
    for (const input of inputs) window.addEventListener(input, stayAwake);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      for (const input of inputs) window.removeEventListener(input, stayAwake);
      document.removeEventListener('visibilitychange', onVisibility);
      for (const timer of Object.values(timers)) clearTimeout(timer);
      socket.disconnect();
    };
  }, [queryClient, restaurantId]);

  return { connection, resume: () => resume.current() };
}
