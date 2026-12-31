import type { Me } from '@smartdine/contracts';
import { useEffect, useState } from 'react';
import { getCurrentUser, subscribeToAccount } from '@/lib/api/session';

/** Who is signed in, for the navigation. Undefined until that is known. */
export function useAccount() {
  const [me, setMe] = useState<Me>();
  useEffect(() => {
    const load = () => {
      getCurrentUser().then(setMe, () => {
        // Without an answer the navigation shows only what is open to everyone
        setMe(undefined);
      });
    };
    load();
    return subscribeToAccount(load);
  }, []);
  return me;
}
