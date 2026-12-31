import {
  type Currency,
  type GuestOrder,
  type Menu,
  type MenuItem,
  translate,
} from '@smartdine/contracts';
import type { UseQueryResult } from '@tanstack/react-query';
import { ArrowLeft, Trash2 } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { Stepper } from '@/components/ui/stepper';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';

const maxQuantity = 50;
const maxNote = 200;

export interface DraftLine {
  key: string;
  dish: MenuItem;
  quantity: number;
  note: string;
  hasAllergy: boolean;
}

/**
 * One try to send an order. The same order sent again keeps its key, so it cooks once.
 * Forget it once the order is empty, because the next one is meant to be new.
 */
export interface Attempt {
  order: string;
  key: string;
}

/** The order may have arrived although its answer was lost. */
export function attemptFor(items: unknown, last: Attempt | undefined): Attempt {
  const order = JSON.stringify(items);
  return last?.order === order ? last : { order, key: crypto.randomUUID() };
}

interface OrderFormProps {
  menu: Pick<
    UseQueryResult<Menu>,
    'data' | 'isPending' | 'isFetching' | 'refetch'
  >;
  /** Guests see what is in a dish. Staff need a list that is quick to press. */
  isGuest?: boolean;
  currency: Currency;
  lines: DraftLine[];
  onChange: (lines: DraftLine[]) => void;
  isSending: boolean;
  problem?: string;
  onSend: (items: GuestOrder['items']) => void;
}

/** The menu, and next to it the order until it is sent to the kitchen. */
export function OrderForm({
  menu,
  isGuest = false,
  currency,
  lines,
  onChange,
  isSending,
  problem,
  onSend,
}: OrderFormProps) {
  const t = useTranslations('Orders.pad');
  const locale = useLocale();
  const [isReviewing, setReviewing] = useState(false);

  const count = lines.reduce((sum, { quantity }) => sum + quantity, 0);
  const amount = lines.reduce(
    (sum, { quantity, dish }) => sum + quantity * dish.price.amount,
    0,
  );
  const total = formatMoney({ amount, currency }, locale);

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
        inert={isSending}
        className={cn(
          'min-h-0 flex-1 overflow-y-auto p-4',
          isReviewing && 'max-md:hidden',
        )}
      >
        <Dishes menu={menu} isGuest={isGuest} lines={lines} onAdd={add} />
      </div>

      <section
        aria-labelledby="new-order"
        className={cn(
          'flex min-h-0 flex-col border-line bg-surface text-ink max-md:border-t md:w-90 md:border-l xl:w-105',
          isReviewing && 'max-md:flex-1',
        )}
      >
        <div
          inert={isSending}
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
                isGuest={isGuest}
                onChange={(changed) => change(line.key, changed)}
                onRemove={() => remove(line.key)}
              />
            ))}
          </ul>
        </div>

        <div className="flex shrink-0 flex-col gap-3 border-t border-line p-4">
          {problem && (
            <Notice tone="danger" role="alert">
              {problem}
            </Notice>
          )}
          <p className="flex justify-between gap-4 type-title tabular-nums">
            <span>{t('count', { count })}</span>
            <span>{total}</span>
          </p>
          {!isReviewing && (
            <Button
              size="lg"
              className="w-full px-4 md:hidden"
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
            isLoading={isSending}
            onClick={() =>
              onSend(
                lines.map(({ dish, quantity, note, hasAllergy }) => ({
                  menuItemId: dish.id,
                  quantity,
                  note: note.trim(),
                  hasAllergy,
                })),
              )
            }
          >
            {t('send')}
          </Button>
        </div>
      </section>
    </div>
  );
}

function Dishes({
  menu,
  isGuest,
  lines,
  onAdd,
}: Pick<OrderFormProps, 'menu' | 'isGuest'> & {
  lines: readonly DraftLine[];
  onAdd: (dish: MenuItem) => void;
}) {
  const t = useTranslations('Orders.pad');
  const locale = useLocale();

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
                        {isGuest && <DishDetails dish={dish} />}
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

function DishDetails({ dish: { description, allergens } }: { dish: MenuItem }) {
  const t = useTranslations('Orders.pad');
  const names = useTranslations('Allergens');
  const format = useFormatter();
  const locale = useLocale();
  const text = description && translate(description, locale);

  return (
    <>
      {text && (
        <span lang={text.locale} className="mt-1 block type-small">
          {text.text}
        </span>
      )}
      {allergens.length > 0 && (
        <span className="mt-1 block type-small text-muted">
          {t('contains', {
            list: format.list(
              allergens.map((allergen) => names(allergen)),
              { type: 'unit' },
            ),
          })}
        </span>
      )}
    </>
  );
}

function OrderLine({
  line: { dish, quantity, note, hasAllergy },
  isGuest,
  onChange,
  onRemove,
}: {
  line: DraftLine;
  isGuest: boolean;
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
        label={t(isGuest ? 'ownAllergy' : 'allergy')}
        checked={hasAllergy}
        onCheckedChange={(checked) =>
          onChange({ hasAllergy: checked === true })
        }
      />
    </li>
  );
}
