import type { Locale, Translated } from '@smartdine/contracts';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Notice } from '@/components/ui/notice';
import { Skeleton } from '@/components/ui/skeleton';
import { ownerProblem } from './owner-data';

export function PageTitle({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  /** Buttons for the whole page. */
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="type-heading">{title}</h1>
        {text && <p className="mt-2 max-w-[65ch] text-on-bg-muted">{text}</p>}
      </div>
      {children}
    </div>
  );
}

interface LoadedProps<Data> {
  query: {
    data: Data | undefined;
    isPending: boolean;
    isFetching: boolean;
    refetch: () => unknown;
  };
  children: (data: Data) => ReactNode;
}

/** Shows what was loaded, or why it wasn't. */
export function Loaded<Data>({ query, children }: LoadedProps<Data>) {
  const t = useTranslations('Owner');
  if (query.isPending) {
    return (
      <div className="mt-8 flex flex-col gap-4">
        <output className="sr-only">{t('loading')}</output>
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
        <Skeleton className="h-12" />
      </div>
    );
  }
  if (query.data === undefined) {
    return (
      <Notice
        tone="danger"
        role="alert"
        className="mt-8"
        action={
          <Button
            variant="secondary"
            isLoading={query.isFetching}
            onClick={() => query.refetch()}
          >
            {t('retry')}
          </Button>
        }
      >
        {t('loadingFailed')}
      </Notice>
    );
  }
  return children(query.data);
}

export function Problem({ error }: { error: Error | null }) {
  const t = useTranslations('Owner.problems');
  return (
    error && (
      <Notice tone="danger" role="alert">
        {t(ownerProblem(error))}
      </Notice>
    )
  );
}

export type Draft = Record<Locale, string>;
export const draftOf = (text?: Translated | null): Draft => ({
  en: text?.en ?? '',
  hu: text?.hu ?? '',
});

/** Null when nothing is filled in. */
export function textOf(draft: Draft): Translated | null {
  const en = draft.en.trim() || undefined;
  const hu = draft.hu.trim() || undefined;
  return en || hu ? { en, hu } : null;
}

export const lacks = (draft: Draft, locale: Locale) =>
  textOf(draft) !== null && !draft[locale].trim();

/** One input for each language, the restaurant's main one first. */
export function TranslatedFields({
  label,
  value,
  onChange,
  mainLocale,
  isRequired = false,
  error,
  maxLength,
  isLong = false,
}: {
  label: string;
  value: Draft;
  onChange: (value: Draft) => void;
  mainLocale: Locale;
  isRequired?: boolean;
  /** About the main language. The other one may always stay empty. */
  error?: string;
  maxLength: number;
  isLong?: boolean;
}) {
  const t = useTranslations('Owner.languages');
  const Control = isLong ? Textarea : Input;
  const inOrder: Locale[] = mainLocale === 'en' ? ['en', 'hu'] : ['hu', 'en'];
  return inOrder.map((locale) => {
    const isMain = locale === mainLocale;
    return (
      <Field
        key={locale}
        label={t(
          isMain && isRequired ? locale : (`${locale}Optional` as const),
          {
            field: label,
          },
        )}
        error={isMain ? error : undefined}
      >
        <Control
          lang={locale}
          value={value[locale]}
          maxLength={maxLength}
          onChange={(event: { target: { value: string } }) =>
            onChange({ ...value, [locale]: event.target.value })
          }
        />
      </Field>
    );
  });
}
