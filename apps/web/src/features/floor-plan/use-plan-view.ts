import { useCallback, useEffect, useRef, useState } from 'react';
import {
  coast,
  fadeIn,
  fromRubberBand,
  prefersReducedMotion,
  rubberBand,
  SpeedMeter,
  useSpring,
} from '@/lib/spring';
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

const transformOf = ({ x, y, scale }: View) =>
  `translate(${x} ${y}) scale(${scale})`;

export function usePlanView(bounds: Box, align?: 'top') {
  const ref = useRef<HTMLDivElement>(null);
  /** The group that holds the drawing. */
  const layer = useRef<SVGGElement>(null);
  const [measured, setMeasured] = useState<Size>();
  // Without a view of their own the visitor sees the whole room, also after a resize
  const [chosen, setChosen] = useState<View>();
  /** What is on the screen while it differs from `goal`. */
  const [moving, setMoving] = useState<View>();
  const spring = useSpring();

  const screen = measured ?? UNMEASURED;
  const fitted = fitView(bounds, screen, align);
  const limits = {
    min: fitted.scale,
    max: Math.max(fitted.scale * 2, 1.6),
  };
  const goal = chosen ? clampView(chosen, bounds, screen, align) : fitted;
  const view = moving ?? goal;

  const latest = useRef({
    view,
    goal,
    screen,
    limits,
    bounds,
    isMoving: false,
  });
  useEffect(() => {
    const { current } = latest;
    Object.assign(current, { goal, screen, limits, bounds });
    if (!current.isMoving) current.view = goal;
  });

  const show = useCallback((next: View) => {
    const { current } = latest;
    const needsRender = !current.isMoving || next.scale !== current.view.scale;
    current.view = next;
    current.isMoving = true;
    // The lettering depends on the scale. A plan that only moves needs no new drawing.
    if (needsRender) setMoving(next);
    else layer.current?.setAttribute('transform', transformOf(next));
  }, []);

  const rest = useCallback(() => {
    latest.current.isMoving = false;
    latest.current.view = latest.current.goal;
    setMoving(undefined);
  }, []);

  const aim = useCallback(
    (next: View) => {
      const { current } = latest;
      const target = clampView(next, current.bounds, current.screen, align);
      current.goal = target;
      setChosen(target.scale > current.limits.min * 1.001 ? target : undefined);
      return target;
    },
    [align],
  );

  const glide = useCallback(
    (next: View, speed: Point = { x: 0, y: 0 }) => {
      const { view: from } = latest.current;
      const to = aim(next);
      if (from.x === to.x && from.y === to.y && from.scale === to.scale) {
        spring.stop();
        rest();
        return;
      }
      show(from);
      const isThrown = Math.hypot(speed.x, speed.y) > 50;
      spring.glide({
        from: [from.x, from.y, from.scale],
        to: [to.x, to.y, to.scale],
        speeds: isThrown ? [speed.x, speed.y, 0] : undefined,
        response: isThrown ? 0.8 : 0.35,
        onFrame: ([x, y, scale]) => show({ x: x!, y: y!, scale: scale! }),
        onRest: rest,
      });
      if (prefersReducedMotion()) fadeIn(layer.current);
    },
    [aim, rest, show, spring],
  );

  /** Stops a moving plan where it is, for something on it that is about to be dragged. */
  const halt = useCallback(() => {
    if (!latest.current.isMoving) return;
    spring.stop();
    aim(latest.current.view);
    rest();
  }, [aim, rest, spring]);

  const zoom = useCallback(
    (factor: number, anchor?: Point) => {
      const { goal: from, screen: size, limits: range } = latest.current;
      const center = { x: size.width / 2, y: size.height / 2 };
      glide(zoomView(from, factor, anchor ?? center, range));
    },
    [glide],
  );

  const reveal = useCallback(
    (box: Box) => {
      const { goal: from, screen: size } = latest.current;
      glide(revealBox(from, box, size));
    },
    [glide],
  );

  const fit = useCallback(() => {
    const { bounds: room, screen: size } = latest.current;
    glide(fitView(room, size, align));
  }, [align, glide]);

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
      const anchor = {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
      };
      spring.stop();
      const { view: from, limits: range } = latest.current;
      aim(zoomView(from, Math.exp(-delta * 0.01), anchor, range));
      rest();
    };
    element.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      observer.disconnect();
      element.removeEventListener('wheel', onWheel);
    };
  }, [aim, rest, spring]);

  const pointers = useRef(new Map<number, Point>());
  const origin = useRef<Point>({ x: 0, y: 0 });
  const dragged = useRef(false);
  /** Where the fingers pull the plan, which can be past its edges. */
  const pulled = useRef<View>(goal);
  const [meter] = useState(() => new SpeedMeter());

  const local = (event: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const hold = (now: View) => {
    const { screen: size, bounds: room } = latest.current;
    const inside = clampView(now, room, size, align);
    pulled.current = {
      scale: now.scale,
      x: inside.x + fromRubberBand(now.x - inside.x, size.width),
      y: inside.y + fromRubberBand(now.y - inside.y, size.height),
    };
  };

  const pull = (next: View) => {
    pulled.current = next;
    const { screen: size, bounds: room, limits: range } = latest.current;
    const inside = clampView(next, room, size, align);
    if (next.scale <= range.min * 1.001) {
      show(inside);
      return;
    }
    show({
      scale: next.scale,
      x: inside.x + rubberBand(next.x - inside.x, size.width),
      y: inside.y + rubberBand(next.y - inside.y, size.height),
    });
  };

  const release = (event: React.PointerEvent) => {
    if (!pointers.current.delete(event.pointerId)) return;
    const speed = meter.at(event.timeStamp);
    meter.reset();
    if (pointers.current.size > 0 || !latest.current.isMoving) return;
    const from = pulled.current;
    const canCoast =
      event.type === 'pointerup' &&
      dragged.current &&
      from.scale > latest.current.limits.min * 1.001;
    if (!canCoast) {
      glide(from);
      return;
    }
    glide(
      { ...from, x: from.x + coast(speed.x), y: from.y + coast(speed.y) },
      speed,
    );
  };

  const handlers = {
    onPointerDown(event: React.PointerEvent) {
      if (event.button !== 0) return;
      const point = local(event);
      if (pointers.current.size === 0) {
        origin.current = point;
        dragged.current = false;
        // Catches a plan that is still moving
        spring.stop();
        hold(latest.current.view);
      }
      meter.reset();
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

      const from = pulled.current;
      if (!other) {
        meter.add(point.x, point.y, event.timeStamp);
        pull({
          ...from,
          x: from.x + point.x - previous.x,
          y: from.y + point.y - previous.y,
        });
        return;
      }
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(point.x - other.x, point.y - other.y);
      const middle = {
        x: (point.x + other.x) / 2,
        y: (point.y + other.y) / 2,
      };
      const zoomed = zoomView(
        from,
        after / (before || after),
        middle,
        latest.current.limits,
      );
      pull({
        ...zoomed,
        x: zoomed.x + (point.x - previous.x) / 2,
        y: zoomed.y + (point.y - previous.y) / 2,
      });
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
    layer,
    handlers,
    scale: view.scale,
    transform: transformOf(view),
    /** Where the plan is or is moving to. */
    goal,
    /** Where it is on the screen right now. */
    current: () => latest.current.view,
    ready: measured !== undefined,
    zoomed: goal.scale > fitted.scale * 1.001,
    atMax: goal.scale >= limits.max * 0.999,
    halt,
    zoom,
    fit,
    reveal,
    isPointing: () => pointers.current.size > 0,
    isDragging: () => dragged.current,
  };
}
