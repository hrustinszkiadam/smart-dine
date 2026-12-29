import type { Locale } from '@smartdine/contracts';
import { useLocale } from 'next-intl';

export function Localized({
  text,
  className,
}: {
  text: Record<Locale, string>;
  className?: string;
}) {
  return <span className={className}>{text[useLocale()]}</span>;
}
