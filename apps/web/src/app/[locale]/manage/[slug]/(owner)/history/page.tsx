import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { HistoryScreen } from '@/features/owner/history/history-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Owner.pages');
  return { title: t('history') };
}

export default function HistoryPage() {
  return <HistoryScreen />;
}
