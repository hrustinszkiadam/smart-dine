import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  coast,
  fadeIn,
  fromRubberBand,
  prefersReducedMotion,
  rubberBand,
  SpeedMeter,
  useSpring,
} from '@/lib/spring';

/** In pixels. Less than this is a tap on the handle. */
const DRAG_THRESHOLD = 6;
/** The heading stays in view below the handle. */
const HEADING = 36;

/** A sheet at the bottom of a phone that can be pulled down to its first lines by a handle. */
export function useSheet(
  isLowered: boolean,
  onChange: (next: boolean) => void,
) {
  const panel = useRef<HTMLDivElement>(null);
  const peek = useRef<HTMLDivElement>(null);
  /** How far it can go down. Zero while it isn't a sheet, as on a desktop. */
  const [range, setRange] = useState(0);
  const spring = useSpring();
  const [meter] = useState(() => new SpeedMeter());
  const place = useRef(0);
  /** Set when a drag ends. Without it the spring keeps its own speed. */
  const thrown = useRef<number>(undefined);
  const grip = useRef<{
    pointerId: number;
    from: number;
    pulled: number;
    isDragging: boolean;
  }>(undefined);
  const wasDragged = useRef(false);

  const show = useCallback((y: number) => {
    // Above its place it would leave a gap over the buttons below it
    place.current = Math.max(0, y);
    panel.current!.style.translate = `0 ${place.current}px`;
  }, []);

  useLayoutEffect(() => {
    const measure = () => {
      const visible = peek.current!.offsetHeight;
      setRange(
        visible && Math.max(0, panel.current!.offsetHeight - visible - HEADING),
      );
    };
    const observer = new ResizeObserver(measure);
    observer.observe(panel.current!);
    observer.observe(peek.current!);
    return () => observer.disconnect();
  }, []);

  const settle = useCallback(
    (to: number) => {
      const speed = thrown.current;
      thrown.current = undefined;
      if (place.current === to) {
        spring.stop();
        return;
      }
      spring.glide({
        from: [place.current],
        to: [to],
        speeds: speed === undefined ? undefined : [speed],
        response: 0.35,
        onFrame: ([y]) => show(y!),
      });
      if (prefersReducedMotion()) fadeIn(panel.current);
    },
    [show, spring],
  );

  const target = isLowered ? range : 0;
  useLayoutEffect(() => {
    // The handle is gone, so nobody can let go of it
    if (range === 0) grip.current = undefined;
    if (!grip.current) settle(target);
  }, [range, settle, target]);

  const drop = (event: React.PointerEvent) => {
    const held = grip.current;
    if (held?.pointerId !== event.pointerId) return;
    grip.current = undefined;
    wasDragged.current = held.isDragging;
    if (held.isDragging && event.type === 'pointerup') {
      thrown.current = meter.at(event.timeStamp).y;
    }
    const next = held.isDragging
      ? place.current + coast(thrown.current ?? 0) > range / 2
      : isLowered;
    if (next === isLowered) settle(target);
    else onChange(next);
  };

  return {
    panel,
    peek,
    range,
    handle: {
      onPointerDown(event: React.PointerEvent) {
        if (event.button !== 0 || range === 0 || grip.current) return;
        spring.stop();
        meter.reset();
        wasDragged.current = false;
        const past = place.current - clampTo(place.current, range);
        grip.current = {
          pointerId: event.pointerId,
          from: event.clientY,
          pulled: place.current - past + fromRubberBand(past, range),
          isDragging: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove(event: React.PointerEvent) {
        const held = grip.current;
        if (held?.pointerId !== event.pointerId) return;
        const travelled = event.clientY - held.from;
        if (!held.isDragging && Math.abs(travelled) < DRAG_THRESHOLD) return;
        held.isDragging = true;
        meter.add(0, event.clientY, event.timeStamp);
        const y = held.pulled + travelled;
        const inside = clampTo(y, range);
        show(inside + rubberBand(y - inside, range));
      },
      onPointerUp: drop,
      onPointerCancel: drop,
      onClick(event: React.MouseEvent) {
        // The click after a drag isn't a tap. Keys and screen readers send no drag before it
        if (event.detail === 0 || !wasDragged.current) onChange(!isLowered);
        wasDragged.current = false;
      },
    },
  };
}

const clampTo = (value: number, range: number) =>
  Math.min(Math.max(value, 0), range);
