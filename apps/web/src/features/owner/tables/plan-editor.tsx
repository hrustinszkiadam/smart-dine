import type {
  FloorPlanChange,
  FloorTable,
  Restaurant,
} from '@smartdine/contracts';
import { Maximize, Plus, Redo2, Undo2, ZoomIn } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { boundsOf, type Point, reachOf } from '@/features/floor-plan/geometry';
import { RoomDrawing } from '@/features/floor-plan/room-drawing';
import { TableDrawing } from '@/features/floor-plan/table-drawing';
import {
  DRAG_THRESHOLD,
  usePlanView,
} from '@/features/floor-plan/use-plan-view';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/browser';
import { changeFloorPlan } from '@/lib/api/generated';
import { cn } from '@/lib/cn';
import { useSpring } from '@/lib/spring';
import { useOwnerChange } from '../owner-data';
import { Problem } from '../parts';
import { useLeaveWarning } from '../use-leave-warning';
import {
  changeHistory,
  changesOf,
  findCrowded,
  grid,
  newTable,
  placeTable,
  rotate,
  startHistory,
  wrongLabels,
} from './plan-draft';
import { TablePanel } from './table-panel';

const arrows: Record<string, Point> = {
  ArrowUp: { x: 0, y: -grid },
  ArrowDown: { x: 0, y: grid },
  ArrowLeft: { x: -grid, y: 0 },
  ArrowRight: { x: grid, y: 0 },
};

interface PlanEditorProps {
  restaurant: Restaurant;
  reload: () => Promise<Restaurant>;
}

