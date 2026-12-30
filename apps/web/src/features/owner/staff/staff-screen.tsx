'use client';

import { useTranslations } from 'next-intl';
import { PageTitle } from '../parts';
import { Accounts } from './accounts';
import { Employees } from './employees';

export function StaffScreen() {
  const t = useTranslations('Owner.staff');
  return (
    <>
      <PageTitle title={t('title')} />
      <div className="mt-8 grid gap-12 lg:grid-cols-2">
        <Employees />
        <Accounts />
      </div>
    </>
  );
}
