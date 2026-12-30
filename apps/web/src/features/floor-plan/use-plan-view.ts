import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type Box,
  clampView,
  fitView,
  type Point,
  revealBox,
  type Size,
  type View,
  zoomView,
} from './geometry';

/** In pixels. Less than this is a tap. */
export const DRAG_THRESHOLD = 6;
const UNMEASURED: Size = { width: 800, height: 560 };

export function usePlanView(bounds: Box, align?: 'top') {
  const ref = useRef<HTMLDivElement>(null);
  const [measured, setMeasured] = useState<Size>();
  // Without a view of their own the visitor sees the whole room, also after a resize
  const [chosen, setChosen] = useState<View>();

  const screen = measured ?? UNMEASURED;
  const fitted = fitView(bounds, screen, align);
  const limits = {
    min: fitted.scale,
    max: Math.max(fitted.scale * 2, 1.6),
  };
  const view = chosen ? clampView(chosen, bounds, screen, align) : fitted;
  const zoomed = view.scale > fitted.scale * 1.001;

  const latest = useRef({ view, screen, limits, bounds });
  useEffect(() => {
    latest.current = { view, screen, limits, bounds };
  });

  const move = useCallback(
    (next: (view: View) => View) => {
      const current = latest.current;
      const target = clampView(
        next(current.view),
        current.bounds,
        current.screen,
        align,
      );
      current.view = target;
      setChosen(target.scale > current.limits.min * 1.001 ? target : undefined);
    },
    [align],
  );

  const zoom = useCallback(
    (factor: number, anchor?: Point) => {
      const { screen: size, limits: range } = latest.current;
      move((from) =>
        zoomView(
          from,
          factor,
          anchor ?? { x: size.width / 2, y: size.height / 2 },
          range,
        ),
      );
    },
    [move],
  );

  const reveal = useCallback(
    (box: Box) => move((from) => revealBox(from, box, latest.current.screen)),
    [move],
  );

  const fit = useCallback(() => setChosen(undefined), []);

  useEffect(() => {
    const element = ref.current!;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width && height) setMeasured({ width, height });
    });
    observer.observe(element);

    // React's wheel listener is passive, so it could not keep the page from zooming
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const box = element.getBoundingClientRect();
      const delta = Math.max(-25, Math.min(25, event.deltaY));
      zoom(Math.exp(-delta * 0.01), {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      });
    };
    element.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', onWheel);
    };
  }, [zoom]);

  const pointers = useRef(new Map<number, Point>());
  const origin = useRef<Point>({ x: 0, y: 0 });
  const dragged = useRef(false);

  const local = (event: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const release = (event: React.PointerEvent) => {
    pointers.current.delete(event.pointerId);
  };

  const handlers = {
    onPointerDown(event: React.PointerEvent) {
      if (event.button !== 0) return;
      const point = local(event);
      if (pointers.current.size === 0) {
        origin.current = point;
        dragged.current = false;
      }
      pointers.current.set(event.pointerId, point);
    },
    onPointerMove(event: React.PointerEvent) {
      const previous = pointers.current.get(event.pointerId);
      if (!previous) return;
      const point = local(event);
      const other = [...pointers.current].find(
        ([id]) => id !== event.pointerId,
      )?.[1];

      if (!dragged.current) {
        const travelled = Math.hypot(
          point.x - origin.current.x,
          point.y - origin.current.y,
        );
        if (!other && travelled < DRAG_THRESHOLD) return;
        dragged.current = true;
        ref.current!.setPointerCapture?.(event.pointerId);
      }
      pointers.current.set(event.pointerId, point);

      if (!other) {
        move((from) => ({
          ...from,
          x: from.x + point.x - previous.x,
          y: from.y + point.y - previous.y,
        }));
        return;
      }
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(point.x - other.x, point.y - other.y);
      zoom(after / (before || after), {
        x: (point.x + other.x) / 2,
        y: (point.y + other.y) / 2,
      });
      move((from) => ({
        ...from,
        x: from.x + (point.x - previous.x) / 2,
        y: from.y + (point.y - previous.y) / 2,
      }));
    },
    onPointerUp: release,
    onPointerCancel: release,
    onClickCapture(event: React.MouseEvent) {
      // A keyboard or screen reader click has no drag before it
      if (dragged.current && event.detail > 0) event.stopPropagation();
    },
  };

  return {
    ref,
    handlers,
    view,
    screen,
    ready: measured !== undefined,
    zoomed,
    atMax: view.scale >= limits.max * 0.999,
    zoom,
    fit,
    reveal,
    isPointing: () => pointers.current.size > 0,
  };
}
