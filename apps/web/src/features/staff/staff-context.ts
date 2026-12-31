import type { Employee } from '@smartdine/contracts';
import {
  createContext,
  type Dispatch,
  type RefObject,
  type SetStateAction,
  useContext,
} from 'react';
import type { Attempt, DraftLine } from '@/features/orders/order-form';
import type { answerOf } from '@/lib/api/browser';
import type { Connection } from './use-live';

export type Drafts = Record<string, DraftLine[]>;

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
  /** Orders that aren't sent yet, by bill. They outlive a change of view and the PIN pad. */
  drafts: Drafts;
  setDrafts: Dispatch<SetStateAction<Drafts>>;
  attemptsRef: RefObject<Record<string, Attempt>>;
}

export const StaffContext = createContext<Staff | undefined>(undefined);

export function useStaff(): Staff {
  const staff = useContext(StaffContext);
  if (!staff) throw new Error('useStaff needs a StaffGate around it');
  return staff;
}
