import { useEffect } from 'react';
import { useOwner } from './owner-context';

/** Asks before the visitor leaves with changes that aren't saved. `OwnerFrame` asks at its own links. */
export function useLeaveWarning(hasChanges: boolean) {
  const { setHasUnsaved } = useOwner();
  useEffect(() => {
    if (!hasChanges) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    setHasUnsaved(true);
    window.addEventListener('beforeunload', warn);
    return () => {
      setHasUnsaved(false);
      window.removeEventListener('beforeunload', warn);
    };
  }, [hasChanges, setHasUnsaved]);
}
