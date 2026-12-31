import { UtensilsCrossed } from 'lucide-react';
import { cn } from '@/lib/cn';

export function Logo({
  withWordmark = false,
  className,
}: {
  withWordmark?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <UtensilsCrossed
        className="size-8 shrink-0"
        {...(withWordmark
          ? { 'aria-hidden': true }
          : { role: 'img', 'aria-label': 'SmartDine' })}
      />
      {withWordmark && (
        <span translate="no" className="text-xl font-[650] font-stretch-[112%]">
          SmartDine
        </span>
      )}
    </span>
  );
}
