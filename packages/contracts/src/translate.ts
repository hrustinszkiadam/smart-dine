import type { Locale } from './locale.js';
import type { Translated } from './translated.js';

/** The locale tells the page when a text needs its own `lang`. */
export function translate(
  value: Translated,
  locale: Locale,
): { text: string; locale: Locale } {
  const other = locale === 'en' ? 'hu' : 'en';
  const own = value[locale];
  return own
    ? { text: own, locale }
    : { text: value[other] ?? '', locale: other };
}
