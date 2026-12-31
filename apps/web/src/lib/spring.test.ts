import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  fromRubberBand,
  rubberBand,
  SpeedMeter,
  Spring,
  springAt,
} from './spring';

let isReduced = false;

beforeEach(() => {
  isReduced = false;
  vi.useFakeTimers();
  vi.stubGlobal('window', { matchMedia: () => ({ matches: isReduced }) });
  vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) =>
    setTimeout(() => step(performance.now()), 16),
  );
  vi.stubGlobal('cancelAnimationFrame', clearTimeout);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('starts where it is at the speed it has, and settles without a bounce', () => {
  expect(springAt(100, -50, 0, 0.4)).toEqual({ distance: 100, speed: -50 });
  const path = [0.1, 0.2, 0.3, 0.6].map(
    (seconds) => springAt(100, 0, seconds, 0.4).distance,
  );
  expect(path).toEqual(path.toSorted((a, b) => b - a));
  expect(path.at(-1)).toBeGreaterThan(0);
  expect(path.at(-1)).toBeLessThan(0.2);
});

it('keeps its place and speed when a new glide takes over', () => {
  const spring = new Spring();
  const seen: number[] = [];
  const onFrame = ([value]: number[]) => seen.push(value!);
  spring.glide({ from: [0], to: [100], response: 0.4, onFrame });
  vi.advanceTimersByTime(100);
  const place = seen.at(-1)!;
  const step = place - seen.at(-2)!;

  spring.glide({ from: [place], to: [0], response: 0.4, onFrame });
  vi.advanceTimersByTime(17);
  // It still moves the old way before it turns around
  expect(seen.at(-1)! - place).toBeGreaterThan(step / 2);
  vi.advanceTimersByTime(1000);
  expect(seen.at(-1)).toBe(0);
});

it('keeps its speed when the target changes twice before the next frame', () => {
  const spring = new Spring();
  const seen: number[] = [];
  const onFrame = ([value]: number[]) => seen.push(value!);
  spring.glide({ from: [0], to: [100], response: 0.4, onFrame });
  vi.advanceTimersByTime(100);
  const place = seen.at(-1)!;
  const step = place - seen.at(-2)!;

  for (const to of [300, 0]) {
    spring.glide({ from: [place], to: [to], response: 0.4, onFrame });
  }
  vi.advanceTimersByTime(17);
  expect(seen.at(-1)! - place).toBeGreaterThan(step / 2);
});

it('jumps to the end with reduced motion', () => {
  isReduced = true;
  const onFrame = vi.fn();
  const onRest = vi.fn();
  new Spring().glide({ from: [0], to: [9], response: 1, onFrame, onRest });
  expect(onFrame.mock.calls).toEqual([[[9]]]);
  expect(onRest).toHaveBeenCalledOnce();
});

it('gives way less the further it is pulled', () => {
  expect(rubberBand(10, 400)).toBeGreaterThan(5);
  expect(rubberBand(10_000, 400)).toBeLessThan(400);
  expect(rubberBand(-50, 400)).toBe(-rubberBand(50, 400));
  expect(fromRubberBand(rubberBand(-50, 400), 400)).toBeCloseTo(-50);
});

it('measures the speed at the end, and none after a pause', () => {
  const meter = new SpeedMeter();
  for (let time = 0; time <= 100; time += 20) meter.add(time * 2, 0, time);
  expect(meter.at(100).x).toBeCloseTo(2000);
  expect(meter.at(300)).toEqual({ x: 0, y: 0 });
});
