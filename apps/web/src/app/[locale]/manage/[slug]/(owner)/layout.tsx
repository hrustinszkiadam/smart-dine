import { NextIntlClientProvider } from 'next-intl';
import { getMessages } from 'next-intl/server';
import { Suspense } from 'react';
import { OwnerGate } from '@/features/owner/owner-gate';
import { StaffLoading } from '@/features/staff/member-gate';

async function getOwnerMessages() {
  const messages = await getMessages();
  return {
    Allergens: messages.Allergens,
    FloorPlan: messages.FloorPlan,
    Manage: messages.Manage,
    Owner: messages.Owner,
    SignIn: messages.SignIn,
    Site: messages.Site,
  };
}

export default async function OwnerLayout({
  children,
}: LayoutProps<'/[locale]/manage/[slug]'>) {
  return (
    <NextIntlClientProvider messages={await getOwnerMessages()}>
      <Suspense fallback={<StaffLoading />}>
        <OwnerGate>{children}</OwnerGate>
      </Suspense>
    </NextIntlClientProvider>
  );
}
