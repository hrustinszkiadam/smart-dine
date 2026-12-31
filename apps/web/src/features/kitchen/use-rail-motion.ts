import { type RefObject, useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from '@/lib/spring';

const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const MOVE_MS = 400;
const FADE_MS = 200;

interface Place {
  element: HTMLElement;
  rail: HTMLElement;
  left: number;
  top: number;
  /** From the corner of the screen's main part, while the rail is at its start. */
  x: number;
  y: number;
  width: number;
}

function placesIn(main: HTMLElement) {
  const corner = main.getBoundingClientRect();
  return new Map(
    [...main.querySelectorAll<HTMLElement>('[data-ticket]')].map((element) => {
      const { offsetLeft: left, offsetTop: top, offsetWidth: width } = element;
      const rail = element.parentElement!;
      const box = rail.getBoundingClientRect();
      const place: Place = {
        element,
        rail,
        left,
        top,
        x: box.left - corner.left + left,
        y: box.top - corner.top + top,
        width,
      };
      return [element.dataset.ticket!, place];
    }),
  );
}

/** A new ticket comes in from the end of the rail, where orders join the queue. */
function enter({ element, rail, x, y, width }: Place, main: HTMLElement) {
  const isColumn = width > main.clientWidth / 2;
  const travel = isColumn
    ? `0 ${Math.max(48, main.clientHeight - y + rail.scrollTop - element.offsetHeight)}px`
    : `${Math.max(48, main.clientWidth - x + rail.scrollLeft - width)}px 0`;
  element.animate([{ opacity: 0 }, { opacity: 1 }], FADE_MS);
  if (prefersReducedMotion()) return;
  element.animate([{ translate: travel }, { translate: '0 0' }], {
    duration: MOVE_MS,
    easing: EASING,
  });
}

/** React has already removed the ticket, so a copy of it leaves. */
function leave({ element, rail, x, y, width }: Place, exits: HTMLElement) {
  const copy = element.cloneNode(true) as HTMLElement;
  delete copy.dataset.ticket;
  Object.assign(copy.style, {
    position: 'absolute',
    left: `${x - rail.scrollLeft}px`,
    top: `${y - rail.scrollTop}px`,
    width: `${width}px`,
  });
  exits.append(copy);
  const last = prefersReducedMotion()
    ? { opacity: 0 }
    : { opacity: 0, translate: '0 -2rem' };
  copy.animate([{ opacity: 1, translate: '0 0' }, last], {
    duration: FADE_MS,
    easing: 'ease-out',
    fill: 'forwards',
  }).onfinish = () => copy.remove();
}

/**
 * Shows where tickets come from and go to. The movements add up, so a ticket that has to move again
 * while it is still on its way turns without a jump.
 */
export function useRailMotion(
  main: RefObject<HTMLElement | null>,
  exits: RefObject<HTMLElement | null>,
) {
  const before = useRef<Map<string, Place>>(undefined);

  // A rotated screen or a font that arrives late moves tickets as well, but nothing has happened to them
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => {
      before.current = placesIn(main.current!);
    });
    observer.observe(main.current!);
    for (const { element } of placesIn(main.current!).values()) {
      observer.observe(element);
    }
    return () => observer.disconnect();
  });

  useLayoutEffect(() => {
    const now = placesIn(main.current!);
    const old = before.current;
    before.current = now;
    if (!old) return;

    for (const [id, place] of now) {
      const from = old.get(id);
      if (!from) {
        enter(place, main.current!);
        continue;
      }
      const x = from.left - place.left;
      const y = from.top - place.top;
      if ((x === 0 && y === 0) || prefersReducedMotion()) continue;
      place.element.animate(
        [{ translate: `${x}px ${y}px` }, { translate: '0 0' }],
        { duration: MOVE_MS, easing: EASING, composite: 'add' },
      );
    }
    for (const [id, place] of old) {
      if (!now.has(id)) leave(place, exits.current!);
    }
  });
}
