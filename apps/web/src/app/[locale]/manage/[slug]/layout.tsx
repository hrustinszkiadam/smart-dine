import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { Suspense } from 'react';
import { StaffGate, StaffLoading } from '@/features/staff/staff-gate';
import { QueryProvider } from '@/lib/api/query-provider';

export const metadata: Metadata = { robots: { index: false } };

async function getStaffMessages() {
  const { Cashier, Floor, FloorPlan, Kitchen, Manage, Orders, SignIn } =
    await getMessages();
  return { Cashier, Floor, FloorPlan, Kitchen, Manage, Orders, SignIn };
}

export default async function ManageLayout({
  children,
}: LayoutProps<'/[locale]/manage/[slug]'>) {
  return (
    <NextIntlClientProvider messages={await getStaffMessages()}>
      <QueryProvider>
        <Suspense fallback={<StaffLoading />}>
          <StaffGate>{children}</StaffGate>
        </Suspense>
      </QueryProvider>
    </NextIntlClientProvider>
  );
}
