import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/cn';

const tones = {
  info: { icon: Info, box: 'border-line bg-surface', mark: 'text-ink' },
  success: {
    icon: CircleCheck,
    box: 'border-line bg-surface',
    mark: 'text-ok',
  },
  warning: {
    icon: TriangleAlert,
    box: 'border-line bg-surface',
    mark: 'fill-reserved text-on-reserved',
  },
  danger: {
    icon: CircleAlert,
    box: 'border-2 border-danger bg-[color-mix(in_srgb,var(--danger)_10%,var(--surface))]',
    mark: 'text-danger',
  },
};

type NoticeProps = ComponentProps<'div'> & {
  tone: keyof typeof tones;
  action?: ReactNode;
};

export function Notice({
  tone,
  action,
  className,
  children,
  ...props
}: NoticeProps) {
  const { icon: Icon, box, mark } = tones[tone];

  return (
    <div
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md border p-3 text-ink',
        box,
        className,
      )}
      {...props}
    >
      <div className="flex min-w-48 flex-1 items-start gap-3">
        <Icon
          aria-hidden
          size={20}
          strokeWidth={1.75}
          className={cn('mt-0.5 shrink-0', mark)}
        />
        <div>{children}</div>
      </div>
      {action}
    </div>
  );
}
