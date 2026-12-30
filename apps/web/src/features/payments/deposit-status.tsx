import { isDepositReturned, type Reservation } from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { formatMoney } from '@/lib/money';

export function DepositStatus({ deposit }: Pick<Reservation, 'deposit'>) {
  const t = useTranslations('Payments.status');
  const locale = useLocale();
  if (!deposit || deposit.status === 'due') return null;
  return (
    <p>{t(deposit.status, { amount: formatMoney(deposit.amount, locale) })}</p>
  );
}

/** What happens to a paid deposit when the guest cancels now. */
export function useDepositRule({
  deposit,
  startsAt,
}: Pick<Reservation, 'deposit' | 'startsAt'>) {
  const t = useTranslations('Payments.cancel');
  const locale = useLocale();
  const [now] = useState(() => new Date());
  if (deposit?.status !== 'paid') return '';
  return t(isDepositReturned(new Date(startsAt), now) ? 'returned' : 'kept', {
    amount: formatMoney(deposit.amount, locale),
  });
}
