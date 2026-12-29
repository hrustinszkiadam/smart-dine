'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { demoRoom, demoTables } from './demo-room';
import { FloorPlan } from './floor-plan';
import { TableList } from './table-list';
import type { PlanTable } from './types';

export function FloorPlanDemo() {
  const t = useTranslations('FloorPlan.demo');

  // Guests only learn whether a table can be had
  const guest: PlanTable[] = demoTables.map(({ table, status }) => ({
    table,
    status: status === 'free' || status === 'paying' ? 'free' : 'unavailable',
  }));

  const guests = (count: number) => ({
    detail: String(count),
    longDetail: t('guests', { count }),
  });

  const details: Record<string, Partial<PlanTable>> = {
    '2': { detail: '19:30' },
    '3': guests(3),
    '5': { detail: t('minutes', { count: 8 }) },
    '6': guests(5),
    '7': { detail: '18:45', lateText: t('late', { count: 12 }) },
    '13': guests(4),
  };
  const staff: PlanTable[] = demoTables.map((item) => ({
    ...item,
    ...details[item.table.label],
  }));

  return (
    <main className="mx-auto flex max-w-[1200px] flex-col gap-12 py-8">
      <h1 className="px-4 type-heading sm:px-6">{t('title')}</h1>
      <Section title={t('guest')} tables={guest} />
      <Section title={t('staff')} tables={staff} selectsAll />
    </main>
  );
}

function Section({
  title,
  tables,
  selectsAll = false,
}: {
  title: string;
  tables: PlanTable[];
  selectsAll?: boolean;
}) {
  const t = useTranslations('FloorPlan.demo');
  const [selectedId, setSelectedId] = useState<string>();
  const shared = {
    tables,
    selectedId,
    onSelect: setSelectedId,
    isSelectable: selectsAll ? () => true : undefined,
  };

  return (
    <section className="flex flex-col gap-4">
      <h2 className="px-4 type-title sm:px-6">{title}</h2>
      <div className="px-4 sm:px-6">
        <FloorPlan room={demoRoom} label={title} {...shared} />
      </div>
      <div className="px-4 sm:px-6">
        <TableList label={t('list', { view: title })} {...shared} />
      </div>
    </section>
  );
}
