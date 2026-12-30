import type {
  Kitchen,
  KitchenTicket,
  TicketStatus,
} from '@smartdine/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useStaff } from '@/features/staff/staff-context';
import { retryOften } from '@/features/staff/use-service-action';
import { api } from '@/lib/api/browser';
import { getKitchen, moveTicket } from '@/lib/api/generated';
import { moved, withTicket } from './kitchen-state';

export interface Move {
  /** As it is on the screen. */
  ticket: KitchenTicket;
  status: TicketStatus;
}

export function useKitchen() {
  const { restaurantId, ask } = useStaff();
  const queryClient = useQueryClient();
  const queryKey = ['kitchen', restaurantId];
  const mutationKey = ['tickets', restaurantId];
  const show = (ticket: KitchenTicket) =>
    queryClient.setQueryData<Kitchen>(
      queryKey,
      (kitchen) =>
        kitchen && {
          ...kitchen,
          tickets: withTicket(kitchen.tickets, ticket),
        },
    );

  const kitchen = useQuery({
    queryKey,
    queryFn: ({ signal }) =>
      ask(getKitchen({ client: api, path: { restaurantId }, signal })),
    networkMode: 'always',
    refetchInterval: retryOften,
  });
  const moving = useMutation({
    mutationKey,
    mutationFn: ({ ticket, status }: Move) =>
      ask(
        moveTicket({
          client: api,
          path: { restaurantId, ticketId: ticket.id },
          body: { status, version: ticket.version },
        }),
      ),
    // In the order of the presses, because each one builds on the last
    scope: { id: 'tickets' },
    networkMode: 'always',
    onMutate: async ({ ticket, status }) => {
      await queryClient.cancelQueries({ queryKey });
      show(moved(ticket, status));
    },
    onError: (_error, { ticket }) => {
      show(ticket);
    },
    onSettled: () => {
      const isLast = queryClient.isMutating({ mutationKey }) === 1;
      if (isLast) void queryClient.invalidateQueries({ queryKey });
    },
  });

  return { kitchen, move: moving.mutateAsync };
}
