'use client';

import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { controlStyles, useFieldControl } from './field';

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return (
    <span className={cn('relative block', className)}>
      <select
        {...useFieldControl()}
        className={cn(controlStyles, 'h-12 appearance-none pr-10')}
        {...props}
      />
      <ChevronDown
        aria-hidden
        size={20}
        strokeWidth={1.75}
        className="pointer-events-none absolute top-3.5 right-3 text-muted"
      />
    </span>
  );
}
