import {
  type Currency,
  type MenuItem,
  type NewOrder,
  translate,
} from '@smartdine/contracts';
import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ArrowLeft, Trash2, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Dialog as Primitive } from 'radix-ui';
import { type RefObject, useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Stepper } from '@/components/ui/stepper';
import { useStaff } from '@/features/staff/staff-context';
import { serviceProblem } from '@/features/staff/use-service-action';
import { ApiError, api } from '@/lib/api/browser';
import { getMenu, placeOrder } from '@/lib/api/generated';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';

const mutationKey = ['order'];
const timeoutMs = 15_000;
const maxQuantity = 50;
const maxNote = 200;

export interface DraftLine {
  key: string;
  dish: MenuItem;
  quantity: number;
  note: string;
  hasAllergy: boolean;
}

/** One try to send an order. The same order sent again keeps its key, so it cooks once. */
export interface Attempt {
  order: string;
  key: string;
}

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
  const t = useTranslations('Orders.pad');
  const problems = useTranslations('Manage.problems');
  const locale = useLocale();
  const queryClient = useQueryClient();
  const { restaurantId, ask } = useStaff();
  const [isReviewing, setReviewing] = useState(false);

  const count = lines.reduce((sum, { quantity }) => sum + quantity, 0);
  const amount = lines.reduce(
    (sum, { quantity, dish }) => sum + quantity * dish.price.amount,
    0,
  );
  const total = formatMoney({ amount, currency }, locale);

  const sending = useMutation({
    mutationKey,
    mutationFn: (body: NewOrder) => {
      // The same order sent again after a lost answer must not cook twice
      const order = JSON.stringify(body);
      const last = attemptsRef.current[tabId];
      const key = last?.order === order ? last.key : crypto.randomUUID();
      attemptsRef.current[tabId] = { order, key };
      return ask(
        placeOrder({
          client: api,
          path: { restaurantId },
          headers: { 'Idempotency-Key': key },
          body,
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
        void queryClient.invalidateQueries({
          queryKey: ['menu', restaurantId],
        });
      }
    },
  });

  const add = (dish: MenuItem) => {
    const line = lines.find(
      (own) => own.dish.id === dish.id && !own.note && !own.hasAllergy,
    );
    if (!line) {
      const key = crypto.randomUUID();
      const added = { key, dish, quantity: 1, note: '', hasAllergy: false };
      onChange([...lines, added]);
    } else if (line.quantity < maxQuantity) {
      change(line.key, { quantity: line.quantity + 1 });
    }
  };
  const change = (key: string, changed: Partial<DraftLine>) =>
    onChange(
      lines.map((line) => (line.key === key ? { ...line, ...changed } : line)),
    );
  const remove = (key: string) =>
    onChange(lines.filter((line) => line.key !== key));

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <div
        inert={sending.isPending}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto p-4',
          isReviewing && 'max-md:hidden',
        )}
      >
        <Menu lines={lines} onAdd={add} />
      </div>

      <section
        aria-labelledby="new-order"
        className={cn(
          'flex min-h-0 flex-col border-line bg-surface text-ink max-md:border-t md:w-90 md:border-l xl:w-105',
          isReviewing && 'max-md:flex-1',
        )}
      >
        <div
          inert={sending.isPending}
          className={cn(
            'min-h-0 flex-1 overflow-y-auto p-4',
            !isReviewing && 'max-md:hidden',
          )}
        >
          <Button
            variant="quiet"
            className="-ml-3 px-3 md:hidden"
            onClick={() => setReviewing(false)}
          >
            <ArrowLeft aria-hidden size={20} strokeWidth={1.75} />
            {t('backToMenu')}
          </Button>
          <h2 id="new-order" className="type-title">
            {t('order')}
          </h2>
          {lines.length === 0 && (
            <p className="mt-1 text-muted">{t('empty')}</p>
          )}
          <ul>
            {lines.map((line) => (
              <OrderLine
                key={line.key}
                line={line}
                onChange={(changed) => change(line.key, changed)}
                onRemove={() => remove(line.key)}
              />
            ))}
          </ul>
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-line p-4">
          {sending.isError && (
            <Notice tone="danger" role="alert">
              {problems(serviceProblem(sending.error))}
            </Notice>
          )}
          <p className="flex justify-between gap-4 type-title tabular-nums">
            <span>{t('count', { count })}</span>
            <span>{total}</span>
          </p>
          {!isReviewing && (
            <Button
              variant="secondary"
              className="md:hidden"
              disabled={count === 0}
              onClick={() => setReviewing(true)}
            >
              {t('review')}
            </Button>
          )}
          <Button
            size="lg"
            className={cn('w-full px-4', !isReviewing && 'max-md:hidden')}
            disabled={count === 0}
            isLoading={sending.isPending}
            onClick={() =>
              sending.mutate({
                tabId,
                items: lines.map(({ dish, quantity, note, hasAllergy }) => ({
                  menuItemId: dish.id,
                  quantity,
                  note: note.trim(),
                  hasAllergy,
                })),
              })
            }
          >
            {t('send')}
          </Button>
        </div>
      </section>
    </div>
  );
}

