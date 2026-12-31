import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import * as rootParams from 'next/root-params';
import { hasLocale, NextIntlClientProvider } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { routing } from '@/i18n/routing';
import { isProduction } from '@/lib/deployment';
import { themeColor } from '@/lib/theme/theme-color';
import { ThemeSync } from '@/lib/theme/theme-sync';
import { themeScript } from '@/lib/theme/theme';
import { archivo } from '../fonts';
import '../globals.css';

/** What client components on public pages use. The rest would only make every page larger. */
async function getClientMessages() {
  const { Error, FloorPlan, OpenState, Preferences, SignIn, Site } =
    await getMessages();
  return { Error, FloorPlan, OpenState, Preferences, SignIn, Site };
}

export const viewport: Viewport = { themeColor };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Metadata');
  return {
    title: { default: t('title'), template: t('template') },
    description: t('description'),
    ...(!isProduction() && { robots: { index: false, follow: false } }),
  };
}

export default async function RootLayout({
  children,
}: LayoutProps<'/[locale]'>) {
  const locale = await rootParams.locale();
  if (!hasLocale(routing.locales, locale)) notFound();

  return (
    <html lang={locale} className={archivo.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <ThemeSync />
        <NextIntlClientProvider messages={await getClientMessages()}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
