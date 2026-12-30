import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ReportsScreen } from '@/features/owner/reports/reports-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Owner.pages');
  return { title: t('reports') };
}

export default function ReportsPage() {
  return <ReportsScreen />;
}
