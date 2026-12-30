import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { KitchenScreen } from '@/features/kitchen/kitchen-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Manage');
  return { title: t('kitchen') };
}

export default function KitchenPage() {
  return <KitchenScreen />;
}
