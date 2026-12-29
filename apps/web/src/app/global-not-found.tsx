import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { getPathname } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';
import { themeScript } from '@/lib/theme/theme';
import { archivo } from './fonts';
import './globals.css';

export const instant = false;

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
  const t = await getTranslations({ locale, namespace: 'NotFound' });

  return (
    <html lang={locale} className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <main className="mx-auto max-w-xl space-y-4 p-6">
          <h1 className="type-heading">{t('title')}</h1>
          <p>{t('description')}</p>
          <Link href={getPathname({ href: '/', locale })} className="underline">
            {t('home')}
          </Link>
        </main>
      </body>
    </html>
  );
}
