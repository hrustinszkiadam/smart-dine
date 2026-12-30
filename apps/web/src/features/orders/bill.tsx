import {
  type BillItem,
  type Tab,
  ticketItemTransitions,
  translate,
} from '@smartdine/contracts';
import { X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import {
  serviceProblem,
  useServiceAction,
} from '@/features/staff/use-service-action';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';

export function Bill({ tab }: { tab: Tab }) {
  const t = useTranslations('Orders');

  if (tab.items.length === 0) {
    return <p className="mt-1 text-muted">{t('none')}</p>;
  }
  return (
    <ul className="mt-1 tabular-nums">
      {tab.items.map((item) => (
        <BillLine key={item.id} item={item} canVoid={tab.status === 'open'} />
      ))}
    </ul>
  );
}

function BillLine({ item, canVoid }: { item: BillItem; canVoid: boolean }) {
  const t = useTranslations('Orders');
  const problems = useTranslations('Manage.problems');
  const locale = useLocale();
  const action = useServiceAction();
  const { quantity, price, note, status } = item;
  const name = translate(item.name, locale);
  const isVoided = status === 'voided';

  return (
    <li className="flex items-start gap-3 border-b border-line py-2.5">
      <span className="w-7 shrink-0 font-semibold">{quantity} ×</span>
      <span className="min-w-0 flex-1">
        <span
          lang={name.locale}
          className={cn('block wrap-break-word', isVoided && 'line-through')}
        >
          {name.text}
        </span>
        {note && (
          <span className="block type-small wrap-break-word">{note}</span>
        )}
        {item.hasAllergy && (
          <span className="block type-small font-semibold text-danger">
            {t('allergy')}
          </span>
        )}
        <span className="block type-small text-muted">
          {t(`status.${status}`)}
          {quantity > 1 &&
            ` · ${t('each', { price: formatMoney(price, locale) })}`}
        </span>
      </span>
      <span className={cn('shrink-0', isVoided && 'line-through')}>
        {formatMoney({ ...price, amount: quantity * price.amount }, locale)}
      </span>
      {canVoid && ticketItemTransitions[status].includes('voided') && (
        <ConfirmDialog
          trigger={
            <IconButton
              label={t('void.open', { name: name.text })}
              className="-my-2 -mr-2"
            >
              <X aria-hidden size={18} strokeWidth={1.75} />
            </IconButton>
          }
          title={t('void.title')}
          description={t('void.text', { quantity, name: name.text })}
          confirmLabel={t('void.confirm')}
          keepLabel={t('void.keep')}
          failedText={(error) => problems(serviceProblem(error))}
          onConfirm={() =>
            action.mutateAsync({ type: 'void', itemId: item.id })
          }
        />
      )}
    </li>
  );
}

export function BillTotal({ tab }: { tab: Tab }) {
  const t = useTranslations('Orders');
  return (
    <p className="flex justify-between gap-4 type-title tabular-nums">
      <span>{t('total')}</span>
      <span>{formatMoney(tab.total, useLocale())}</span>
    </p>
  );
}

const methods = ['card', 'cash'] as const;

/** Closing can't be undone, so each button asks once more, with the total. */
export function PaymentButtons({ tab, table }: { tab: Tab; table: string }) {
  const t = useTranslations('Orders');
  const problems = useTranslations('Manage.problems');
  const total = formatMoney(tab.total, useLocale());
  const action = useServiceAction();

  return (
    <div className="grid grid-cols-2 gap-3">
      {methods.map((paidWith) => (
        <ConfirmDialog
          key={paidWith}
          variant="primary"
          trigger={
            <Button size="lg" className="px-3">
              {t(`pay.${paidWith}`)}
            </Button>
          }
          title={t(`pay.${paidWith}Title`, { total })}
          description={t('pay.text', { label: table })}
          confirmLabel={t('pay.confirm')}
          keepLabel={t('pay.keep')}
          failedText={(error) => problems(serviceProblem(error))}
          onConfirm={() =>
            action.mutateAsync({
              type: 'close',
              tabId: tab.id,
              paidWith,
              total: tab.total.amount,
            })
          }
        />
      ))}
    </div>
  );
}

export const isUnused = ({ items }: Tab) =>
  items.every(({ status }) => status === 'voided');
