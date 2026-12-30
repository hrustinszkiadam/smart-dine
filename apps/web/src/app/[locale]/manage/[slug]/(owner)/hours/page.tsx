import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { HoursScreen } from '@/features/owner/hours/hours-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Owner.pages');
  return { title: t('hours') };
}

export default function HoursPage() {
  return <HoursScreen />;
}
