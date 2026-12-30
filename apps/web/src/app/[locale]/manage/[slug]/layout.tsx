import type { Metadata } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { Suspense } from 'react';
import { StaffGate, StaffLoading } from '@/features/staff/staff-gate';
import { QueryProvider } from '@/lib/api/query-provider';

export const metadata: Metadata = { robots: { index: false } };

async function getStaffMessages() {
  const messages = await getMessages();
  return {
    Cashier: messages.Cashier,
    Floor: messages.Floor,
    FloorPlan: messages.FloorPlan,
    Kitchen: messages.Kitchen,
    Manage: messages.Manage,
    Orders: messages.Orders,
    SignIn: messages.SignIn,
    TableCode: messages.TableCode,
  };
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
