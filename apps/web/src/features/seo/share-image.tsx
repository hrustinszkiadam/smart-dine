import type { FloorTable, Room } from '@smartdine/contracts';
import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  boundsOf,
  CHAIR,
  chairPositions,
  fitView,
} from '@/features/floor-plan/geometry';
import { shareImageSize } from '@/lib/page-metadata';

const font = await readFile(join(process.cwd(), 'assets/Archivo-SemiBold.ttf'));

// The light theme's colors, because CSS variables don't reach this image
const colors = {
  background: '#f3f6fc',
  surface: '#ffffff',
  sunken: '#e4eaf6',
  ink: '#11204a',
  muted: '#4c5a80',
  wall: '#5871ad',
  accent: '#d2311b',
};

const planSpace = { width: 520, height: 502 };

export interface Plan {
  room: Room;
  tables: readonly FloorTable[];
}

export function shareImage({
  title,
  subtitle,
  plan,
}: {
  title: string;
  subtitle: string;
  plan?: Plan;
}) {
  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        height: '100%',
        padding: 64,
        background: colors.background,
        color: colors.ink,
        fontFamily: 'Archivo',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          height: '100%',
          width: plan ? 500 : '100%',
        }}
      >
        <Brand />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div
            style={{
              fontSize: title.length > 18 ? 68 : 84,
              lineHeight: 1.05,
              letterSpacing: '-0.02em',
            }}
          >
            {title}
          </div>
          <div
            style={{
              fontSize: 34,
              lineHeight: 1.3,
              color: colors.muted,
              textWrap: 'balance',
            }}
          >
            {subtitle}
          </div>
        </div>
      </div>
      {plan && <PlanPicture {...plan} />}
    </div>,
    {
      ...shareImageSize,
      fonts: [{ name: 'Archivo', data: font, weight: 600, style: 'normal' }],
    },
  );
}

function Brand() {
  return (
    <div
      style={{ display: 'flex', alignItems: 'center', gap: 16, fontSize: 36 }}
    >
      <svg
        width={56}
        height={56}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors.accent}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8" />
        <path d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0zm0 0 7 7" />
        <path d="m2.1 21.8 6.4-6.3" />
        <path d="m19 5-7 7" />
      </svg>
      SmartDine
    </div>
  );
}

function PlanPicture({ room, tables }: Plan) {
  const { x, y, width, height } = boundsOf(room.outline, 12);
  // The renderer stretches a drawing instead of keeping its proportions
  const { scale } = fitView({ x, y, width, height }, planSpace);

  return (
    <svg
      width={width * scale}
      height={height * scale}
      viewBox={`${x} ${y} ${width} ${height}`}
    >
      <polygon points={toPoints(room)} fill={colors.surface} />
      {room.features
        .filter(({ kind }) => kind === 'bar' || kind === 'kitchen')
        .map(({ from, to }, index) => (
          <rect key={index} {...boundsOf([from, to])} fill={colors.sunken} />
        ))}
      <polygon
        points={toPoints(room)}
        fill="none"
        stroke={colors.wall}
        strokeWidth={18}
      />
      {tables.map((table) => (
        <g
          key={table.id}
          transform={`translate(${table.x} ${table.y}) rotate(${table.rotation})`}
          fill={colors.accent}
        >
          {chairPositions(table).map((chair, index) => (
            <rect
              key={index}
              x={-CHAIR.width / 2}
              y={-CHAIR.depth / 2}
              width={CHAIR.width}
              height={CHAIR.depth}
              rx={10}
              transform={`translate(${chair.x} ${chair.y}) rotate(${chair.angle})`}
            />
          ))}
          <rect
            x={-table.width / 2}
            y={-table.height / 2}
            width={table.width}
            height={table.height}
            rx={table.shape === 'round' ? table.width / 2 : 8}
            stroke={colors.surface}
            strokeWidth={8}
          />
        </g>
      ))}
    </svg>
  );
}

const toPoints = ({ outline }: Room) =>
  outline.map(({ x, y }) => `${x},${y}`).join(' ');
