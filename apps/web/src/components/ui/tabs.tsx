'use client';

import { Tabs as Primitive } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';

export const Tabs = Primitive.Root;

export function TabList({
  className,
  ...props
}: ComponentProps<typeof Primitive.List>) {
  return (
    <Primitive.List
      className={cn(
        'flex gap-2 overflow-x-auto border-b border-line px-1.5 pt-1.5',
        className,
      )}
      {...props}
    />
  );
}

export function Tab({
  className,
  ...props
}: ComponentProps<typeof Primitive.Trigger>) {
  return (
    <Primitive.Trigger
      className={cn(
        'min-h-12 min-w-11 shrink-0 border-b-3 border-transparent px-3 font-semibold whitespace-nowrap text-muted transition-colors duration-200 enabled:hover:text-ink enabled:active:bg-sunken disabled:cursor-not-allowed disabled:opacity-50 data-[state=active]:border-ink data-[state=active]:text-ink',
        className,
      )}
      {...props}
    />
  );
}

export function TabPanel({
  className,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return <Primitive.Content className={cn('py-4', className)} {...props} />;
}
