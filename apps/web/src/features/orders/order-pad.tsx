import { type Currency, type GuestOrder } from '@smartdine/contracts';
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Dialog as Primitive } from 'radix-ui';
import type { RefObject } from 'react';
import { IconButton } from '@/components/ui/button';
import { useStaff } from '@/features/staff/staff-context';
import { serviceProblem } from '@/features/staff/use-service-action';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/browser';
import { getMenu, placeOrder } from '@/lib/api/generated';
import {
  type Attempt,
  attemptFor,
  type DraftLine,
  OrderForm,
} from './order-form';

const mutationKey = ['order'];
const timeoutMs = 15_000;

interface OrderPadProps {
  open: boolean;
  onClose: () => void;
  /** By bill. Outlives the pad, because the order can be sent again after closing it. */
  attemptsRef: RefObject<Record<string, Attempt>>;
  tabId: string;
  table: string;
  currency: Currency;
  lines: DraftLine[];
  onChange: (lines: DraftLine[]) => void;
  onSent: (round: number) => void;
}

/** Fills the screen: the menu, and next to it the order until it is sent to the kitchen. */
export function OrderPad({ open, onClose, ...order }: OrderPadProps) {
  const t = useTranslations('Orders.pad');
  const isSending = useIsMutating({ mutationKey }) > 0;
  const close = () => {
    if (!isSending) onClose();
  };

  return (
    <Primitive.Root open={open} onOpenChange={close}>
      <Primitive.Portal>
        <Primitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-40 flex flex-col bg-bg text-on-bg"
        >
          <header className="flex min-h-16 shrink-0 items-center gap-4 border-b border-line px-4">
            <Primitive.Title className="flex-1 type-title">
              {t('title', { label: order.table })}
            </Primitive.Title>
            <Primitive.Close asChild>
              <IconButton
                label={t('close')}
                className="-mr-3"
                disabled={isSending}
              >
                <X aria-hidden size={24} strokeWidth={1.75} />
              </IconButton>
            </Primitive.Close>
          </header>
          <Order {...order} onClose={onClose} />
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}

function Order({
  attemptsRef,
  tabId,
  currency,
  lines,
  onChange,
  onSent,
  onClose,
}: Omit<OrderPadProps, 'open' | 'table'>) {
  const problems = useTranslations('Manage.problems');
  const queryClient = useQueryClient();
  const { restaurantId, ask } = useStaff();
  const menuKey = ['menu', restaurantId];

  const menu = useQuery({
    queryKey: menuKey,
    queryFn: ({ signal }) =>
      ask(getMenu({ client: api, path: { id: restaurantId }, signal })),
    networkMode: 'always',
  });
  const sending = useMutation({
    mutationKey,
    mutationFn: (items: GuestOrder['items']) => {
      const attempt = attemptFor(items, attemptsRef.current[tabId]);
      attemptsRef.current[tabId] = attempt;
      return ask(
        placeOrder({
          client: api,
          path: { restaurantId },
          headers: { 'Idempotency-Key': attempt.key },
          body: { tabId, items },
          signal: AbortSignal.timeout(timeoutMs),
        }),
      );
    },
    networkMode: 'always',
    onSuccess: ({ round }) => {
      delete attemptsRef.current[tabId];
      onChange([]);
      onSent(round);
      onClose();
      return queryClient.invalidateQueries({
        queryKey: ['floor', restaurantId],
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'ITEM_UNAVAILABLE') {
        void queryClient.invalidateQueries({ queryKey: menuKey });
      }
    },
  });

  return (
    <OrderForm
      menu={menu}
      currency={currency}
      lines={lines}
      onChange={(next) => {
        if (next.length === 0) delete attemptsRef.current[tabId];
        onChange(next);
      }}
      isSending={sending.isPending}
      problem={
        sending.isError ? problems(serviceProblem(sending.error)) : undefined
      }
      onSend={sending.mutate}
    />
  );
}
