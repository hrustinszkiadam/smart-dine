import { useEffect } from 'react';
import { useUnloadWarning } from '@/lib/use-unload-warning';
import { useOwner } from './owner-context';

/** Asks before the visitor leaves with changes that aren't saved. `OwnerFrame` asks at its own links. */
export function useLeaveWarning(hasChanges: boolean) {
  const { setHasUnsaved } = useOwner();
  useUnloadWarning(hasChanges);
  useEffect(() => {
    if (!hasChanges) return;
    setHasUnsaved(true);
    return () => setHasUnsaved(false);
  }, [hasChanges, setHasUnsaved]);
}
