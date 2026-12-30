import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TablesScreen } from '@/features/owner/tables/tables-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Owner.pages');
  return { title: t('tables') };
}

export default function TablesPage() {
  return <TablesScreen />;
}
