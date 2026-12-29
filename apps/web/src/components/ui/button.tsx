'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import { LoaderCircle } from 'lucide-react';
import { Slot } from 'radix-ui';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { cn } from '@/lib/cn';

const button = cva(
  'relative inline-flex items-center justify-center gap-2 rounded-md border-2 font-semibold transition-[color,background-color,opacity,scale] duration-200 select-none active:scale-[0.97] active:duration-[120ms] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100 aria-busy:cursor-progress aria-busy:active:scale-100 aria-disabled:not-aria-busy:cursor-not-allowed aria-disabled:not-aria-busy:opacity-50 aria-disabled:active:scale-100',
  {
    variants: {
      variant: {
        primary:
          'border-accent bg-accent text-on-accent enabled:hover:border-accent-hover enabled:hover:bg-accent-hover [a]:hover:border-accent-hover [a]:hover:bg-accent-hover',
        secondary:
          'border-ink text-ink enabled:hover:bg-sunken [a]:hover:bg-sunken',
        quiet:
          'border-transparent text-ink underline-offset-4 enabled:hover:underline [a]:hover:underline',
        destructive:
          'border-danger bg-danger text-on-danger enabled:hover:opacity-90 [a]:hover:opacity-90',
      },
      size: {
        sm: 'min-h-10 px-8 type-small font-semibold',
        md: 'min-h-12 px-8',
        lg: 'min-h-14 px-9 type-title',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof button> & {
    isLoading?: boolean;
    /** Styles the only child, usually a link, as the button. */
    asChild?: boolean;
  };

// Not the disabled attribute, which would drop the keyboard focus
function ignore(event: MouseEvent) {
  event.preventDefault();
}

export function Button({
  variant,
  size,
  isLoading = false,
  asChild = false,
  className,
  onClick,
  children,
  ...props
}: ButtonProps) {
  const Component = asChild ? Slot.Root : 'button';

  return (
    <Component
      className={cn(button({ variant, size }), className)}
      aria-busy={isLoading || undefined}
      aria-disabled={isLoading || undefined}
      onClick={isLoading ? ignore : onClick}
      {...props}
    >
      {isLoading && (
        <LoaderCircle
          aria-hidden
          className="absolute left-2.5 size-4 animate-spin"
        />
      )}
      <Slot.Slottable>{children}</Slot.Slottable>
    </Component>
  );
}

const iconSizes = { sm: 'size-10', md: 'size-12', lg: 'size-14' };

type IconButtonProps = Omit<
  ButtonProps,
  'aria-label' | 'asChild' | 'children' | 'isLoading'
> & {
  label: string;
  children: ReactNode;
};

export function IconButton({
  label,
  variant = 'quiet',
  size,
  className,
  ...props
}: IconButtonProps) {
  return (
    <Button
      aria-label={label}
      title={label}
      variant={variant}
      size={size}
      className={cn(
        iconSizes[size ?? 'md'],
        'shrink-0 p-0',
        variant === 'quiet' && 'enabled:hover:bg-sunken',
        className,
      )}
      {...props}
    />
  );
}
