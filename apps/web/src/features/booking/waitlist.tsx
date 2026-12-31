import type { Slot } from '@smartdine/contracts';
import { useMutation } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Select } from '@/components/ui/select';
import { ApiError } from '@/lib/api/api-error';
import { answerOf, api } from '@/lib/api/browser';
import { ensureUser } from '@/lib/api/session';
import { joinWaitlist } from '@/lib/api/generated';
import { DetailsForm } from './lazy-details-form';
import type { GuestDetails } from './types';

interface WaitlistProps {
  restaurantId: string;
  date: string;
  /** The date in words. */
  day: string;
  partySize: number;
  slots: readonly Slot[];
  details: GuestDetails;
  onDetailsChange: (details: GuestDetails) => void;
  formatTime: (time: string) => string;
}

export function Waitlist({
  restaurantId,
  date,
  day,
  partySize,
  slots,
  details,
  onDetailsChange,
  formatTime,
}: WaitlistProps) {
  const t = useTranslations('Booking.waitlist');
  const locale = useLocale();
  const formId = useId();
  const [from, setFrom] = useState(slots[0]!.startsAt);
  const [until, setUntil] = useState(slots.at(-1)!.startsAt);
  const joining = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      await ensureUser();
      return answerOf(
        joinWaitlist({
          client: api,
          path: { id: restaurantId },
          body: { date, from, until, partySize, locale, details },
        }),
      );
    },
  });
  const times = slots.map(({ startsAt, time }) => (
    <option key={startsAt} value={startsAt}>
      {formatTime(time)}
    </option>
  ));

  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <p className="text-muted">{t('hint')}</p>
      <Dialog
        trigger={
          <Button variant="quiet" className="-mx-2 px-2 underline">
            {t('open')}
          </Button>
        }
        onOpenChange={() => joining.reset()}
        title={t(joining.isSuccess ? 'joined.title' : 'title')}
        description={
          joining.isSuccess ? undefined : t('text', { count: partySize, day })
        }
        closeLabel={t('close')}
      >
        <output className="empty:absolute">
          {joining.isSuccess && t('joined.text', { email: details.email })}
        </output>
        {!joining.isSuccess && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('from')}>
                <Select
                  value={from}
                  onChange={({ target: { value } }) => {
                    setFrom(value);
                    if (value > until) setUntil(value);
                  }}
                >
                  {times}
                </Select>
              </Field>
              <Field label={t('until')}>
                <Select
                  value={until}
                  onChange={({ target: { value } }) => {
                    setUntil(value);
                    if (value < from) setFrom(value);
                  }}
                >
                  {times}
                </Select>
              </Field>
            </div>
            <DetailsForm
              id={formId}
              value={details}
              onChange={onDetailsChange}
              onSubmit={() => joining.mutate()}
            />
            {joining.isError && (
              <Notice tone="danger" role="alert">
                {t(`problem.${problemOf(joining.error)}`)}
              </Notice>
            )}
            <Button
              type="submit"
              form={formId}
              size="lg"
              isLoading={joining.isPending}
            >
              {t('join')}
            </Button>
          </>
        )}
      </Dialog>
    </div>
  );
}

function problemOf(error: Error) {
  const code = error instanceof ApiError ? error.code : undefined;
  if (code === 'ALREADY_WAITING') return 'already';
  if (code === 'NOT_BOOKABLE') return 'notBookable';
  return code === 'RATE_LIMITED' ? 'rateLimited' : 'failed';
}
