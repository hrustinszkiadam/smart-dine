import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function DesignLayout({
  children,
}: LayoutProps<'/[locale]/design'>) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return <NextIntlClientProvider>{children}</NextIntlClientProvider>;
}
