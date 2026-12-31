import { useMutation } from '@tanstack/react-query';
import { QrCode as QrIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { useStaff } from '@/features/staff/staff-context';
import { serviceProblem } from '@/features/staff/use-service-action';
import { TableLink } from '@/features/table-order/table-link';
import { api } from '@/lib/api/browser';
import { createTableSession } from '@/lib/api/generated';

/** Lets the guests of an open bill order from their own phones. */
export function TableCode({ tabId, label }: { tabId: string; label: string }) {
  const t = useTranslations('TableCode');
  const problems = useTranslations('Manage.problems');
  const { restaurantId, ask } = useStaff();
  const making = useMutation({
    mutationFn: () =>
      ask(
        createTableSession({
          client: api,
          path: { restaurantId },
          body: { tabId },
        }),
      ),
    networkMode: 'always',
  });

  return (
    <Dialog
      trigger={
        <Button variant="quiet" className="px-3">
          <QrIcon aria-hidden size={20} strokeWidth={1.75} />
          {t('show')}
        </Button>
      }
      onOpenChange={(isOpen) => {
        if (isOpen) making.mutate();
      }}
      title={t('title', { label })}
      description={t('text')}
      closeLabel={t('close')}
    >
      {making.isError ? (
        <Notice
          tone="danger"
          role="alert"
          action={
            <Button variant="secondary" onClick={() => making.mutate()}>
              {t('retry')}
            </Button>
          }
        >
          {problems(serviceProblem(making.error))}
        </Notice>
      ) : making.data ? (
        <TableLink token={making.data.token} />
      ) : (
        <Skeleton className="mx-auto aspect-square w-64" />
      )}
    </Dialog>
  );
}
