import type { Employee } from '@smartdine/contracts';
import { createContext, useContext } from 'react';
import type { answerOf } from '@/lib/api/browser';
import type { Connection } from './use-live';

export interface Staff {
  restaurantId: string;
  slug: string;
  restaurantName: string;
  isOwner: boolean;
  employee: Employee;
  connection: Connection;
  resume: () => void;
  lock: () => void;
  /** Like `answerOf`, and shows the PIN pad when the server wants a PIN. */
  ask: typeof answerOf;
}

export const StaffContext = createContext<Staff | undefined>(undefined);

export function useStaff(): Staff {
  const staff = useContext(StaffContext);
  if (!staff) throw new Error('useStaff needs a StaffGate around it');
  return staff;
}
