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

interface TableDrawingProps {
  item: PlanTable;
  selected: boolean;
  scale: number;
  hatch: string;
}

export function TableDrawing({
  item: { table, status, detail, lateText },
  selected,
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
  // Digits of the narrow label face are about half as wide as they are tall
  const textWidth = (value: string) => value.length * size.detail * 0.5;
  const gap = size.detail * 0.3;
  const detailWidth = detail ? textWidth(detail) : 0;
  const lineWidth = detailWidth + (Icon ? size.detail + gap : 0);
  const roomForLine = height >= size.label + size.detail + 6;
  const showDetail = Boolean(detail) && roomForLine && width >= lineWidth + gap;
  const showIcon =
    Boolean(Icon) && roomForLine && width >= size.detail + gap * 2;
  const secondLine = showDetail || showIcon;

  // Offsets from the table's center, in screen pixels
  let labelY = secondLine ? -size.detail * 0.6 : 0;
  let lineY = size.label * 0.55;

  const tag = {
    width: textWidth(lateText ?? '') + 8,
    height: size.detail + 4,
  };
  // The tag sits on the top edge, so the lettering may have to move down
  const shift = Math.max(
    0,
    tag.height / 2 + 3 - height / 2 - (labelY - size.label * 0.4),
  );
  const bottom = secondLine ? lineY + size.detail / 2 : size.label * 0.4;
  const showTag =
    Boolean(lateText) && width >= tag.width && bottom + shift <= height / 2;
  if (showTag) {
    labelY += shift;
    lineY += shift;
  }

  const lineStart = table.x - px((showDetail ? lineWidth : size.detail) / 2);
  const small = Math.min(width, height) < 48;
  const hatchGap = px(small ? 5 : 8);

  const corner = {
    x: table.shape === 'round' ? space.width * 0.36 : space.width / 2,
    y: table.shape === 'round' ? space.height * 0.36 : space.height / 2,
  };
  // A long table has no chairs at its ends, so the mark fits there
  const mark =
    table.shape === 'rectangle' && space.width > space.height
      ? { x: table.x - corner.x, y: table.y }
      : { x: table.x - corner.x - px(3), y: table.y - corner.y - px(3) };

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
        {selected && (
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
            x={lineStart}
            y={table.y + px(lineY - size.detail / 2)}
            width={px(size.detail)}
            height={px(size.detail)}
            strokeWidth={2.25}
            fill="none"
            stroke="currentColor"
          />
        )}
        {showDetail && (
          <text
            x={lineStart + px(showIcon ? size.detail + gap : 0)}
            y={table.y + px(lineY)}
            fontSize={px(size.detail)}
            dominantBaseline="central"
          >
            {detail}
          </text>
        )}
      </g>

      {!showIcon && Icon && (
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
      {showTag ? (
        <g
          transform={`translate(${table.x} ${table.y - space.height / 2})`}
          className="type-label tabular-nums select-none"
        >
          <rect
            x={px(-tag.width / 2)}
            y={px(-tag.height / 2)}
            width={px(tag.width)}
            height={px(tag.height)}
            rx={px(4)}
            className="fill-danger"
          />
          <text
            fontSize={px(size.detail)}
            textAnchor="middle"
            dominantBaseline="central"
            className="fill-on-danger"
          >
            {lateText}
          </text>
        </g>
      ) : (
        lateText && (
          <g transform={`translate(${mark.x} ${mark.y})`}>
            <circle
              r={px(8)}
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
              className="fill-danger stroke-surface"
            />
            <path
              d={`M0,${px(-4)}V${px(1)}M0,${px(4)}v0`}
              strokeWidth={px(2.5)}
              strokeLinecap="round"
              className="stroke-on-danger"
            />
          </g>
        )
      )}
    </>
  );
}
