import type { Room } from '@smartdine/contracts';
import { TriangleAlert } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { sitePage } from '@/components/site/styles';
import { Button } from '@/components/ui/button';
import type { PlanTable } from '@/features/floor-plan/types';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/cn';
import type { Locale } from '@smartdine/contracts';
import { FloorPreview } from './floor-preview';

export interface DemoInvitationProps {
  venueName: string;
  demoHref: string;
  floor: { room: Room; tables: PlanTable[] };
  order: {
    table: string;
    lines: {
      quantity: number;
      name: Record<Locale, string>;
      price: { amount: number; currency: string };
    }[];
  };
  /** Item texts are in the restaurant's language. */
  ticket: {
    table: string;
    round: number;
    ageMinutes: number;
    language: Locale;
    items: {
      quantity: number;
      name: string;
      note?: string;
      isAllergy?: boolean;
    }[];
  };
}

export function DemoInvitation({
  venueName,
  demoHref,
  floor,
  order,
  ticket,
}: DemoInvitationProps) {
  const t = useTranslations('Home.demo');

  return (
    <section
      id="demo"
      aria-labelledby="demo-title"
      className="scroll-mt-6 bg-sunken py-12 text-ink lg:py-18"
    >
      <div className={cn(sitePage, 'flex flex-col gap-8 lg:gap-12')}>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
          <div className="flex flex-col gap-2">
            <h2 id="demo-title" className="type-heading">
              {t('title')}
            </h2>
            <p className="max-w-[60ch]">{t('lead', { name: venueName })}</p>
          </div>
          <Button asChild variant="secondary" size="lg" className="shrink-0">
            <Link href={demoHref}>{t('open')}</Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,3.5fr)_minmax(0,3.5fr)]">
          <View
            title={t('cashier')}
            text={t('cashierText')}
            className="md:col-span-2 lg:col-span-1"
          >
            <FloorPreview {...floor} label={t('floorLabel')} />
          </View>
          <View title={t('guest')} text={t('guestText')}>
            <Order order={order} />
          </View>
          <View title={t('kitchen')} text={t('kitchenText')}>
            <Ticket ticket={ticket} />
          </View>
        </div>
      </div>
    </section>
  );
}

function View({
  title,
  text,
  className,
  children,
}: {
  title: string;
  text: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-3', className)}>
      <div>
        <h3 className="type-title">{title}</h3>
        <p className="type-small text-muted">{text}</p>
      </div>
      {children}
    </div>
  );
}

function Order({ order }: { order: DemoInvitationProps['order'] }) {
  const t = useTranslations('Home.demo');
  const locale = useLocale();
  const format = useFormatter();
  const money = (amount: number, currency: string) =>
    format.number(amount / 100, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    });
  const total = order.lines.reduce(
    (sum, { quantity, price }) => sum + quantity * price.amount,
    0,
  );

  return (
    <div className="flex flex-col rounded-lg bg-surface p-4">
      <p className="border-b border-line pb-2 font-semibold">
        {t('orderTitle', { table: order.table })}
      </p>
      <ul className="flex flex-col gap-2 py-3 type-small">
        {order.lines.map(({ quantity, name, price }) => (
          <li key={name.en} className="flex gap-2">
            <span className="w-6 shrink-0 tabular-nums">{quantity}×</span>
            <span className="flex-1">{name[locale]}</span>
            <span className="whitespace-nowrap tabular-nums">
              {money(quantity * price.amount, price.currency)}
            </span>
          </li>
        ))}
      </ul>
      {order.lines[0] && (
        <p className="flex justify-between gap-4 border-t border-line pt-2 font-semibold">
          <span>{t('total')}</span>
          <span className="tabular-nums">
            {money(total, order.lines[0].price.currency)}
          </span>
        </p>
      )}
    </div>
  );
}

function Ticket({ ticket }: { ticket: DemoInvitationProps['ticket'] }) {
  const t = useTranslations('Home.demo');

  return (
    <div data-theme="kitchen" className="rounded-lg bg-bg p-3">
      <div data-surface className="rounded-md bg-surface p-3 text-ink">
        <p className="flex items-baseline justify-between gap-2 border-b-2 border-ink pb-2 type-label">
          <span className="text-2xl">
            {t('ticketTable', { table: ticket.table })}
          </span>
          <span className="tabular-nums">
            {t('minutes', { count: ticket.ageMinutes })}
          </span>
        </p>
        <p className="pt-2 type-small text-muted">
          {t('round', { round: ticket.round })}
        </p>
        <ul
          lang={ticket.language}
          className="flex flex-col divide-y divide-line"
        >
          {ticket.items.map(({ quantity, name, note, isAllergy }) => (
            <li key={name} className="flex gap-2 py-2 type-label">
              <span className="w-6 shrink-0 tabular-nums">{quantity}×</span>
              <span className="min-w-0 flex-1 break-words">
                {name}
                {note && (
                  <span
                    className={cn(
                      'mt-1 flex items-center gap-1.5',
                      isAllergy && 'text-danger',
                    )}
                  >
                    {isAllergy && (
                      <TriangleAlert aria-hidden className="size-4 shrink-0" />
                    )}
                    {note}
                  </span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
