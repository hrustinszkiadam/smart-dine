'use client';

import {
  type AuditEntry,
  type AuditQuery,
  type Locale,
  settingsActions,
  translate,
  type Translated,
} from '@smartdine/contracts';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { api } from '@/lib/api/browser';
import { listHistory } from '@/lib/api/generated';
import { useQueryChoice } from '@/lib/use-query-choice';
import { formatMoney } from '@/lib/money';
import { useOwner } from '../owner-context';
import { useRestaurant } from '../owner-data';
import { Loaded, PageTitle } from '../parts';

const filters = ['all', 'settings', 'service'] as const;

export function HistoryScreen() {
  const t = useTranslations('Owner.history');
  const restaurant = useRestaurant();
  const [filter, setFilter] = useQueryChoice('about', filters, 'all');
  return (
    <>
      <PageTitle title={t('title')} text={t('text')}>
        <SegmentedControl
          label={t('about')}
          value={filter}
          onValueChange={setFilter}
          options={filters.map((value) => ({
            value,
            label: t(`filters.${value}`),
          }))}
          className="max-sm:w-full"
        />
      </PageTitle>
      <Loaded query={restaurant}>
        {({ timeZone, currency }) => (
          <Entries
            about={filter === 'all' ? undefined : filter}
            timeZone={timeZone}
            currency={currency}
          />
        )}
      </Loaded>
    </>
  );
}

type Currency = 'HUF' | 'EUR';

function Entries({
  about,
  timeZone,
  currency,
}: {
  about: AuditQuery['about'];
  timeZone: string;
  currency: Currency;
}) {
  const t = useTranslations('Owner');
  const { restaurantId, ask } = useOwner();
  const history = useInfiniteQuery({
    queryKey: ['owner', restaurantId, 'history', about],
    queryFn: ({ pageParam: cursor, signal }) =>
      ask(
        listHistory({
          client: api,
          path: { restaurantId },
          query: { about, cursor },
          signal,
        }),
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ nextCursor }) => nextCursor ?? undefined,
  });

  return (
    <Loaded query={history}>
      {({ pages }) => {
        const entries = pages.flatMap(({ items }) => items);
        if (entries.length === 0) {
          return <p className="mt-8">{t('history.empty')}</p>;
        }
        return (
          <>
            <ol className="mt-8 divide-y divide-line border-y border-line">
              {entries.map((entry) => (
                <Entry
                  key={entry.id}
                  entry={entry}
                  timeZone={timeZone}
                  currency={currency}
                />
              ))}
            </ol>
            {history.isFetchNextPageError && (
              <Notice tone="danger" role="alert" className="mt-4">
                {t('loadingFailed')}
              </Notice>
            )}
            {history.hasNextPage && (
              <Button
                variant="secondary"
                className="mt-6"
                isLoading={history.isFetchingNextPage}
                onClick={() => history.fetchNextPage()}
              >
                {t('history.more')}
              </Button>
            )}
          </>
        );
      }}
    </Loaded>
  );
}

const nameIn = (name: string | Translated | undefined, locale: Locale) =>
  typeof name === 'object' ? translate(name, locale).text : (name ?? '');

function Entry({
  entry: { action, createdAt, employee, account, table, details },
  timeZone,
  currency,
}: {
  entry: AuditEntry;
  timeZone: string;
  currency: Currency;
}) {
  const t = useTranslations('Owner.history');
  const format = useFormatter();
  const locale = useLocale();
  const money = (amount: number) =>
    formatMoney({ amount, currency: details.currency ?? currency }, locale);
  const isSetting = settingsActions.some((setting) => setting === action);
  const isPlatform = action.startsWith('restaurant.');
  const who = isPlatform
    ? 'SmartDine'
    : // An owner can change settings on a device that somebody else has unlocked
      ((isSetting ? account : (employee ?? account)) ?? t('formerAccount'));

  return (
    <li className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <time
        dateTime={createdAt}
        className="type-small text-on-bg-muted tabular-nums sm:pt-0.5"
      >
        {format.dateTime(new Date(createdAt), {
          dateStyle: 'medium',
          timeStyle: 'short',
          hourCycle: 'h23',
          timeZone,
        })}
      </time>
      <div className="wrap-anywhere">
        <p>
          {t(`actions.${action}`, {
            // The first entries were recorded without a name
            name: nameIn(details.name, locale) || t('someone'),
            previousName: nameIn(details.previousName, locale),
            table: table ?? '–',
            count: details.partySize ?? 0,
            total: details.total === undefined ? '' : money(details.total),
            paidWith: details.paidWith ?? 'other',
            status: details.to ?? 'other',
            role: details.role ?? 'other',
            date: details.date
              ? format.dateTime(new Date(`${details.date}T12:00Z`), {
                  dateStyle: 'long',
                  timeZone: 'UTC',
                })
              : '',
          })}
        </p>
        <Details details={details} money={money} />
        <p
          translate={isPlatform ? 'no' : undefined}
          className="type-small text-on-bg-muted"
        >
          {who}
        </p>
      </div>
    </li>
  );
}

function Details({
  details: { fields = [], before, after, added, changed, removed },
  money,
}: {
  details: AuditEntry['details'];
  money: (amount: number) => string;
}) {
  const t = useTranslations('Owner.history');
  const locale = useLocale();
  const isPrice = before?.price !== undefined && after?.price !== undefined;
  const isRenamed = before?.name && after?.name;
  const others = fields.filter(
    (field) => !['price', 'name', 'isAvailable'].includes(field),
  ) as ('description' | 'allergens' | 'photo')[];
  const lines = [
    isPrice &&
      t('price', { before: money(before.price!), after: money(after.price!) }),
    isRenamed && t('formerName', { name: nameIn(before.name, locale) }),
    after?.isAvailable !== undefined &&
      t(after.isAvailable ? 'availableAgain' : 'soldOut'),
    ...others.map((field) => t(`fields.${field}`)),
    added?.length && t('tablesAdded', { labels: added.join(', ') }),
    changed?.length && t('tablesChanged', { labels: changed.join(', ') }),
    removed?.length && t('tablesRemoved', { labels: removed.join(', ') }),
  ].filter((line) => typeof line === 'string');
  return (
    lines.length > 0 && (
      <ul className="tabular-nums">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    )
  );
}
