import { useFormatter, useTranslations } from 'next-intl';
import { Localized } from './localized';
import type { OrderLine } from './types';

function useOrderMoney(lines: readonly OrderLine[]) {
  const format = useFormatter();
  const { currency } = lines[0]!.price;
  return (amount: number) =>
    format.number(amount / 100, {
      style: 'currency',
      currency,
      ...(currency === 'HUF' && { maximumFractionDigits: 0 }),
    });
}

export function OrderLines({ lines }: { lines: readonly OrderLine[] }) {
  const t = useTranslations('Floor');
  const money = useOrderMoney(lines);

  return (
    <ul className="mt-1 tabular-nums">
      {lines.map((line) => (
        <li
          key={line.name.en}
          className="flex gap-3 border-b border-line py-2.5"
        >
          <span className="w-7 shrink-0 font-semibold">{line.quantity} ×</span>
          <span className="min-w-0 flex-1">
            <Localized text={line.name} className="block" />
            {line.quantity > 1 && (
              <span className="block type-small text-muted">
                {t('each', { price: money(line.price.amount) })}
              </span>
            )}
          </span>
          <span className="shrink-0 whitespace-nowrap">
            {money(line.quantity * line.price.amount)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function OrderTotal({ lines }: { lines: readonly OrderLine[] }) {
  const t = useTranslations('Floor');
  const money = useOrderMoney(lines);
  const total = lines.reduce(
    (sum, line) => sum + line.quantity * line.price.amount,
    0,
  );

  return (
    <p className="flex justify-between gap-4 type-title tabular-nums">
      <span>{t('total')}</span>
      <span>{money(total)}</span>
    </p>
  );
}