export function PlanEditor({
  restaurant: { room, tables: current },
  reload,
}: PlanEditorProps) {
  const t = useTranslations('Owner.tables');
  const common = useTranslations('Owner');
  const plan = useTranslations('FloorPlan');
  // Loading the restaurant again must not change what the owner is editing
  const [history, change] = useReducer(changeHistory, current, startHistory);
  const [selectedId, setSelectedId] = useState<string>();
  /** The table under the finger. It becomes a step in the history when it is let go. */
  const [dragged, setDragged] = useState<FloorTable>();
  /** How far a table is drawn from its place on the grid: under the finger, or on its way back. */
  const [offset, setOffset] = useState<Point & { id: string }>();
  const settling = useSpring();
  const [wasSaved, setWasSaved] = useState(false);
  const nextId = useRef(0);
  const undoButton = useRef<HTMLButtonElement>(null);

  const { saved, tables } = history;
  const shown = tables.map((table) =>
    table.id === dragged?.id ? dragged : table,
  );
  const selected = shown.find(({ id }) => id === selectedId);
  const crowded = findCrowded(room, shown);
  const wrong = wrongLabels(tables);
  const changes = changesOf(saved, tables);
  const hasChanges = Object.values(changes).some(({ length }) => length > 0);
  useLeaveWarning(hasChanges);

  const saving = useOwnerChange((body: FloorPlanChange, path) =>
    changeFloorPlan({ client: api, path, body }),
  );
  const restarting = useMutation({
    mutationFn: reload,
    networkMode: 'always',
    onSuccess: (restaurant) => {
      saving.reset();
      setSelectedId(undefined);
      change({ saved: restaurant.tables });
    },
  });
  const isOutdated =
    saving.error instanceof ApiError && saving.error.code === 'OUTDATED';
  // Until the new plan is here, an edit would be lost
  const isBusy = saving.isPending || saving.isSuccess || restarting.isPending;
  const isLocked = !hasChanges || wrong.size > 0 || saving.isSuccess;

  const labelProblem = (labels: string) =>
    labels ? t('labelTwice', { labels }) : t('labelMissing');

  const update = (table: FloorTable) => {
    const old = tables.find(({ id }) => id === table.id);
    if (old === table) return;
    change({ tables: tables.map((other) => (other === old ? table : other)) });
  };
  const remove = (id: string) => {
    change({ tables: tables.filter((table) => table.id !== id) });
    setSelectedId(undefined);
    undoButton.current?.focus();
  };
  const add = () => {
    const table = newTable(room, tables, `new-${nextId.current++}`);
    change({ tables: [...tables, table] });
    setSelectedId(table.id);
  };

  const onKeyDown = (event: React.KeyboardEvent, table: FloorTable) => {
    const step = arrows[event.key];
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (step) {
      const far = event.shiftKey ? 5 : 1;
      update(
        placeTable(room, table, {
          x: table.x + step.x * far,
          y: table.y + step.y * far,
        }),
      );
    } else if (event.key === 'r' || event.key === 'R') {
      update(rotate(table, event.shiftKey ? -15 : 15));
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      remove(table.id);
    } else {
      return;
    }
    event.preventDefault();
  };

  const onShortcut = (event: React.KeyboardEvent) => {
    const isInput = event.target instanceof HTMLInputElement;
    if (isBusy || isInput || !(event.ctrlKey || event.metaKey)) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    change(key === 'y' || event.shiftKey ? 'redo' : 'undo');
  };

  return (
    // The shortcuts repeat what the buttons do
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="mt-8 flex flex-col gap-4" onKeyDown={onShortcut}>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          aria-disabled={isBusy || undefined}
          onClick={() => {
            if (!isBusy) add();
          }}
          className="px-4"
        >
          <Plus aria-hidden size={20} strokeWidth={1.75} />
          {t('add')}
        </Button>
        <IconButton
          ref={undoButton}
          label={t('undo')}
          aria-disabled={history.past.length === 0 || isBusy || undefined}
          onClick={() => {
            if (!isBusy) change('undo');
          }}
        >
          <Undo2 aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
        <IconButton
          label={t('redo')}
          aria-disabled={history.future.length === 0 || isBusy || undefined}
          onClick={() => {
            if (!isBusy) change('redo');
          }}
        >
          <Redo2 aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
        <output className="text-on-bg-muted max-sm:order-last max-sm:basis-full sm:ml-auto">
          {isBusy
            ? null
            : hasChanges
              ? common('unsaved')
              : wasSaved && common('saved')}
        </output>
        <Button
          className="max-sm:ml-auto max-sm:px-5"
          aria-disabled={isLocked || undefined}
          isLoading={saving.isPending || restarting.isPending}
          onClick={() => {
            if (isLocked) return;
            saving.mutate(changes, {
              onSuccess: () => {
                setWasSaved(true);
                restarting.mutate();
              },
            });
          }}
        >
          {common('save')}
        </Button>
      </div>
      {isOutdated || restarting.isError ? (
        <Notice
          tone="danger"
          role="alert"
          action={
            <Button
              variant="secondary"
              isLoading={restarting.isPending}
              onClick={() => restarting.mutate()}
            >
              {t('startOver')}
            </Button>
          }
        >
          {t(isOutdated ? 'outdated' : 'notReloaded')}
        </Notice>
      ) : (
        <Problem error={saving.error} />
      )}
      {wrong.size > 0 && (
        <Notice tone="danger" role="alert">
          {labelProblem(wrong.has('') ? '' : [...wrong].join(', '))}
        </Notice>
      )}
      <div
        inert={isBusy}
        className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]"
      >
        <EditablePlan
          room={room}
          tables={shown}
          selectedId={selectedId}
          crowded={crowded}
          onSelect={setSelectedId}
          onKeyDown={onKeyDown}
          offset={offset}
          onGrab={() => settling.stop()}
          onDrag={(table, place) => {
            const next = placeTable(room, dragged ?? table, place);
            setDragged(next);
            setOffset({
              id: next.id,
              x: place.x - next.x,
              y: place.y - next.y,
            });
          }}
          onDrop={() => {
            if (offset) {
              settling.glide({
                from: [offset.x, offset.y],
                to: [0, 0],
                response: 0.25,
                onFrame: ([x, y]) => setOffset({ ...offset, x: x!, y: y! }),
                onRest: () => setOffset(undefined),
              });
            }
            if (dragged) {
              const before = tables.find(({ id }) => id === dragged.id);
              if (before?.x !== dragged.x || before.y !== dragged.y)
                update(dragged);
            }
            setDragged(undefined);
          }}
        />
        <div className="flex flex-col gap-4">
          {selected ? (
            <TablePanel
              key={selected.id}
              room={room}
              table={selected}
              labelError={
                wrong.has(selected.label.trim())
                  ? labelProblem(selected.label.trim())
                  : undefined
              }
              onChange={update}
              onRemove={() => remove(selected.id)}
            />
          ) : (
            <p className="text-on-bg-muted">{t('choose')}</p>
          )}
          <output className="empty:absolute">
            {crowded.size > 0 && (
              <Notice tone="warning">
                {t('crowded', {
                  count: crowded.size,
                  labels: shown
                    .filter(({ id }) => crowded.has(id))
                    .map(({ label }) => label)
                    .join(', '),
                })}
              </Notice>
            )}
          </output>
          <p className="type-small text-on-bg-muted">{t('keys')}</p>
        </div>
      </div>
      <output className="sr-only">
        {selected &&
          t('position', {
            table: plan('table', { label: selected.label }),
            x: selected.x,
            y: selected.y,
          })}
      </output>
    </div>
  );
}

interface EditablePlanProps {
  room: Restaurant['room'];
  tables: FloorTable[];
  selectedId?: string;
  crowded: Set<string>;
  offset?: Point & { id: string };
  onSelect: (id: string) => void;
  onKeyDown: (event: React.KeyboardEvent, table: FloorTable) => void;
  onGrab: () => void;
  onDrag: (table: FloorTable, place: Point) => void;
  onDrop: () => void;
}

