import { defaultLocale, locales } from '@smartdine/contracts';
import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: 'as-needed',
  // pageMetadata() writes them, with the site's own address
  alternateLinks: false,
  localeCookie: {
    name: 'locale',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    secure: true,
  },
});
