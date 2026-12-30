import { useState } from 'react';

/**
 * Keeps the state in this browser tab, also through a reload or a change of language.
 * Only for components that the server never renders.
 */
export function useSavedState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const saved = sessionStorage.getItem(key);
    return saved === null ? initial : (JSON.parse(saved) as T);
  });
  const save = (next: T) => {
    if (next === undefined) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(next));
    setValue(next);
  };
  return [value, save] as const;
}