function EditablePlan({
  room,
  tables,
  selectedId,
  crowded,
  offset,
  onSelect,
  onKeyDown,
  onGrab,
  onDrag,
  onDrop,
}: EditablePlanProps) {
  const t = useTranslations('FloorPlan');
  const edit = useTranslations('Owner.tables');
  const bounds = useMemo(() => boundsOf(room.outline, 12), [room]);
  const plan = usePlanView(bounds, 'top');
  const { scale, goal } = plan;
  /** Where in the table it was grabbed, so that it doesn't jump. */
  const grip = useRef<{
    pointerId: number;
    from: Point;
    isDragging: boolean;
  }>(undefined);

  const selected = tables.find(({ id }) => id === selectedId);
  const { reveal } = plan;
  // The arrow keys and the buttons can move a table out of a zoomed plan
  useEffect(() => {
    if (selected && !grip.current) reveal(reachOf(selected));
  }, [selected, reveal]);

  const pointOf = (event: React.PointerEvent) => {
    const box = plan.ref.current!.getBoundingClientRect();
    const view = plan.current();
    return {
      x: (event.clientX - box.left - view.x) / view.scale,
      y: (event.clientY - box.top - view.y) / view.scale,
    };
  };
  const drop = (event: React.PointerEvent) => {
    if (grip.current?.pointerId !== event.pointerId) return;
    grip.current = undefined;
    onDrop();
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        ref={plan.ref}
        {...plan.handlers}
        style={{ aspectRatio: `${bounds.width} / ${bounds.height}` }}
        className={cn(
          'relative max-h-[75dvh] min-h-64 w-full overflow-hidden',
          plan.zoomed ? 'touch-none' : 'touch-pan-y',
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
            {tables.map((table) => (
              <g
                key={table.id}
                data-table={table.id}
                transform={
                  offset?.id === table.id
                    ? `translate(${offset.x} ${offset.y})`
                    : undefined
                }
                // SVG has no button element
                // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
                role="button"
                tabIndex={0}
                aria-pressed={table.id === selectedId}
                aria-label={edit('describe', {
                  table: t('table', { label: table.label }),
                  seats: t('seats', { count: table.seats }),
                  isCrowded: String(crowded.has(table.id)),
                })}
                className="group cursor-move touch-none outline-none"
                onFocus={() => {
                  onSelect(table.id);
                  if (!grip.current) reveal(reachOf(table));
                }}
                onKeyDown={(event) => onKeyDown(event, table)}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  // Otherwise the plan would move along
                  event.stopPropagation();
                  if (grip.current) return;
                  plan.halt();
                  onSelect(table.id);
                  onGrab();
                  const point = pointOf(event);
                  const drawn = offset?.id === table.id ? offset : undefined;
                  grip.current = {
                    pointerId: event.pointerId,
                    from: {
                      x: point.x - table.x - (drawn?.x ?? 0),
                      y: point.y - table.y - (drawn?.y ?? 0),
                    },
                    isDragging: false,
                  };
                  event.currentTarget.setPointerCapture(event.pointerId);
                }}
                onPointerMove={(event) => {
                  if (grip.current?.pointerId !== event.pointerId) return;
                  const point = pointOf(event);
                  const place = {
                    x: point.x - grip.current.from.x,
                    y: point.y - grip.current.from.y,
                  };
                  const travelled = Math.hypot(
                    place.x - table.x,
                    place.y - table.y,
                  );
                  // A finger never stands quite still
                  if (
                    !grip.current.isDragging &&
                    travelled * scale < DRAG_THRESHOLD
                  )
                    return;
                  grip.current.isDragging = true;
                  onDrag(table, place);
                }}
                onPointerUp={drop}
                onPointerCancel={drop}
              >
                <circle
                  cx={table.x}
                  cy={table.y}
                  r={22 / scale}
                  fill="transparent"
                />
                <TableDrawing
                  item={{ table, status: 'free' }}
                  selected={table.id === selectedId}
                  scale={scale}
                  hatch={table.id}
                />
              </g>
            ))}
          </g>
        </svg>
      </div>
      <div className="flex justify-end gap-2">
        <IconButton
          label={t('zoomIn')}
          aria-disabled={plan.atMax || undefined}
          onClick={() => {
            // Zooming around the selected table keeps it on the screen
            plan.zoom(
              1.4,
              selected && {
                x: selected.x * goal.scale + goal.x,
                y: selected.y * goal.scale + goal.y,
              },
            );
          }}
        >
          <ZoomIn aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
        <IconButton
          label={t('fit')}
          aria-disabled={!plan.zoomed || undefined}
          onClick={plan.fit}
        >
          <Maximize aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
      </div>
    </div>
  );
}
