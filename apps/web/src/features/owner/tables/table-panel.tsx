import { type FloorTable, type Room, tableShapes } from '@smartdine/contracts';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Stepper } from '@/components/ui/stepper';
import { grid, placeTable, reshape, resize, rotate } from './plan-draft';

const moves = [
  { name: 'left', icon: ArrowLeft, x: -grid, y: 0 },
  { name: 'up', icon: ArrowUp, x: 0, y: -grid },
  { name: 'down', icon: ArrowDown, x: 0, y: grid },
  { name: 'right', icon: ArrowRight, x: grid, y: 0 },
] as const;

/** Everything dragging can do, for those who don't drag. */
export function TablePanel({
  room,
  table,
  labelError,
  onChange,
  onRemove,
}: {
  room: Room;
  table: FloorTable;
  labelError?: string;
  onChange: (table: FloorTable) => void;
  onRemove: () => void;
}) {
  const t = useTranslations('Owner.tables');
  const plan = useTranslations('FloorPlan');
  const sizes =
    table.shape === 'rectangle'
      ? (['width', 'height'] as const)
      : (['width'] as const);

  return (
    <section
      aria-label={plan('table', { label: table.label })}
      className="flex flex-col gap-4"
    >
      <Field label={t('label')} hint={t('labelHint')} error={labelError}>
        <Input
          name="label"
          maxLength={8}
          autoComplete="off"
          value={table.label}
          onChange={(event) =>
            onChange({ ...table, label: event.target.value })
          }
          className="max-w-32"
        />
      </Field>
      <Row label={t('seats')}>
        <Stepper
          label={t('seats')}
          value={table.seats}
          min={1}
          max={20}
          valueText={plan('seats', { count: table.seats })}
          decreaseLabel={t('fewerSeats')}
          increaseLabel={t('moreSeats')}
          onValueChange={(seats) => onChange({ ...table, seats })}
        />
      </Row>
      <SegmentedControl
        label={t('shape')}
        value={table.shape}
        onValueChange={(shape) => onChange(reshape(table, shape))}
        options={tableShapes.map((value) => ({
          value,
          label: t(`shapes.${value}`),
        }))}
      />
      {sizes.map((side) => {
        const name = t(sizes.length === 1 ? 'size' : side);
        return (
          <Row key={side} label={name}>
            <Stepper
              label={name}
              value={table[side]}
              min={40}
              max={600}
              step={grid}
              valueText={t('centimeters', { count: table[side] })}
              decreaseLabel={t('smaller', { side: name })}
              increaseLabel={t('larger', { side: name })}
              onValueChange={(length) =>
                onChange(resize(table, { [side]: length }))
              }
            />
          </Row>
        );
      })}
      <Row label={t('rotation')}>
        <IconButton
          label={t('rotateLeft')}
          onClick={() => onChange(rotate(table, -15))}
        >
          <RotateCcw aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
        <IconButton
          label={t('rotateRight')}
          onClick={() => onChange(rotate(table, 15))}
        >
          <RotateCw aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
      </Row>
      <Row label={t('move')}>
        {moves.map(({ name, icon: Icon, x, y }) => (
          <IconButton
            key={name}
            label={t(`moves.${name}`)}
            onClick={() =>
              onChange(
                placeTable(room, table, { x: table.x + x, y: table.y + y }),
              )
            }
          >
            <Icon aria-hidden size={20} strokeWidth={1.75} />
          </IconButton>
        ))}
      </Row>
      <Button
        variant="quiet"
        className="self-start px-2 text-danger"
        onClick={onRemove}
      >
        <Trash2 aria-hidden size={20} strokeWidth={1.75} />
        {t('remove')}
      </Button>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span aria-hidden className="font-semibold">
        {label}
      </span>
      <div className="flex">{children}</div>
    </div>
  );
}
