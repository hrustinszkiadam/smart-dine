import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { NotFoundPage } from '@/components/site/not-found-page';
import { routing } from '@/i18n/routing';
import { themeColor } from '@/lib/theme/theme-color';
import { ThemeSync } from '@/lib/theme/theme-sync';
import { themeScript } from '@/lib/theme/theme';
import { archivo } from './fonts';
import './globals.css';

export const instant = false;
export const viewport: Viewport = { themeColor };

async function getLocale() {
  const requested = (await headers()).get('x-next-intl-locale');
  return hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({
    locale: await getLocale(),
    namespace: 'NotFound',
  });
  return { title: t('title') };
}

export default async function GlobalNotFound() {
  const locale = await getLocale();
  const { NotFound, Preferences, SignIn, Site } = await getMessages({ locale });

  return (
    <html lang={locale} className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeSync />
        <NotFoundPage
          locale={locale}
          messages={{ NotFound, Preferences, SignIn, Site }}
        />
      </body>
    </html>
  );
}
