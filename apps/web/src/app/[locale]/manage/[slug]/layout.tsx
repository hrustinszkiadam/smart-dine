import type { Metadata } from 'next';
import { QueryProvider } from '@/lib/api/query-provider';

export const metadata: Metadata = { robots: { index: false } };

export default function ManageLayout({
  children,
}: LayoutProps<'/[locale]/manage/[slug]'>) {
  return <QueryProvider>{children}</QueryProvider>;
}
