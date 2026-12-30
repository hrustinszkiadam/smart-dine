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
import { Notice } from '@/components/ui/notice';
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

const methods = ['card', 'cash'] as const;

/** Closing can't be undone, so each button asks once more, with the total. */
export function PaymentButtons({ tab, table }: { tab: Tab; table: string }) {
  const t = useTranslations('Orders');
  const problems = useTranslations('Manage.problems');
  const total = formatMoney(tab.due, useLocale());
  const action = useServiceAction();
  const failedText = (error: Error) => problems(serviceProblem(error));

  if (tab.isPayingOnline) {
    return (
      <Notice tone="info" className="p-3">
        <p>{t('online.text')}</p>
        <ConfirmDialog
          trigger={
            <Button variant="quiet" className="-ml-3 px-3 underline">
              {t('online.cancel')}
            </Button>
          }
          variant="primary"
          title={t('online.title')}
          description={t('online.description')}
          confirmLabel={t('online.confirm')}
          keepLabel={t('online.keep')}
          failedText={failedText}
          onConfirm={() =>
            action.mutateAsync({ type: 'cancelCheckout', tabId: tab.id })
          }
        />
      </Notice>
    );
  }
  if (tab.due.amount === 0) {
    return (
      <ConfirmDialog
        variant="primary"
        trigger={
          <Button size="lg" className="w-full">
            {t('covered.button')}
          </Button>
        }
        title={t('covered.title')}
        description={t('covered.text', { label: table })}
        confirmLabel={t('pay.confirm')}
        keepLabel={t('pay.keep')}
        failedText={failedText}
        onConfirm={() =>
          action.mutateAsync({
            type: 'close',
            tabId: tab.id,
            total: tab.total.amount,
          })
        }
      />
    );
  }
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
          failedText={failedText}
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
