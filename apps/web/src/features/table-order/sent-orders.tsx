import { type Tab, translate } from '@smartdine/contracts';
import { ChefHat, CircleCheck, Clock3, Utensils } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { BillTotal } from '@/features/orders/bill-total';
import { cn } from '@/lib/cn';
import { formatMoney } from '@/lib/money';

const icons = {
  queued: Clock3,
  preparing: ChefHat,
  ready: CircleCheck,
  served: Utensils,
};

/** What the kitchen has got from this table, the newest round first. */
export function SentOrders({ tab }: { tab: Tab }) {
  const t = useTranslations('TableOrder');
  const locale = useLocale();
  const rounds = [...Map.groupBy(tab.items, ({ round }) => round)].toReversed();

  if (rounds.length === 0) return <p>{t('nothingSent')}</p>;
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      {rounds.map(([round, items]) => {
        const status = items.find((item) => item.status !== 'voided')?.status;
        const Icon = status && status !== 'voided' && icons[status];
        return (
          <section
            key={round}
            aria-labelledby={`round-${round}`}
            className="rounded-md border border-line bg-surface p-4 text-ink"
          >
            <h2 id={`round-${round}`} className="type-small text-muted">
              {t('round', { round })}
            </h2>
            <output className="flex items-center gap-2 type-title">
              {Icon && <Icon aria-hidden size={22} strokeWidth={1.75} />}
              {t(`status.${status ?? 'voided'}`)}
            </output>
            <ul className="mt-2 tabular-nums">
              {items.map(({ id, name, quantity, price, note, ...item }) => {
                const isVoided = item.status === 'voided';
                const text = translate(name, locale);
                return (
                  <li key={id} className="flex gap-3 border-t border-line py-2">
                    <span className="min-w-7 shrink-0 font-semibold">
                      {quantity}&nbsp;×
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        lang={text.locale}
                        className={cn(
                          'block wrap-break-word',
                          isVoided && 'line-through',
                        )}
                      >
                        {text.text}
                      </span>
                      {note && (
                        <span className="block type-small wrap-break-word">
                          {note}
                        </span>
                      )}
                      {isVoided && status && (
                        <span className="block type-small text-muted">
                          {t('status.voided')}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn('shrink-0', isVoided && 'line-through')}
                    >
                      {formatMoney(
                        { ...price, amount: quantity * price.amount },
                        locale,
                      )}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <BillTotal tab={tab} />
    </div>
  );
}
