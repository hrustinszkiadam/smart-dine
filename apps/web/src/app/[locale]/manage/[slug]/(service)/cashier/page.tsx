import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CashierScreen } from '@/features/cashier/cashier-screen';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Manage');
  return { title: t('cashier') };
}

export default function CashierPage() {
  return <CashierScreen />;
}
