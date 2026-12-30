import { createContext, useContext } from 'react';
import type { answerOf } from '@/lib/api/browser';

export interface Owner {
  restaurantId: string;
  slug: string;
  restaurantName: string;
  userId: string;
  /** Like `answerOf`, and shows the sign-in page once the account may no longer do this. */
  ask: typeof answerOf;
  /** True when a change is saved, but guests may see the old page for a while. */
  setIsPageOld: (isOld: boolean) => void;
  /** Says whether leaving the page would lose something. */
  setHasUnsaved: (hasUnsaved: boolean) => void;
}

export const OwnerContext = createContext<Owner | undefined>(undefined);

export function useOwner(): Owner {
  const owner = useContext(OwnerContext);
  if (!owner) throw new Error('useOwner needs an OwnerGate around it');
  return owner;
}
