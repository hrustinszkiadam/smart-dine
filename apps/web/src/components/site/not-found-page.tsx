'use client';

import { type Messages, NextIntlClientProvider } from 'next-intl';
import type { Locale } from '@smartdine/contracts';
import { NotFoundMessage } from './not-found-message';
import { SiteFooter } from './site-footer';
import { SiteHeader } from './site-header';
import { contentId, SkipLink } from './skip-link';
import { siteLinks } from './site-links';

/** For addresses outside every layout, where the server knows no locale to translate with. */
export function NotFoundPage({
  locale,
  messages,
}: {
  locale: Locale;
  messages: Pick<Messages, 'NotFound' | 'Preferences' | 'SignIn' | 'Site'>;
}) {
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      <div className="flex min-h-dvh flex-col">
        <SkipLink />
        <SiteHeader links={siteLinks} />
        <div
          id={contentId}
          tabIndex={-1}
          className="flex flex-1 flex-col outline-none"
        >
          <NotFoundMessage />
        </div>
        <SiteFooter links={siteLinks} />
      </div>
    </NextIntlClientProvider>
  );
}
