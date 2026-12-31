import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { Suspense } from 'react';
import { StaffLoading } from '@/features/staff/member-gate';
import { StaffGate } from '@/features/staff/staff-gate';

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
    Site: messages.Site,
    TableCode: messages.TableCode,
  };
}

export default async function ServiceLayout({
  children,
}: LayoutProps<'/[locale]/manage/[slug]'>) {
  return (
    <NextIntlClientProvider messages={await getStaffMessages()}>
      <Suspense fallback={<StaffLoading />}>
        <StaffGate>{children}</StaffGate>
      </Suspense>
    </NextIntlClientProvider>
  );
}
