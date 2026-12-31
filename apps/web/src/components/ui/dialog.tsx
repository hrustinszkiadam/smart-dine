'use client';

import { X } from 'lucide-react';
import { Dialog as Primitive } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { IconButton } from './button';

export const DialogClose = Primitive.Close;

interface DialogProps {
  /** A button that opens the dialog. Leave it out when `open` is controlled. */
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  closeLabel: string;
  children?: ReactNode;
}

const panel =
  'pointer-events-auto flex max-h-full w-full flex-col gap-4 overflow-y-auto overscroll-contain border border-line bg-surface p-6 text-ink shadow-floating transition-[opacity,translate,scale] duration-200';

function Modal({
  trigger,
  title,
  description,
  closeLabel,
  children,
  placement,
  className,
  ...root
}: DialogProps & { placement: string; className: string }) {
  return (
    <Primitive.Root {...root}>
      {trigger && <Primitive.Trigger asChild>{trigger}</Primitive.Trigger>}
      <Primitive.Portal>
        <Primitive.Overlay className="fixed inset-0 z-40 backdrop-brightness-50 transition-opacity duration-200 starting:opacity-0" />
        <div
          className={cn(
            'pointer-events-none fixed inset-0 z-50 flex justify-center',
            placement,
          )}
        >
          <Primitive.Content
            className={cn(panel, className)}
            {...(!description && { 'aria-describedby': undefined })}
          >
            <div className="flex items-start gap-3">
              <div className="flex-1 space-y-1 pt-2.5">
                <Primitive.Title className="type-title">
                  {title}
                </Primitive.Title>
                {description && (
                  <Primitive.Description className="text-muted">
                    {description}
                  </Primitive.Description>
                )}
              </div>
              <Primitive.Close asChild>
                <IconButton label={closeLabel} className="-mr-3">
                  <X aria-hidden size={20} strokeWidth={1.75} />
                </IconButton>
              </Primitive.Close>
            </div>
            {children}
          </Primitive.Content>
        </div>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

export function Dialog(props: DialogProps) {
  return (
    <Modal
      {...props}
      placement="items-center p-4"
      className="max-w-md rounded-lg starting:scale-95 starting:opacity-0"
    />
  );
}

export function Sheet(props: DialogProps) {
  return (
    <Modal
      {...props}
      placement="items-end pt-12"
      className="max-w-lg rounded-t-lg pb-[max(1.5rem,env(safe-area-inset-bottom))] starting:translate-y-full"
    />
  );
}
