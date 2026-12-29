import { defaultLocale, locales, type Locale } from '@smartdine/contracts';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { getPathname } from '@/i18n/navigation';

const openGraphLocales: Record<Locale, string> = { en: 'en_US', hu: 'hu_HU' };

export const shareImageSize = { width: 1200, height: 630 };

function siteUrl() {
  const { APP_URL, VERCEL_BRANCH_URL, VERCEL_ENV } = process.env;
  if (APP_URL) return APP_URL;
  if (VERCEL_ENV === 'production') throw new Error('APP_URL is not set');
  return VERCEL_BRANCH_URL
    ? `https://${VERCEL_BRANCH_URL}`
    : 'http://localhost:3000';
}

/** The full address of a file in `public`, or of anything else without a language. */
export function assetUrl(path: string) {
  return new URL(path, siteUrl()).href;
}

/** The full address of a page. The path has no language prefix. */
export function pageUrl(path: string, locale: Locale) {
  return assetUrl(getPathname({ href: path, locale }));
}

export function languagesOf(path: string) {
  return {
    ...Object.fromEntries(
      locales.map((language) => [language, pageUrl(path, language)]),
    ),
    'x-default': pageUrl(path, defaultLocale),
  };
}

export function alternatesOf(path: string, locale: Locale) {
  return { canonical: pageUrl(path, locale), languages: languagesOf(path) };
}

export async function pageMetadata({
  path,
  title,
  description,
  image,
}: {
  path: string;
  title: string | { absolute: string };
  description: string;
  /** The site's own image when left out. */
  image?: { path: string; alt: string };
}): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations('Metadata');
  const { path: imagePath, alt } = image ?? {
    path: '/share-image',
    alt: t('title'),
  };
  return {
    title,
    description,
    alternates: alternatesOf(path, locale),
    openGraph: {
      type: 'website',
      siteName: 'SmartDine',
      title: typeof title === 'string' ? title : title.absolute,
      description,
      url: pageUrl(path, locale),
      locale: openGraphLocales[locale],
      alternateLocale: locales
        .filter((other) => other !== locale)
        .map((other) => openGraphLocales[other]),
      images: [
        {
          url: pageUrl(imagePath, locale),
          alt,
          type: 'image/png',
          ...shareImageSize,
        },
      ],
    },
    twitter: { card: 'summary_large_image' },
  };
}
