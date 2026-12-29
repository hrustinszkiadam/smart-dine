'use client';

import { locales, type Locale } from '@smartdine/contracts';
import { useLocale, useTranslations } from 'next-intl';
import { useTransition } from 'react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { usePathname, useRouter } from '@/i18n/navigation';
import { setPreferenceCookie } from '@/lib/preference-cookie';

const names: Record<Locale, string> = { en: 'English', hu: 'Magyar' };

export function LanguageSwitch() {
  const t = useTranslations('Preferences');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function choose(next: Locale) {
    setPreferenceCookie('locale', next);
    const { search, hash } = window.location;
    startTransition(() => {
      router.replace(`${pathname}${search}${hash}`, {
        locale: next,
        scroll: false,
      });
    });
  }

  return (
    <SegmentedControl
      label={t('language')}
      value={locale}
      onValueChange={choose}
      disabled={isPending}
      options={locales.map((value) => ({
        value,
        label: names[value],
        lang: value,
      }))}
    />
  );
}