function Menu({
  lines,
  onAdd,
}: {
  lines: readonly DraftLine[];
  onAdd: (dish: MenuItem) => void;
}) {
  const t = useTranslations('Orders.pad');
  const locale = useLocale();
  const { restaurantId, ask } = useStaff();
  const menu = useQuery({
    queryKey: ['menu', restaurantId],
    queryFn: ({ signal }) =>
      ask(getMenu({ client: api, path: { id: restaurantId }, signal })),
    networkMode: 'always',
  });

  if (menu.isPending) {
    return (
      <div className="grid gap-3 lg:grid-cols-2">
        <output className="sr-only">{t('loading')}</output>
        {['a', 'b', 'c', 'd', 'e', 'f'].map((key) => (
          <Skeleton key={key} className="h-16" />
        ))}
      </div>
    );
  }
  if (!menu.data) {
    return (
      <Notice
        tone="danger"
        role="alert"
        action={
          <Button
            variant="secondary"
            isLoading={menu.isFetching}
            onClick={() => menu.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {t('menuFailed')}
      </Notice>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      {menu.data.categories.map((category) => {
        const title = translate(category.name, locale);
        return (
          <section key={category.id} aria-labelledby={category.id}>
            <h2
              id={category.id}
              lang={title.locale}
              className="mb-3 type-title"
            >
              {title.text}
            </h2>
            <ul className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
              {category.items.map((dish) => {
                const name = translate(dish.name, locale);
                const ordered = lines
                  .filter((line) => line.dish.id === dish.id)
                  .reduce((sum, { quantity }) => sum + quantity, 0);
                return (
                  <li key={dish.id}>
                    <button
                      type="button"
                      disabled={!dish.isAvailable}
                      onClick={() => onAdd(dish)}
                      className="flex min-h-16 w-full items-center gap-3 rounded-md border-2 border-line bg-surface px-3 py-2 text-left text-ink transition-[background-color,scale] duration-[120ms] enabled:hover:bg-sunken enabled:active:scale-[0.98] disabled:cursor-not-allowed"
                    >
                      <span className="min-w-0 flex-1">
                        <span
                          lang={name.locale}
                          className="block font-semibold wrap-break-word"
                        >
                          {name.text}
                        </span>
                        <span className="block type-small text-muted tabular-nums">
                          {dish.isAvailable
                            ? formatMoney(dish.price, locale)
                            : t('soldOut')}
                        </span>
                      </span>
                      {ordered > 0 && (
                        <span className="shrink-0 rounded-full bg-ink px-3 py-1 font-bold text-surface tabular-nums">
                          {ordered}
                          <span className="sr-only"> {t('inOrder')}</span>
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function OrderLine({
  line: { dish, quantity, note, hasAllergy },
  onChange,
  onRemove,
}: {
  line: DraftLine;
  onChange: (changed: Partial<DraftLine>) => void;
  onRemove: () => void;
}) {
  const t = useTranslations('Orders.pad');
  const locale = useLocale();
  const name = translate(dish.name, locale);
  const price = { ...dish.price, amount: quantity * dish.price.amount };

  return (
    <li className="flex flex-col gap-2 border-b border-line py-4 last:border-b-0">
      <p className="flex justify-between gap-3 font-semibold">
        <span lang={name.locale} className="min-w-0 wrap-break-word">
          {name.text}
        </span>
        <span className="shrink-0 tabular-nums">
          {formatMoney(price, locale)}
        </span>
      </p>
      <div className="flex items-center justify-between">
        <Stepper
          label={t('quantity', { name: name.text })}
          value={quantity}
          onValueChange={(next) => onChange({ quantity: next })}
          min={1}
          max={maxQuantity}
          valueText={String(quantity)}
          decreaseLabel={t('less')}
          increaseLabel={t('more')}
        />
        <IconButton label={t('remove', { name: name.text })} onClick={onRemove}>
          <Trash2 aria-hidden size={20} strokeWidth={1.75} />
        </IconButton>
      </div>
      <Field label={t('note')}>
        <Input
          value={note}
          maxLength={maxNote}
          onChange={(event) => onChange({ note: event.target.value })}
        />
      </Field>
      <Checkbox
        label={t('allergy')}
        checked={hasAllergy}
        onCheckedChange={(checked) =>
          onChange({ hasAllergy: checked === true })
        }
      />
    </li>
  );
}
