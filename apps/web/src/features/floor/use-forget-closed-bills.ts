import type { Floor } from '@smartdine/contracts';
import { useEffect } from 'react';
import { useStaff } from '@/features/staff/staff-context';

/** Drops unsent orders whose bill was closed, because nobody can send them anymore. */
export function useForgetClosedBills({ visits }: Pick<Floor, 'visits'>) {
  const { drafts, setDrafts } = useStaff();
  const orphan = Object.keys(drafts).find(
    (id) => !visits.some(({ tab }) => tab.id === id),
  );
  useEffect(() => {
    if (!orphan) return;
    setDrafts((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([id]) => id !== orphan),
      ),
    );
  }, [orphan, setDrafts]);
}
