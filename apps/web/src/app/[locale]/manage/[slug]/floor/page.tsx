import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { FloorScreen } from '@/features/floor/floor-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Manage');
  return { title: t('floor') };
}

export default function FloorPage() {
  return <FloorScreen />;
}
