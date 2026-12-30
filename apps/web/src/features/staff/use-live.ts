import { type LiveEvent, liveEvents } from '@smartdine/contracts';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { io } from 'socket.io-client';

const quietMs = 3000;
const idleMinutes = 10;
const checkMs = 30_000;
const hiddenMs = 60_000;
const retryMs = { min: 1000, spread: 4000 };

export type Connection =
  | { state: 'connecting' | 'connected' }
  /** `paused` saves the server's memory while nobody uses the screen. */
  | { state: 'lost' | 'paused'; since: Date };

interface LiveOptions {
  /** What the server checks: a membership at the restaurant, or the token of a table. */
  auth: { restaurantId: string } | { tableToken: string };
  /** The queries that each event makes outdated. */
  outdates: Record<LiveEvent, QueryKey[]>;
  idleMinutes?: number;
  onRefused: () => void;
}

/**
 * Loads a screen again when something changes at the restaurant. Events can get lost,
 * so everything is also loaded after each connect.
 */
export function useLive({
  auth,
  outdates,
  idleMinutes: limit = idleMinutes,
  onRefused,
}: LiveOptions) {
  const queryClient = useQueryClient();
  const [connection, setConnection] = useState<Connection>({
    state: 'connecting',
  });
  const identity = JSON.stringify(auth);
  const resume = useRef(() => {});
  const refuse = useEffectEvent(onRefused);
  const reload = useEffectEvent((events: LiveEvent[]) => {
    for (const queryKey of events.flatMap((event) => outdates[event])) {
      void queryClient.invalidateQueries({ queryKey });
    }
  });
  const isIdleSince = useEffectEvent(
    (time: number) => Date.now() - time >= limit * 60_000,
  );

  useEffect(() => {
    const socket = io('/live', {
      path: '/api/socket.io',
      addTrailingSlash: false,
      transports: ['websocket'],
      auth: JSON.parse(identity) as LiveOptions['auth'],
      forceNew: true,
    });
    let lostAt: Date | undefined;
    let usedAt = Date.now();
    let isPaused = false;
    const timers: Partial<
      Record<'quiet' | 'hidden' | 'retry', ReturnType<typeof setTimeout>>
    > = {};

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
      isPaused = true;
      socket.disconnect();
      setConnection({ state: 'paused', since: lostAt });
    };
    const stayAwake = () => {
      usedAt = Date.now();
      isPaused = false;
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
      reload([...liveEvents]);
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
    for (const event of liveEvents) {
      socket.on(event, () => {
        stayAwake();
        reload([event]);
      });
    }
    const idleCheck = setInterval(() => {
      if (!isPaused && isIdleSince(usedAt)) pause();
    }, checkMs);

    lose();
    stayAwake();
    resume.current = stayAwake;
    const inputs = ['pointerdown', 'keydown'];
    for (const input of inputs) window.addEventListener(input, stayAwake);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      for (const input of inputs) window.removeEventListener(input, stayAwake);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(idleCheck);
      for (const timer of Object.values(timers)) clearTimeout(timer);
      socket.disconnect();
    };
  }, [identity]);

  return { connection, resume: () => resume.current() };
}
