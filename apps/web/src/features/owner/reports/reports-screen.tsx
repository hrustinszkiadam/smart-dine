'use client';

import type { Report } from '@smartdine/contracts';
import { keepPreviousData } from '@tanstack/react-query';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { api } from '@/lib/api/browser';
import { getReport } from '@/lib/api/generated';
import { cn } from '@/lib/cn';
import { useQueryChoice } from '@/lib/use-query-choice';
import { formatMoney } from '@/lib/money';
import { useOwner } from '../owner-context';
import { useOwnerQuery, useRestaurant } from '../owner-data';
import { Loaded, PageTitle } from '../parts';
import { BarChart } from './bar-chart';
import { BusyHours } from './busy-hours';
import { barsOf } from './report-bars';

const periods = ['7', '30', '90', '365'] as const;

export function ReportsScreen() {
  const t = useTranslations('Owner.reports');
  const restaurant = useRestaurant();
  const [days, setDays] = useQueryChoice('days', periods, '30');
  return (
    <>
      <PageTitle title={t('title')}>
        <SegmentedControl
          label={t('period')}
          value={days}
          onValueChange={setDays}
          options={periods.map((value) => ({
            value,
            label: t('lastDays', { count: Number(value) }),
          }))}
          className="max-sm:w-full"
        />
      </PageTitle>
      <Loaded query={restaurant}>
        {({ timeZone }) => <PeriodReport timeZone={timeZone} days={days} />}
      </Loaded>
    </>
  );
}

function PeriodReport({ timeZone, days }: { timeZone: string; days: string }) {
  const { restaurantId } = useOwner();
  const today = Temporal.Now.plainDateISO(timeZone);
  const query = {
    from: today.subtract({ days: Number(days) - 1 }).toString(),
    until: today.toString(),
  };
  const report = useOwnerQuery(
    ['report', query],
    (signal) =>
      getReport({ client: api, path: { restaurantId }, query, signal }),
    { placeholderData: keepPreviousData },
  );
  return (
    <Loaded query={report}>
      {(loaded) => (
        <div
          aria-busy={report.isPlaceholderData}
          className={cn(
            'mt-8 flex flex-col gap-12 transition-opacity duration-200',
            report.isPlaceholderData && 'opacity-50',
          )}
        >
          <Figures report={loaded} />
          {loaded.visits + loaded.noShows + loaded.bills > 0 && (
            <Charts report={loaded} />
          )}
        </div>
      )}
    </Loaded>
  );
}

function Figures({ report }: { report: Report }) {
  const t = useTranslations('Owner.reports');
  const format = useFormatter();
  const locale = useLocale();
  const { guests, visits, noShows, dueReservations, revenue, bills } = report;
  const figures = [
    {
      name: t('guests'),
      value: format.number(guests),
      note: t('visits', { count: visits }),
    },
    {
      name: t('revenue'),
      value: formatMoney(revenue, locale),
      note:
        bills > 0
          ? t('perBill', {
              count: bills,
              average: formatMoney(
                {
                  amount: Math.round(revenue.amount / bills),
                  currency: revenue.currency,
                },
                locale,
              ),
            })
          : t('noBills'),
    },
    {
      name: t('noShows'),
      value:
        dueReservations > 0
          ? format.number(noShows / dueReservations, {
              style: 'percent',
              maximumFractionDigits: 1,
            })
          : '–',
      note: t('noShowsOf', { count: noShows, due: dueReservations }),
    },
  ];
  return (
    <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
      {figures.map(({ name, value, note }) => (
        <div key={name} className="border-t-2 border-ink pt-3">
          <dt className="font-semibold">{name}</dt>
          <dd className="mt-1 type-heading tabular-nums">{value}</dd>
          <dd className="mt-1 type-small text-on-bg-muted tabular-nums">
            {note}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const at = (date: string) => new Date(`${date}T12:00Z`);

function Charts({ report }: { report: Report }) {
  const t = useTranslations('Owner.reports');
  const format = useFormatter();
  const locale = useLocale();
  const { currency } = report.revenue;
  const bars = barsOf(report.days);
  const isDaily = report.days.length <= 31;
  const isMonthly = report.days.length > 92;

  const labeled = (valueOf: (bar: (typeof bars)[number]) => number) =>
    bars.map((bar) => ({
      key: bar.from,
      value: valueOf(bar),
      shortLabel: format.dateTime(at(bar.from), {
        month: 'short',
        ...(!isMonthly && { day: 'numeric' }),
        timeZone: 'UTC',
      }),
      label: isDaily
        ? format.dateTime(at(bar.from), {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          })
        : format.dateTimeRange(at(bar.from), at(bar.until), {
            month: 'short',
            day: 'numeric',
            year: isMonthly ? 'numeric' : undefined,
            timeZone: 'UTC',
          }),
    }));

  return (
    <>
      <div className="grid gap-12 lg:grid-cols-2">
        <BarChart
          title={t('guests')}
          empty={t('noGuestsYet')}
          bars={labeled(({ guests }) => guests)}
          format={(value) => format.number(value)}
        />
        <BarChart
          title={t('revenue')}
          empty={t('noRevenueYet')}
          bars={labeled(({ revenue }) => revenue)}
          format={(amount) => formatMoney({ amount, currency }, locale)}
        />
      </div>
      <BusyHours report={report} />
      <p className="max-w-[65ch] type-small text-on-bg-muted">{t('note')}</p>
    </>
  );
}
