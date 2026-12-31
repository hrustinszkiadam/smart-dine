import { useSearchParams } from 'next/navigation';

/** A choice that stays in the address, so a reload or a shared link keeps it. The usual one is left out. */
export function useQueryChoice<Option extends string>(
  name: string,
  options: readonly Option[],
  usual: Option,
) {
  const wanted = useSearchParams().get(name);
  const value = options.find((option) => option === wanted) ?? usual;
  const choose = (next: Option) => {
    const address = new URL(window.location.href);
    if (next === usual) address.searchParams.delete(name);
    else address.searchParams.set(name, next);
    window.history.replaceState(null, '', address);
  };
  return [value, choose] as const;
}
