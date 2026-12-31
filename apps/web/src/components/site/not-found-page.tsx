'use client';

import { type Messages, NextIntlClientProvider } from 'next-intl';
import type { Locale } from '@smartdine/contracts';
import { NotFoundMessage } from './not-found-message';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { siteLinks } from './site-links';

/** For addresses outside every layout, where the server knows no locale to translate with. */
export function NotFoundPage({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Pick<Messages, 'NotFound' | 'Preferences' | 'Site'>;
}) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <div className="flex min-h-dvh flex-col">
        <SiteHeader links={siteLinks} />
        <NotFoundMessage />
        <SiteFooter links={siteLinks} />
      </div>
    </NextIntlClientProvider>
  );
}
