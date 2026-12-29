import type { TableStatus } from '@smartdine/contracts';
import { Ban, Circle, Clock, Receipt, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

const statuses = {
  free: { icon: Circle, fill: 'border-wall bg-surface text-ink' },
  reserved: {
    icon: Clock,
    fill: 'border-reserved bg-reserved text-on-reserved',
  },
  seated: { icon: Users, fill: 'border-seated bg-seated text-on-seated' },
  paying: { icon: Receipt, fill: 'border-paying bg-paying text-on-paying' },
  unavailable: {
    icon: Ban,
    fill: 'border-wall bg-sunken bg-[repeating-linear-gradient(45deg,var(--line)_0_2px,transparent_2px_7px)] text-ink',
  },
};

export function StatusTag({
  status,
  children,
  className,
}: {
  status: TableStatus;
  children: ReactNode;
  className?: string;
}) {
  const { icon: Icon, fill } = statuses[status];

  return (
    <span
      className={cn(
        'inline-flex min-h-7 items-center gap-1.5 rounded-sm border-2 px-2 type-small font-semibold tabular-nums',
        fill,
        className,
      )}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      {children}
    </span>
  );
}
