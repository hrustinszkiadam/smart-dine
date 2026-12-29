import type { ReactNode } from 'react';
import { sitePage } from '@/components/site/styles';
import { cn } from '@/lib/cn';

export function Hero({
  title,
  lead,
  search,
  children,
}: {
  title: string;
  lead: string;
  search: ReactNode;
  /** The floor plan. */
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        sitePage,
        'grid grid-cols-1 gap-8 py-6 md:py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-12',
      )}
    >
      <div className="flex flex-col gap-4 md:gap-6">
        <h1 className="type-display">{title}</h1>
        <p className="max-w-[48ch] text-on-bg-muted">{lead}</p>
        {search}
      </div>
      {children}
    </section>
  );
}
