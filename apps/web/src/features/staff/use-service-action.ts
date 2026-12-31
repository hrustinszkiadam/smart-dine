import type { TabClose } from '@smartdine/contracts';
import {
  type Query,
  useMutation,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from '@tanstack/react-query';
import { ApiError } from '@/lib/api/api-error';
import { api } from '@/lib/api/browser';
import {
  cancelCheckout,
  changeTab,
  closeTab,
  getFloor,
  markNoShow,
  seatReservation,
  seatWalkIn,
  voidItem,
} from '@/lib/api/generated';
import { useStaff } from './staff-context';

export type ServiceAction =
  | { type: 'seatWalkIn'; tableId: string; partySize: number }
  | { type: 'seat' | 'noShow'; reservationId: string }
  | { type: 'askBill' | 'reopen' | 'cancelCheckout'; tabId: string }
  | ({ type: 'close'; tabId: string } & TabClose)
  | { type: 'void'; itemId: string };

function send(restaurantId: string, action: ServiceAction) {
  const client = api;
  switch (action.type) {
    case 'seatWalkIn': {
      const { tableId, partySize } = action;
      const body = { tableId, partySize };
      return seatWalkIn({ client, path: { restaurantId }, body });
    }
    case 'seat':
    case 'noShow': {
      const change = action.type === 'seat' ? seatReservation : markNoShow;
      const { reservationId } = action;
      return change({ client, path: { restaurantId, reservationId } });
    }
    case 'askBill':
    case 'reopen': {
      const status = action.type === 'askBill' ? 'paying' : 'open';
      const path = { restaurantId, tabId: action.tabId };
      return changeTab({ client, path, body: { status } });
    }
    case 'cancelCheckout': {
      const path = { restaurantId, tabId: action.tabId };
      return cancelCheckout({ client, path });
    }
    case 'close': {
      const { tabId, paidWith, total } = action;
      const path = { restaurantId, tabId };
      return closeTab({ client, path, body: { paidWith, total } });
    }
    case 'void': {
      const path = { restaurantId, itemId: action.itemId };
      return voidItem({ client, path, body: { status: 'voided' } });
    }
  }
}

/** Events come only once, so a screen that failed to load the change keeps trying. */
export const retryOften = ({ state }: Pick<Query, 'state'>) =>
  state.status === 'error' && 5000;

/** When the shown data was loaded, if loading it again has failed. */
export const outdatedSince = ({
  isError,
  dataUpdatedAt,
}: Pick<UseQueryResult, 'isError' | 'dataUpdatedAt'>) =>
  isError ? new Date(dataUpdatedAt) : undefined;

export function useFloor() {
  const { restaurantId, ask } = useStaff();
  return useQuery({
    queryKey: ['floor', restaurantId],
    queryFn: ({ signal }) =>
      ask(getFloor({ client: api, path: { restaurantId }, signal })),
    networkMode: 'always',
    refetchInterval: retryOften,
  });
}

/** Loads the floor again, so that the screen shows the result before the button is free. */
export function useServiceAction() {
  const { restaurantId, ask } = useStaff();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: ServiceAction) => ask(send(restaurantId, action)),
    networkMode: 'always',
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ['floor', restaurantId] }),
  });
}

/** The key of a text in `Manage.problems`. */
export function serviceProblem(error: Error) {
  const code = error instanceof ApiError ? error.code : undefined;
  switch (code) {
    case 'OUTDATED':
    case 'WRONG_STATUS':
    case 'NOT_FOUND':
      return 'outdated';
    case 'TABLE_TAKEN':
      return 'tableTaken';
    case 'ITEM_UNAVAILABLE':
      return 'itemUnavailable';
    case 'PAYING_ONLINE':
      return 'payingOnline';
    case 'ALREADY_PAID':
      return 'alreadyPaid';
    case 'RATE_LIMITED':
      return 'rateLimited';
    default:
      return 'failed';
  }
}
