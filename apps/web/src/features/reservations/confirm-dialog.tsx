import { useMutation } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/notice';

interface ConfirmDialogProps {
  trigger: ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  keepLabel: string;
  failedText: string;
  onConfirm: () => Promise<unknown>;
  onDone: () => unknown;
}

export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  keepLabel,
  failedText,
  onConfirm,
  onDone,
}: ConfirmDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const confirming = useMutation({
    mutationFn: onConfirm,
    onSuccess: () => {
      setIsOpen(false);
      return onDone();
    },
  });

  return (
    <Dialog
      trigger={trigger}
      open={isOpen}
      onOpenChange={(open) => {
        setIsOpen(open);
        confirming.reset();
      }}
      title={title}
      description={description}
      closeLabel={keepLabel}
    >
      {confirming.isError && (
        <Notice tone="danger" role="alert">
          {failedText}
        </Notice>
      )}
      <div className="flex flex-wrap justify-end gap-3">
        <DialogClose asChild>
          <Button variant="secondary">{keepLabel}</Button>
        </DialogClose>
        <Button
          variant="destructive"
          isLoading={confirming.isPending}
          onClick={() => confirming.mutate()}
        >
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
