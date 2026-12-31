import type { FloorTable } from '@smartdine/contracts';
import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';
import { CHAIR, CHAIR_REACH, chairPositions, uprightSize } from './geometry';
import { labelPixels } from './lettering';
import { selectedStyle, statusStyles } from './status';
import type { PlanTable } from './types';

/** The table's top, grown outwards by `by` centimeters. */
function Top({
  table: { shape, width, height },
  by = 0,
  ...props
}: { table: FloorTable; by?: number } & React.SVGProps<SVGElement>) {
  const shared = props as React.SVGProps<SVGRectElement> &
    React.SVGProps<SVGCircleElement>;
  return shape === 'round' ? (
    <circle r={width / 2 + by} vectorEffect="non-scaling-stroke" {...shared} />
  ) : (
    <rect
      x={-width / 2 - by}
      y={-height / 2 - by}
      width={width + by * 2}
      height={height + by * 2}
      rx={8 + by}
      vectorEffect="non-scaling-stroke"
      {...shared}
    />
  );
}

const CLEARANCE = 5;
const MIN_BADGE_TABLE = 38;

/** Estimated width in the narrow label face, as there is no DOM to measure on the server. */
function textWidth(value: string, size: number) {
  return [...value].reduce(
    (sum, char) =>
      sum + size * (/[ :′]/.test(char) ? 0.25 : char === 'm' ? 0.7 : 0.48),
    0,
  );
}

interface TableDrawingProps {
  item: PlanTable;
  selected: boolean;
  pressed?: boolean;
  scale: number;
  hatch: string;
}

