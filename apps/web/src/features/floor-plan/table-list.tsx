'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/cn';
import { selectedStyle, statusStyles } from './status';
import { isAvailable, type PlanTable } from './types';

const hidden = (chunks: React.ReactNode) => (
  <span className="sr-only">{chunks}</span>
);

interface TableListProps {
  tables: readonly PlanTable[];
  selectedId?: string;
  onSelect: (id: string) => void;
  label: string;
  isSelectable?: (item: PlanTable) => boolean;
}

export function TableList({
  tables,
  selectedId,
  onSelect,
  label,
  isSelectable = isAvailable,
}: TableListProps) {
  const t = useTranslations('FloorPlan');

  return (
    <ul
      aria-label={label}
      className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-6"
    >
      {tables.map((item) => {
        const { table, status, detail, longDetail, lateText, headline } = item;
        const seats = t('seats', { count: table.seats });
        const selected = table.id === selectedId;
        const style = selected ? selectedStyle : statusStyles[status];
        const Icon = selected ? Check : statusStyles[status].icon;
        return (
          <li key={table.id} className="border-b border-line py-1">
            <button
              type="button"
              data-list-table={table.id}
              aria-pressed={selected}
              disabled={!isSelectable(item)}
              onClick={() => onSelect(table.id)}
              className="flex min-h-12 w-full items-center gap-3 rounded-md px-2 py-1 text-left transition-colors duration-200 hover:bg-sunken disabled:cursor-not-allowed disabled:hover:bg-transparent aria-pressed:bg-accent-soft"
            >
              <span
                className={cn(
                  'inline-flex size-10 shrink-0 items-center justify-center type-label tabular-nums',
                  table.shape === 'round' ? 'rounded-full' : 'rounded-md',
                  style.swatch,
                )}
              >
                {t.rich('listLabel', {
                  label: table.label,
                  hidden,
                })}
              </span>
              <span className="min-w-0 flex-1">
                <span className="sr-only">, </span>
                <span className="block font-medium tabular-nums">
                  {headline ?? seats}
                </span>
                <span className="sr-only">, </span>
                <span className="block type-small text-muted tabular-nums">
                  {headline
                    ? seats
                    : [t(`status.${status}`), longDetail ?? detail, lateText]
                        .filter(Boolean)
                        .join(' · ')}
                </span>
                {headline && lateText && (
                  <>
                    <span className="sr-only">, </span>
                    <span className="block type-small font-semibold text-danger">
                      {lateText}
                    </span>
                  </>
                )}
              </span>
              {Icon && <Icon aria-hidden size={20} strokeWidth={1.75} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
