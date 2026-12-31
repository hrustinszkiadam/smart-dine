'use client';

import {
  haveOverlap,
  type OpeningPeriod,
  type Restaurant,
} from '@smartdine/contracts';
import { Copy, Plus, X } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { controlStyles } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { api } from '@/lib/api/browser';
import { replaceOpeningHours } from '@/lib/api/generated';
import { cn } from '@/lib/cn';
import { weekdayName } from '@/lib/weekday';
import { focusSoon } from '@/lib/focus-soon';
import { useOwnerChange, useRestaurant } from '../owner-data';
import { Loaded, PageTitle, Problem } from '../parts';
import { useLeaveWarning } from '../use-leave-warning';
import { Closures } from './closures';

const weekdays = [1, 2, 3, 4, 5, 6, 7];

export function HoursScreen() {
  const t = useTranslations('Owner.hours');
  const restaurant = useRestaurant();
  return (
    <>
      <PageTitle title={t('title')} text={t('text')} />
      <Loaded query={restaurant}>
        {(loaded) => (
          <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <WeekEditor restaurant={loaded} />
            <Closures restaurant={loaded} />
          </div>
        )}
      </Loaded>
    </>
  );
}

function WeekEditor({ restaurant }: { restaurant: Restaurant }) {
  const t = useTranslations('Owner.hours');
  const common = useTranslations('Owner');
  const format = useFormatter();
  const [draft, setDraft] = useState<OpeningPeriod[]>();
  const periods = draft ?? restaurant.openingHours;
  const saving = useOwnerChange((openingHours: OpeningPeriod[], path) =>
    replaceOpeningHours({ client: api, path, body: { openingHours } }),
  );
  useLeaveWarning(draft !== undefined);

  const isIncomplete = periods.some(({ opens, closes }) => !opens || !closes);
  const hasOverlap = !isIncomplete && haveOverlap(periods);
  // Not the disabled attribute, which would drop the keyboard focus after saving
  const isLocked = !draft || hasOverlap || isIncomplete;
  const edit = (next: OpeningPeriod[]) => {
    saving.reset();
    setDraft(next);
  };

  return (
    <section aria-labelledby="week" className="flex flex-col gap-4">
      <h2 id="week" className="type-title">
        {t('week')}
      </h2>
      <div className="divide-y divide-line border-y border-line">
        {weekdays.map((weekday) => {
          const day = weekdayName(format, weekday);
          const own = periods.filter((period) => period.weekday === weekday);
          return (
            <fieldset
              key={weekday}
              className="grid gap-x-4 gap-y-2 py-3 max-sm:grid-cols-[1fr_auto] sm:grid-cols-[8rem_1fr_auto]"
            >
              <legend className="float-left pt-3 font-semibold first-letter:uppercase">
                {day}
              </legend>
              <div className="flex flex-col gap-2 max-sm:order-last max-sm:col-span-2">
                {own.length === 0 && (
                  <p className="py-3 text-on-bg-muted">{t('closed')}</p>
                )}
                {own.map((period, index) => {
                  const change = (changes: Partial<OpeningPeriod>) =>
                    edit(
                      periods.with(periods.indexOf(period), {
                        ...period,
                        ...changes,
                      }),
                    );
                  const time = (field: 'opens' | 'closes') => (
                    <input
                      type="time"
                      aria-label={t(field, { day, number: index + 1 })}
                      value={period[field]}
                      onChange={(event) =>
                        change({ [field]: event.target.value })
                      }
                      className={cn(controlStyles, 'h-12 w-32 tabular-nums')}
                    />
                  );
                  return (
                    <div key={index} className="flex items-center gap-2">
                      {time('opens')}
                      <span aria-hidden>–</span>
                      {time('closes')}
                      <IconButton
                        label={t('remove', { day, number: index + 1 })}
                        onClick={() => {
                          edit(periods.filter((other) => other !== period));
                          focusSoon(`add-${weekday}`);
                        }}
                      >
                        <X aria-hidden size={20} strokeWidth={1.75} />
                      </IconButton>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-start">
                <IconButton
                  id={`add-${weekday}`}
                  label={t('add', { day })}
                  onClick={() =>
                    edit([
                      ...periods,
                      own.length === 0
                        ? { weekday, opens: '12:00', closes: '22:00' }
                        : { weekday, opens: '', closes: '' },
                    ])
                  }
                >
                  <Plus aria-hidden size={20} strokeWidth={1.75} />
                </IconButton>
                <IconButton
                  label={t('copy', { day })}
                  onClick={() =>
                    edit(
                      weekdays.flatMap((other) =>
                        own.map((period) => ({ ...period, weekday: other })),
                      ),
                    )
                  }
                >
                  <Copy aria-hidden size={20} strokeWidth={1.75} />
                </IconButton>
              </div>
            </fieldset>
          );
        })}
      </div>
      <p className="type-small text-on-bg-muted">{t('nightHint')}</p>
      {hasOverlap && (
        <Notice tone="danger" role="alert">
          {t('overlap')}
        </Notice>
      )}
      <Problem error={saving.error} />
      <div className="flex flex-wrap items-center gap-4">
        <Button
          aria-disabled={isLocked || undefined}
          isLoading={saving.isPending}
          onClick={() => {
            if (isLocked) return;
            saving.mutate(periods, { onSuccess: () => setDraft(undefined) });
          }}
        >
          {t('save')}
        </Button>
        <output className="text-on-bg-muted">
          {isIncomplete
            ? t('incomplete')
            : draft
              ? common('unsaved')
              : saving.isSuccess && common('saved')}
        </output>
      </div>
    </section>
  );
}
