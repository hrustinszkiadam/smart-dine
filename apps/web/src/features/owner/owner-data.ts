import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/browser';
import { getMenu, getRestaurant } from '@/lib/api/generated';
import { refreshRestaurant } from '@/lib/api/refresh-restaurant';
import { useOwner } from './owner-context';

type Answer<Data> = Promise<{
  data?: Data;
  error?: unknown;
  response?: Response;
}>;

/** Everything the owner's pages load has this key in front, so that a change reloads it. */
const ownerKey = (restaurantId: string) => ['owner', restaurantId];

export function useOwnerQuery<Data>(
  key: readonly unknown[],
  load: (signal: AbortSignal) => Answer<Data>,
  options: Pick<UseQueryOptions<Data>, 'placeholderData'> = {},
) {
  const { restaurantId, ask } = useOwner();
  return useQuery<Data>({
    queryKey: [...ownerKey(restaurantId), ...key],
    queryFn: ({ signal }) => ask(load(signal)),
    ...options,
  });
}

export function useRestaurant() {
  const { slug } = useOwner();
  return useOwnerQuery(['restaurant'], (signal) =>
    getRestaurant({ client: api, path: { slug }, signal }),
  );
}

export function useMenu() {
  const { restaurantId } = useOwner();
  return useOwnerQuery(['menu'], (signal) =>
    getMenu({ client: api, path: { id: restaurantId }, signal }),
  );
}

/** Saves a change and loads the page again before the button is free. */
export function useOwnerChange<Input, Data>(
  send: (input: Input, path: { restaurantId: string }) => Answer<Data>,
  { isPublic = true }: { isPublic?: boolean } = {},
) {
  const { restaurantId, slug, ask, setIsPageOld } = useOwner();
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ownerKey(restaurantId),
    mutationFn: async (input: Input) => {
      const result = await ask(send(input, { restaurantId }));
      if (isPublic) {
        // The change itself is saved, so the form must not offer to send it again
        await refreshRestaurant(slug).then(
          () => setIsPageOld(false),
          () => setIsPageOld(true),
        );
      }
      return result;
    },
    networkMode: 'always',
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ownerKey(restaurantId) }),
  });
}

/** Tells at the moment of asking whether a change is on its way. */
export function useIsSaving() {
  const { restaurantId } = useOwner();
  const queryClient = useQueryClient();
  return () =>
    queryClient.isMutating({ mutationKey: ownerKey(restaurantId) }) > 0;
}

/** The key of a text in `Owner.problems`. */
export function ownerProblem(error: Error) {
  const code = error instanceof ApiError ? error.code : undefined;
  switch (code) {
    case 'OUTDATED':
    case 'NOT_FOUND':
      return 'outdated';
    case 'PIN_TAKEN':
      return 'pinTaken';
    case 'TABLE_IN_USE':
      return 'tableInUse';
    case 'ACCOUNT_NOT_FOUND':
      return 'accountNotFound';
    case 'VALIDATION_FAILED':
      return 'invalid';
    case 'RATE_LIMITED':
      return 'rateLimited';
    default:
      return 'failed';
  }
}
