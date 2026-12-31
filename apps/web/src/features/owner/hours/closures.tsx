import {
  type ClosureInput,
  type Restaurant,
  translate,
} from '@smartdine/contracts';
import { X } from 'lucide-react';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { type SubmitEvent, useState } from 'react';
import { Button, IconButton } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Field, Input } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { api } from '@/lib/api/browser';
import { addClosure, removeClosure } from '@/lib/api/generated';
import { focusSoon } from '@/lib/focus-soon';
import { ownerProblem, useOwnerChange } from '../owner-data';
import {
  draftOf,
  focusFirstError,
  lacks,
  Problem,
  textOf,
  TranslatedFields,
} from '../parts';

export function Closures({ restaurant }: { restaurant: Restaurant }) {
  const t = useTranslations('Owner.hours');
  const common = useTranslations('Owner');
  const problems = useTranslations('Owner.problems');
  const format = useFormatter();
  const locale = useLocale();
  const { closures, defaultLocale: mainLocale, timeZone } = restaurant;
  const today = Temporal.Now.plainDateISO(timeZone).toString();
  const [date, setDate] = useState('');
  const [reason, setReason] = useState(draftOf);
  const [wasSent, setWasSent] = useState(false);

  const adding = useOwnerChange((body: ClosureInput, path) =>
    addClosure({ client: api, path, body }),
  );
  const removing = useOwnerChange((day: string, path) =>
    removeClosure({ client: api, path: { ...path, date: day } }),
  );
  const isDateWrong = !date || date < today;
  const isReasonWrong = lacks(reason, mainLocale);

  const submit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (adding.isPending) return;
    setWasSent(true);
    if (isDateWrong || isReasonWrong) {
      return focusFirstError(event.currentTarget);
    }
    adding.mutate(
      { date, reason: textOf(reason) },
      {
        onSuccess: () => {
          setDate('');
          setReason(draftOf());
          setWasSent(false);
        },
      },
    );
  };

  return (
    <section aria-labelledby="closures" className="flex flex-col gap-4">
      <h2 id="closures" tabIndex={-1} className="type-title">
        {t('closures')}
      </h2>
      {closures.length === 0 ? (
        <p className="text-on-bg-muted">{t('noClosures')}</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {closures.map((closure) => {
            const day = format.dateTime(new Date(`${closure.date}T12:00Z`), {
              dateStyle: 'full',
              timeZone: 'UTC',
            });
            const why = closure.reason && translate(closure.reason, locale);
            return (
              <li
                key={closure.date}
                className="flex items-center justify-between gap-4 py-2"
              >
                <div className="min-w-0 wrap-anywhere">
                  <span className="first-letter:uppercase">{day}</span>
                  {why && (
                    <p
                      lang={why.locale}
                      className="type-small text-on-bg-muted"
                    >
                      {why.text}
                    </p>
                  )}
                </div>
                <ConfirmDialog
                  trigger={
                    <IconButton label={t('reopen', { day })}>
                      <X aria-hidden size={20} strokeWidth={1.75} />
                    </IconButton>
                  }
                  title={t('reopenTitle')}
                  description={t('reopenText', { day })}
                  confirmLabel={t('reopenConfirm')}
                  keepLabel={t('stayClosed')}
                  failedText={(error) => problems(ownerProblem(error))}
                  onConfirm={() => removing.mutateAsync(closure.date)}
                  onDone={() => focusSoon('closures')}
                />
              </li>
            );
          })}
        </ul>
      )}
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <Field
          label={t('date')}
          error={wasSent && isDateWrong ? t('dateWrong') : undefined}
        >
          <Input
            type="date"
            name="date"
            autoComplete="off"
            min={today}
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="max-w-56"
          />
        </Field>
        <TranslatedFields
          label={t('reason')}
          value={reason}
          onChange={setReason}
          mainLocale={mainLocale}
          error={
            wasSent && isReasonWrong ? common('alsoMainLanguage') : undefined
          }
          maxLength={120}
        />
        <Problem error={adding.error} />
        <output>
          {adding.data && (
            <Notice tone={adding.data.reservations > 0 ? 'warning' : 'success'}>
              {t('closureAdded', { count: adding.data.reservations })}
            </Notice>
          )}
        </output>
        <Button
          type="submit"
          variant="secondary"
          isLoading={adding.isPending}
          className="self-start"
        >
          {t('close')}
        </Button>
      </form>
    </section>
  );
}
