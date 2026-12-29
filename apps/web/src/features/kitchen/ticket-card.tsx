import {
  ArrowRight,
  Check,
  CookingPot,
  Hourglass,
  NotebookPen,
  TriangleAlert,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { type ReactNode, useId } from 'react';
import { cn } from '@/lib/cn';
import type { KitchenTicket, TicketState } from './types';

const ages = {
  fresh: 'border-b-2 border-line',
  slow: 'bg-reserved text-on-reserved',
  late: 'bg-danger text-on-danger',
};

const states = {
  served: { icon: Check, footer: 'border-t-2 border-line bg-sunken' },
  queued: { icon: Hourglass, footer: 'border-t-2 border-line' },
  preparing: { icon: CookingPot, footer: 'bg-sunken' },
  ready: { icon: Check, footer: 'bg-seated text-on-seated' },
};

const tableNumber = (chunks: ReactNode) => (
  <span className="text-[2.16em] leading-none font-bold">{chunks}</span>
);

function ageOf(minutes: number) {
  if (minutes >= 20) return 'late';
  return minutes >= 10 ? 'slow' : 'fresh';
}

interface TicketCardProps {
  /** A state of null means served. */
  ticket: Omit<KitchenTicket, 'state'> & { state: TicketState | null };
  /** The language of the dish names and notes. */
  dishLocale: string;
  onAdvance: (timeStamp: number) => void;
}

export function TicketCard({ ticket, dishLocale, onAdvance }: TicketCardProps) {
  const t = useTranslations('Kitchen');
  const locale = useLocale();
  const contentId = useId();
  const age = ageOf(ticket.ageMinutes);
  const { icon: StateIcon, footer } = states[ticket.state ?? 'served'];
  const lang = locale === dishLocale ? undefined : dishLocale;

  return (
    <li
      data-ticket={ticket.id}
      className={cn(
        'relative w-full shrink-0 text-[1.5rem] leading-tight font-stretch-[78%] md:w-[calc((100vw-3rem)/2)] lg:w-[calc((100vw-4rem)/3)] xl:w-[calc((100vw-5rem)/3)] xl:text-[1.75rem] min-[120rem]:w-[calc((100vw-6rem)/4)] min-[120rem]:text-[2.125rem]',
        ticket.state &&
          'transition-[scale] duration-[120ms] has-[>button:active]:scale-[0.98]',
      )}
    >
      <div
        id={contentId}
        data-surface
        className="overflow-hidden rounded-md bg-surface text-ink"
      >
        <div
          className={cn(
            'flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-2',
            ages[age],
          )}
        >
          <div className="flex flex-wrap items-baseline gap-x-4">
            <span className="text-[0.765em] font-semibold whitespace-nowrap">
              {t.rich('table', {
                table: ticket.table,
                big: tableNumber,
              })}
            </span>
            <span className="text-[0.765em] font-semibold whitespace-nowrap">
              {t('round', { round: ticket.round })}
            </span>
          </div>
          <div className="ml-auto text-right font-bold tabular-nums">
            <span className="block whitespace-nowrap">
              {t('age', { minutes: ticket.ageMinutes })}
            </span>
            {age !== 'fresh' && (
              <span className="block text-[0.765em]">{t(age)}</span>
            )}
          </div>
        </div>

        <ul
          className={cn(
            'flex flex-col gap-3 p-4',
            !ticket.state && 'bg-sunken',
          )}
        >
          {ticket.items.map((item) => (
            <li key={item.name} className="flex gap-3">
              <span className="w-[1.4em] shrink-0 font-bold tabular-nums">
                {item.quantity}×
              </span>
              <div className="min-w-0 flex-1">
                <p lang={lang} className="font-semibold break-words">
                  {item.name}
                </p>
                {item.note &&
                  (item.isAllergy ? (
                    <div className="mt-2 overflow-hidden rounded-sm border-4 border-danger bg-accent-soft">
                      <p className="flex items-center gap-2 bg-danger px-2 py-1 text-[0.765em] font-bold text-on-danger">
                        <TriangleAlert
                          aria-hidden
                          className="size-[1.2em] shrink-0"
                        />
                        {t('allergy')}
                      </p>
                      <p
                        lang={lang}
                        className="px-2 py-1 text-[0.882em] font-bold break-words"
                      >
                        {item.note}
                      </p>
                    </div>
                  ) : (
                    <p className="mt-2 flex gap-2 rounded-sm bg-accent-soft px-2 py-1.5 text-[0.765em] font-semibold">
                      <NotebookPen
                        aria-hidden
                        className="mt-[0.05em] size-[1.1em] shrink-0"
                      />
                      <span className="sr-only">{t('note')}</span>
                      <span lang={lang} className="min-w-0 break-words">
                        {item.note}
                      </span>
                    </p>
                  ))}
              </div>
            </li>
          ))}
        </ul>

        <div
          className={cn(
            'flex min-h-18 flex-wrap items-center justify-between gap-x-4 px-4 py-2',
            footer,
          )}
        >
          <span className="flex items-center gap-2 text-[0.765em] font-semibold">
            <StateIcon aria-hidden className="size-[1.2em] shrink-0" />
            {t(`state.${ticket.state ?? 'served'}`)}
          </span>
          {ticket.state && (
            <span className="ml-auto flex items-center gap-2 text-[0.882em] font-bold">
              {t(`next.${ticket.state}`)}
              <ArrowRight aria-hidden className="size-[1.2em] shrink-0" />
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        className="absolute inset-0 rounded-md aria-disabled:cursor-default"
        // Not the disabled attribute, which would drop the keyboard focus
        aria-disabled={!ticket.state || undefined}
        aria-label={t(`advance.${ticket.state ?? 'served'}`, {
          table: ticket.table,
          round: ticket.round,
        })}
        aria-describedby={contentId}
        onClick={(event) => onAdvance(event.timeStamp)}
      />
    </li>
  );
}