export function TableDrawing({
  item: { table, status, detail, shortDetail, lateText, lateShort },
  selected,
  pressed = false,
  scale,
  hatch,
}: TableDrawingProps) {
  const style = statusStyles[status];
  const { shape, text } = selected ? selectedStyle : style;
  const Icon = selected ? Check : style.icon;
  const unavailable = status === 'unavailable' && !selected;
  const px = (pixels: number) => pixels / scale;

  const space = uprightSize(table);
  const width = space.width * scale;
  const height = space.height * scale;
  const size = labelPixels(scale);
  const gap = size.detail * 0.3;
  const iconWidth = size.detail + gap;
  const roomForLine = height >= size.label + size.detail + 6;
  // A round table is narrower at the foot of the second line than across its middle
  const foot = size.label * 0.55 + size.detail * 0.36;
  const lineRoom =
    table.shape === 'round'
      ? 2 * Math.sqrt(Math.max(0, (width / 2) ** 2 - foot ** 2))
      : width;
  const fits = (lineWidth: number, clearance = CLEARANCE) =>
    roomForLine && lineWidth <= lineRoom - clearance * 2;

  // The number comes before the icon, which can move to the table's corner
  const value = [detail, shortDetail].find(
    // Better a number close to the edge than none, but a bare count needs its icon
    (option) =>
      option &&
      fits(
        textWidth(option, size.detail) + (/^\d+$/.test(option) ? iconWidth : 0),
        2,
      ),
  );
  const showIcon =
    Boolean(Icon) &&
    fits(
      value ? iconWidth + textWidth(value, size.detail) : size.detail,
      value && /^\d+$/.test(value) ? 2 : CLEARANCE,
    );
  const secondLine = Boolean(value) || showIcon;

  // Offsets from the table's center, in screen pixels
  let labelY = secondLine ? -size.detail * 0.6 : 0;
  let lineY = size.label * 0.55;

  const tagHeight = size.detail + 4;
  const tagWidth = (words: string) => textWidth(words, size.detail) + 8;
  // A tag on the top edge, so the lettering may have to move down
  const shift = Math.max(
    0,
    tagHeight / 2 + 3 - height / 2 - (labelY - size.label * 0.4),
  );
  const bottom = secondLine ? lineY + size.detail / 2 : size.label * 0.4;
  const tagInside =
    Boolean(lateText) &&
    width >= tagWidth(lateText!) &&
    bottom + shift <= height / 2;
  if (tagInside) {
    labelY += shift;
    lineY += shift;
  }
  const tag = lateText && {
    text: tagInside ? lateText : (lateShort ?? lateText),
    y: tagInside ? 0 : -(tagHeight / 2 + 2),
  };

  const textShift = showIcon ? iconWidth / 2 : 0;
  const lineWidth = value
    ? textShift * 2 + textWidth(value, size.detail)
    : size.detail;
  const small = Math.min(width, height) < 48;
  const hatchGap = px(small ? 5 : 8);

  const corner = {
    x: table.shape === 'round' ? space.width * 0.36 : space.width / 2,
    y: table.shape === 'round' ? space.height * 0.36 : space.height / 2,
  };
  // On a tiny table a badge would cover the number, and the color already tells
  const showBadge =
    !showIcon && (selected || Math.min(width, height) >= MIN_BADGE_TABLE);

  return (
    <>
      <g
        transform={`translate(${table.x} ${table.y}) rotate(${table.rotation})`}
      >
        <g className="fill-surface stroke-wall" strokeWidth={1.25}>
          {chairPositions(table).map((chair, index) => (
            <g
              key={index}
              data-chair
              transform={`translate(${chair.x} ${chair.y}) rotate(${chair.angle})`}
            >
              <rect
                x={-CHAIR.width / 2}
                y={-CHAIR.depth / 2}
                width={CHAIR.width}
                height={CHAIR.depth}
                rx={13}
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={`M${-CHAIR.width / 2 + 7},${-CHAIR.depth / 2 + 8}Q0,${-CHAIR.depth / 2 + 2} ${CHAIR.width / 2 - 7},${-CHAIR.depth / 2 + 8}`}
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
              {unavailable && (
                // Across the part of the chair that shows from under the table
                <path
                  d={`M${-CHAIR.width / 2 + 7},${CHAIR.depth / 2 - CHAIR.tuck - 2}L${CHAIR.width / 2 - 7},${-CHAIR.depth / 2 + 3}`}
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </g>
          ))}
        </g>
        <Top table={table} strokeWidth={2} className={shape} />
        {unavailable && (
          <>
            {/* Turned against the table, so that all hatching runs the same way */}
            <pattern
              id={hatch}
              width={hatchGap}
              height={hatchGap}
              patternUnits="userSpaceOnUse"
              patternTransform={`rotate(${45 - table.rotation})`}
            >
              <line
                y2={hatchGap}
                strokeWidth={px(small ? 1.25 : 2.5)}
                className="stroke-wall"
              />
            </pattern>
            <Top table={table} fill={`url(#${hatch})`} stroke="none" />
          </>
        )}
        {(selected || pressed) && (
          <Top
            table={table}
            by={CHAIR_REACH + px(4)}
            fill="none"
            strokeWidth={3}
            className="stroke-accent"
          />
        )}
        <Top
          table={table}
          by={CHAIR_REACH + px(9)}
          fill="none"
          strokeWidth={3}
          className="hidden stroke-ink group-focus-visible:block"
        />
      </g>

      <g className={cn('type-label tabular-nums select-none', text)}>
        <text
          x={table.x}
          y={table.y + px(labelY)}
          fontSize={px(size.label)}
          textAnchor="middle"
          dominantBaseline="central"
          // An outline in the fill color keeps the hatching off the digits
          className={cn(unavailable && 'stroke-sunken')}
          strokeWidth={unavailable ? px(4) : undefined}
          strokeLinejoin="round"
          paintOrder="stroke"
        >
          {table.label}
        </text>
        {showIcon && Icon && (
          <Icon
            x={table.x - px(lineWidth / 2)}
            y={table.y + px(lineY - size.detail / 2)}
            width={px(size.detail)}
            height={px(size.detail)}
            strokeWidth={2.25}
            fill="none"
            stroke="currentColor"
          />
        )}
        {value && (
          <text
            x={table.x + px(textShift)}
            y={table.y + px(lineY)}
            fontSize={px(size.detail)}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {value}
          </text>
        )}
      </g>

      {showBadge && Icon && (
        <g
          transform={`translate(${table.x + corner.x + px(3)} ${table.y - corner.y - px(3)})`}
        >
          <circle
            r={px(8)}
            strokeWidth={1.5}
            vectorEffect="non-scaling-stroke"
            className={cn(shape, 'stroke-surface')}
          />
          <Icon
            x={px(-5.5)}
            y={px(-5.5)}
            width={px(11)}
            height={px(11)}
            strokeWidth={2.75}
            className={cn(text, 'fill-none')}
          />
        </g>
      )}
      {tag && (
        <g
          transform={`translate(${table.x} ${table.y - space.height / 2 + px(tag.y)})`}
          className="type-label tabular-nums select-none"
        >
          <rect
            x={px(-tagWidth(tag.text) / 2)}
            y={px(-tagHeight / 2)}
            width={px(tagWidth(tag.text))}
            height={px(tagHeight)}
            rx={px(4)}
            className="fill-danger"
          />
          <text
            fontSize={px(size.detail)}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-on-danger"
          >
            {tag.text}
          </text>
        </g>
      )}
    </>
  );
}
