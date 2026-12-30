import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { StaffScreen } from '@/features/owner/staff/staff-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Owner.pages');
  return { title: t('staff') };
}

export default function StaffPage() {
  return <StaffScreen />;
}
