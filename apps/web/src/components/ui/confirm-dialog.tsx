import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Button } from './button';
import { Dialog, DialogClose } from './dialog';
import { Notice } from './notice';

interface ConfirmDialogProps {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  keepLabel: string;
  failedText: string | ((error: Error) => string);
  variant?: 'destructive' | 'primary';
  onConfirm: () => Promise<unknown>;
  onDone?: () => unknown;
}

export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  keepLabel,
  failedText,
  variant = 'destructive',
  onConfirm,
  onDone,
}: ConfirmDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const confirming = useMutation({
    mutationFn: onConfirm,
    networkMode: 'always',
    onSuccess: () => {
      setIsOpen(false);
      return onDone?.();
    },
  });

  return (
    <Dialog
      trigger={trigger}
      open={isOpen}
      onOpenChange={(open) => {
        // Nobody would see that it failed
        if (confirming.isPending) return;
        setIsOpen(open);
        confirming.reset();
      }}
      title={title}
      description={description}
      closeLabel={keepLabel}
    >
      {confirming.isError && (
        <Notice tone="danger" role="alert">
          {typeof failedText === 'string'
            ? failedText
            : failedText(confirming.error)}
        </Notice>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <DialogClose asChild>
          <Button variant="secondary">{keepLabel}</Button>
        </DialogClose>
        <Button
          variant={variant}
          isLoading={confirming.isPending}
          onClick={() => confirming.mutate()}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
