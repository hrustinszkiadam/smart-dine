import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MenuScreen } from '@/features/owner/menu/menu-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Owner.pages');
  return { title: t('menu') };
}

export default function MenuPage() {
  return <MenuScreen />;
}
