import { useEffect, useState } from 'react';

// Closed-form springs without a bounce: they can start from any place at any speed, so taking over
// a moving thing never shows a jump. Speeds are in units per second.

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Where a spring is `seconds` after it left `distance` from its target. */
export function springAt(
  distance: number,
  speed: number,
  seconds: number,
  response: number,
) {
  const rate = (2 * Math.PI) / response;
  const pull = speed + rate * distance;
  const decay = Math.exp(-rate * seconds);
  return {
    distance: (distance + pull * seconds) * decay,
    speed: (speed - rate * pull * seconds) * decay,
  };
}

/** How far a thing would still travel after being let go at this speed. */
export const coast = (speed: number) => speed * 0.25;

/** Follows less and less the further something is pulled past its edge. */
export const rubberBand = (past: number, size: number) =>
  (past * size * 0.55) / (size + 0.55 * Math.abs(past));

/** How far the finger pulled to get there, for taking over something that is past its edge. */
export const fromRubberBand = (shown: number, size: number) =>
  (shown * size) / (0.55 * (size - Math.abs(shown)));

/** What reduced motion shows instead of a movement. */
export function fadeIn(element: Element | null) {
  element?.animate([{ opacity: 0.4 }, { opacity: 1 }], 200);
}

interface Glide {
  from: readonly number[];
  to: readonly number[];
  speeds?: readonly number[];
  /** Roughly how many seconds it takes. */
  response: number;
  onFrame: (values: number[]) => void;
  onRest?: () => void;
}

/** One moving thing. A new glide or `stop` takes over from wherever it is. */
export class Spring {
  private frame = 0;
  private speeds: number[] = [];

  glide({ from, to, speeds, response, onFrame, onRest }: Glide) {
    const first = speeds ?? this.speeds;
    this.stop();
    if (prefersReducedMotion()) {
      onFrame([...to]);
      onRest?.();
      return;
    }
    this.speeds = [...first];
    const start = performance.now();
    const step = (now: number) => {
      const seconds = Math.max(0, now - start) / 1000;
      if (seconds > response * 1.6) {
        this.speeds = [];
        onFrame([...to]);
        onRest?.();
        return;
      }
      const states = to.map((target, index) =>
        springAt(from[index]! - target, first[index] ?? 0, seconds, response),
      );
      this.speeds = states.map(({ speed }) => speed);
      this.frame = requestAnimationFrame(step);
      onFrame(states.map(({ distance }, index) => to[index]! + distance));
    };
    this.frame = requestAnimationFrame(step);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.speeds = [];
  }
}

export function useSpring() {
  const [spring] = useState(() => new Spring());
  useEffect(() => () => spring.stop(), [spring]);
  return spring;
}

const WINDOW_MS = 100;

/** Measures how fast a finger moves, from its last tenth of a second. */
export class SpeedMeter {
  private samples: { x: number; y: number; time: number }[] = [];

  add(x: number, y: number, time: number) {
    this.samples = this.samples.filter(
      (sample) => time - sample.time < WINDOW_MS,
    );
    this.samples.push({ x, y, time });
  }

  /** Zero when the finger stood still before it was lifted. */
  at(time: number) {
    const recent = this.samples.filter(
      (sample) => time - sample.time < WINDOW_MS,
    );
    const first = recent[0];
    const last = recent.at(-1);
    if (!first || !last || last.time === first.time) return { x: 0, y: 0 };
    const seconds = (last.time - first.time) / 1000;
    return {
      x: (last.x - first.x) / seconds,
      y: (last.y - first.y) / seconds,
    };
  }

  reset() {
    this.samples = [];
  }
}
