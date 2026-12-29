import type { TableStatus } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import { statusStyles } from '@/features/floor-plan/status';
import { cn } from '@/lib/cn';
import type { TableVisit } from './types';

const statuses = ['free', 'reserved', 'seated', 'paying'] as const;

/** The counts, which are also the plan's legend and filter it. */
export function StatusFilters({
  visits,
  active,
  onToggle,
  className,
}: {
  visits: readonly TableVisit[];
  active?: TableStatus;
  onToggle: (status: TableStatus) => void;
  className?: string;
}) {
  const t = useTranslations('Floor');

  return (
    <fieldset
      aria-label={t('filters')}
      className={cn('grid grid-cols-2 gap-1 @xl:grid-cols-4', className)}
    >
      {statuses.map((status) => {
        const { icon: Icon, swatch } = statusStyles[status];
        return (
          <button
            key={status}
            type="button"
            aria-pressed={active === status}
            onClick={() => onToggle(status)}
            className="flex min-h-14 items-center gap-2.5 rounded-md border-2 border-transparent px-1.5 text-left transition-colors duration-200 hover:bg-sunken aria-pressed:border-ink aria-pressed:bg-sunken"
          >
            <span
              aria-hidden
              className={cn(
                'flex size-8 shrink-0 items-center justify-center rounded-md',
                swatch,
              )}
            >
              {Icon && <Icon size={18} strokeWidth={2} />}
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block type-title tabular-nums">
                {visits.filter((visit) => visit.status === status).length}
              </span>
              <span className="block type-small text-muted">
                {t(`status.${status}`)}
              </span>
            </span>
          </button>
        );
      })}
    </fieldset>
  );
}
