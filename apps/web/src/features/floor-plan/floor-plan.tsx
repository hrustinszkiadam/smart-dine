'use client';

import type { Room } from '@smartdine/contracts';
import { Maximize, Minus, Plus, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import {
  boundsOf,
  CHAIR_REACH,
  type Direction,
  nearestInDirection,
  reachOf,
} from './geometry';
import { RoomDrawing } from './room-drawing';
import { TableDrawing } from './table-drawing';
import { isAvailable, type PlanTable } from './types';
import { useDescribeTable } from './use-describe-table';
import { usePlanView } from './use-plan-view';

const directions: Record<string, Direction> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

const ZOOM_STEP = 1.4;

interface FloorPlanProps {
  room: Room;
  tables: readonly PlanTable[];
  selectedId?: string;
  onSelect: (id: string) => void;
  label: string;
  isSelectable?: (item: PlanTable) => boolean;
  className?: string;
  /** Takes the height of its parent instead of the room's proportions. */
  fill?: boolean;
  /** The zoom buttons. Without them, only a way back shows while zoomed. */
  controls?: boolean;
  /** Puts them over the corner of the plan, with only "zoom in" until zoomed. */
  overlayControls?: boolean | 'left';
  /** Puts a plan that is lower than its box at the top instead of the middle. */
  align?: 'top';
}

export function FloorPlan({
  room,
  tables,
  selectedId,
  onSelect,
  label,
  isSelectable = isAvailable,
  className,
  fill = false,
  controls = true,
  overlayControls = false,
  align,
}: FloorPlanProps) {
  const t = useTranslations('FloorPlan');
  const describe = useDescribeTable();
  const id = useId();
  const bounds = useMemo(() => boundsOf(room.outline, 12), [room]);
  const plan = usePlanView(bounds, align);
  const { scale, goal } = plan;
  const [focusedId, setFocusedId] = useState<string>();
  /** The table under the finger, before it is known to be a tap. */
  const [pressedId, setPressedId] = useState<string>();

  const selectable = tables.filter(isSelectable);
  const tabStop = (
    selectable.find(({ table }) => table.id === focusedId) ??
    selectable.find(({ table }) => table.id === selectedId) ??
    selectable[0]
  )?.table.id;

  const select = (item: PlanTable) => {
    if (isSelectable(item)) onSelect(item.table.id);
  };

  const press = (item: PlanTable) => {
    if (isSelectable(item)) setPressedId(item.table.id);
  };
  const letGo = () => setPressedId(undefined);

  const onKeyDown = (event: React.KeyboardEvent, item: PlanTable) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = directions[event.key];
    const anchor = {
      x: item.table.x * goal.scale + goal.x,
      y: item.table.y * goal.scale + goal.y,
    };
    let next: string | undefined;

    if (direction) {
      next = nearestInDirection(
        item.table,
        selectable.map(({ table }) => table),
        direction,
      )?.id;
    } else if (event.key === 'Home') {
      next = selectable[0]?.table.id;
    } else if (event.key === 'End') {
      next = selectable.at(-1)?.table.id;
    } else if (event.key === 'Enter' || event.key === ' ') {
      select(item);
    } else if (event.key === '+' || event.key === '=') {
      plan.zoom(ZOOM_STEP, anchor);
    } else if (event.key === '-') {
      plan.zoom(1 / ZOOM_STEP, anchor);
    } else if (event.key === '0') {
      plan.fit();
    } else {
      return;
    }
    event.preventDefault();

    if (next) {
      plan.ref.current
        ?.querySelector<SVGElement>(`[data-table="${next}"]`)
        ?.focus({ preventScroll: true });
    }
  };

  const onFocus = ({ table }: PlanTable) => {
    setFocusedId(table.id);
    if (plan.isPointing()) return;
    plan.reveal(reachOf(table));
  };

  // Zooming around a selected table keeps it from leaving the screen
  const zoomByButton = (factor: number) => {
    const selected = tables.find(({ table }) => table.id === selectedId)?.table;
    plan.zoom(
      factor,
      selected && {
        x: selected.x * goal.scale + goal.x,
        y: selected.y * goal.scale + goal.y,
      },
    );
    if (selected) plan.reveal(reachOf(selected));
  };

  const zoomInButton = useRef<HTMLButtonElement>(null);
  // The focus must not vanish together with a button that is no longer needed
  const keepFocus = () => {
    const button = document.activeElement;
    requestAnimationFrame(() => {
      if (button && !button.isConnected) zoomInButton.current?.focus();
    });
  };
  const showsReset = !overlayControls || plan.zoomed;

  return (
    <div className={cn('relative flex w-full flex-col gap-2', className)}>
      <div
        ref={plan.ref}
        {...plan.handlers}
        onPointerMove={(event) => {
          plan.handlers.onPointerMove(event);
          if (pressedId && plan.isDragging()) letGo();
        }}
        onPointerUp={(event) => {
          plan.handlers.onPointerUp(event);
          letGo();
        }}
        onPointerCancel={(event) => {
          plan.handlers.onPointerCancel(event);
          letGo();
        }}
        onPointerLeave={letGo}
        style={
          fill
            ? undefined
            : { aspectRatio: `${bounds.width} / ${bounds.height}` }
        }
        className={cn(
          'relative min-h-64 w-full overflow-hidden',
          fill && 'flex-1',
          plan.zoomed
            ? 'cursor-grab touch-none active:cursor-grabbing'
            : 'touch-pan-y',
        )}
      >
        <svg
          width="100%"
          height="100%"
          className={cn('absolute inset-0 block', !plan.ready && 'invisible')}
        >
          <g ref={plan.layer} transform={plan.transform}>
            <RoomDrawing
              room={room}
              scale={scale}
              labels={{ bar: t('bar'), kitchen: t('kitchen') }}
            />
            {/* Below all tables, so that a small table's larger target never covers its neighbor */}
            <g aria-hidden fill="transparent">
              {tables.map((item) => (
                <circle
                  key={item.table.id}
                  cx={item.table.x}
                  cy={item.table.y}
                  r={Math.max(
                    22 / scale,
                    Math.min(item.table.width, item.table.height) / 2 +
                      CHAIR_REACH,
                  )}
                  onPointerDown={() => press(item)}
                  onClick={() => select(item)}
                />
              ))}
            </g>
            {/* SVG has no select or option elements, so ARIA roles carry the meaning */}
            {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role */}
            <g role="listbox" aria-label={label}>
              {tables.map((item) => {
                const { id: tableId } = item.table;
                const enabled = isSelectable(item);
                return (
                  <g
                    key={tableId}
                    data-table={tableId}
                    // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                    role="option"
                    aria-label={describe(item)}
                    aria-selected={tableId === selectedId}
                    aria-disabled={!enabled || undefined}
                    tabIndex={tableId === tabStop ? 0 : -1}
                    // The drawing has its own ring: an outline would shrink with the plan's scale
                    className={cn(
                      'group transition-opacity duration-200 outline-none',
                      item.dimmed && 'opacity-45',
                      enabled && 'cursor-pointer',
                    )}
                    onPointerDown={() => press(item)}
                    onClick={() => select(item)}
                    onKeyDown={(event) => onKeyDown(event, item)}
                    onFocus={() => onFocus(item)}
                  >
                    <TableDrawing
                      item={item}
                      selected={tableId === selectedId}
                      pressed={tableId === pressedId}
                      scale={scale}
                      hatch={`${id}${item.table.id}`}
                    />
                  </g>
                );
              })}
            </g>
          </g>
        </svg>
      </div>

      {(controls || plan.zoomed) && (
        <div
          className={cn(
            'flex justify-end gap-2',
            overlayControls && 'absolute bottom-0',
            overlayControls === 'left' ? 'left-0' : 'right-0',
          )}
        >
          {controls && showsReset && (
            <PlanButton
              icon={Minus}
              label={t('zoomOut')}
              disabled={!plan.zoomed}
              onClick={() => {
                keepFocus();
                zoomByButton(1 / ZOOM_STEP);
              }}
            />
          )}
          {controls && (
            <PlanButton
              ref={zoomInButton}
              icon={Plus}
              label={t('zoomIn')}
              disabled={plan.atMax}
              // "Zoom in" stays in the corner while the others appear beside it
              className={cn(
                overlayControls &&
                  (overlayControls === 'left' ? 'order-first' : 'order-last'),
              )}
              onClick={() => zoomByButton(ZOOM_STEP)}
            />
          )}
          {showsReset && (
            <PlanButton
              icon={Maximize}
              label={t('fit')}
              disabled={!plan.zoomed}
              onClick={() => {
                keepFocus();
                plan.fit();
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}

function PlanButton({
  icon: Icon,
  label,
  disabled,
  onClick,
  ref,
  className,
}: {
  ref?: React.Ref<HTMLButtonElement>;
  className?: string;
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      // aria-disabled keeps the focus on the button that just reached a limit
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className={cn(
        'inline-flex size-12 items-center justify-center rounded-md border-2 border-wall bg-surface text-ink transition-colors duration-200 hover:bg-sunken aria-disabled:cursor-not-allowed aria-disabled:text-muted aria-disabled:opacity-60',
        className,
      )}
    >
      <Icon aria-hidden size={20} strokeWidth={1.75} />
    </button>
  );
}
