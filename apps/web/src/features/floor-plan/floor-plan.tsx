'use client';

import type { FloorTable, Room } from '@smartdine/contracts';
import { Maximize, Minus, Plus, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useMemo, useState } from 'react';
import { cn } from '@/lib/cn';
import {
  boundsOf,
  CHAIR_REACH,
  type Direction,
  nearestInDirection,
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

function reachOf({ x, y, width, height }: FloorTable) {
  const reach = Math.max(width, height) / 2 + CHAIR_REACH + 20;
  return { x: x - reach, y: y - reach, width: reach * 2, height: reach * 2 };
}

interface FloorPlanProps {
  room: Room;
  tables: readonly PlanTable[];
  selectedId?: string;
  onSelect: (id: string) => void;
  label: string;
  isSelectable?: (item: PlanTable) => boolean;
  className?: string;
}

export function FloorPlan({
  room,
  tables,
  selectedId,
  onSelect,
  label,
  isSelectable = isAvailable,
  className,
}: FloorPlanProps) {
  const t = useTranslations('FloorPlan');
  const describe = useDescribeTable();
  const id = useId();
  const bounds = useMemo(() => boundsOf(room.outline, 12), [room]);
  const plan = usePlanView(bounds);
  const { scale, x, y } = plan.view;
  const [focusedId, setFocusedId] = useState<string>();

  const selectable = tables.filter(isSelectable);
  const tabStop = (
    selectable.find(({ table }) => table.id === focusedId) ??
    selectable.find(({ table }) => table.id === selectedId) ??
    selectable[0]
  )?.table.id;

  const select = (item: PlanTable) => {
    if (isSelectable(item)) onSelect(item.table.id);
  };

  const onKeyDown = (event: React.KeyboardEvent, item: PlanTable) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const direction = directions[event.key];
    const anchor = {
      x: item.table.x * scale + x,
      y: item.table.y * scale + y,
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
      selected && { x: selected.x * scale + x, y: selected.y * scale + y },
    );
    if (selected) plan.reveal(reachOf(selected));
  };

  return (
    <div className={cn('flex w-full flex-col gap-2', className)}>
      <div
        ref={plan.ref}
        {...plan.handlers}
        style={{ aspectRatio: `${bounds.width} / ${bounds.height}` }}
        className={cn(
          'relative min-h-64 w-full overflow-hidden',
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
          <g transform={`translate(${x} ${y}) scale(${scale})`}>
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
                      'group outline-none',
                      enabled && 'cursor-pointer',
                    )}
                    onClick={() => select(item)}
                    onKeyDown={(event) => onKeyDown(event, item)}
                    onFocus={() => onFocus(item)}
                  >
                    <TableDrawing
                      item={item}
                      selected={tableId === selectedId}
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

      <div className="flex justify-end gap-2">
        <PlanButton
          icon={Minus}
          label={t('zoomOut')}
          disabled={!plan.zoomed}
          onClick={() => zoomByButton(1 / ZOOM_STEP)}
        />
        <PlanButton
          icon={Plus}
          label={t('zoomIn')}
          disabled={plan.atMax}
          onClick={() => zoomByButton(ZOOM_STEP)}
        />
        <PlanButton
          icon={Maximize}
          label={t('fit')}
          disabled={!plan.zoomed}
          onClick={plan.fit}
        />
      </div>
    </div>
  );
}

function PlanButton({
  icon: Icon,
  label,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      // aria-disabled keeps the focus on the button that just reached a limit
      aria-disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className="inline-flex size-12 items-center justify-center rounded-md border-2 border-wall bg-surface text-ink transition-colors duration-200 hover:bg-sunken aria-disabled:cursor-not-allowed aria-disabled:text-muted aria-disabled:opacity-60"
    >
      <Icon aria-hidden size={20} strokeWidth={1.75} />
    </button>
  );
}
