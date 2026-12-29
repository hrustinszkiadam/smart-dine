import { useTranslations } from 'next-intl';
import type { PlanTable } from '@/features/floor-plan/types';
import {
  sampleFloor,
  sampleOrder,
  sampleRoom,
  sampleTables,
  sampleTickets,
} from '@/samples/samples';
import { DemoInvitation, type DemoInvitationProps } from './demo-invitation';

export function SampleDemo(
  props: Pick<DemoInvitationProps, 'title' | 'lead' | 'demoHref'>,
) {
  const t = useTranslations('Home.demo');
  const tables: PlanTable[] = sampleTables.map((table) => {
    const state = sampleFloor.find(({ label }) => label === table.label)!;
    return {
      table,
      status: state.status,
      detail: state.status === 'reserved' ? state.time : undefined,
      longDetail: state.guests
        ? t('guests', { count: state.guests })
        : undefined,
    };
  });
  const ticket = sampleTickets.find(({ id }) => id === 't2')!;

  return (
    <DemoInvitation
      {...props}
      floor={{ room: sampleRoom, tables }}
      order={{ table: '12', lines: sampleOrder }}
      ticket={{ ...ticket, language: 'hu' }}
    />
  );
}
