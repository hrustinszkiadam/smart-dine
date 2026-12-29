export type TicketState = 'queued' | 'preparing' | 'ready';

export interface KitchenTicket {
  id: string;
  table: string;
  round: number;
  ageMinutes: number;
  state: TicketState;
  items: {
    quantity: number;
    name: string;
    note?: string;
    isAllergy?: boolean;
  }[];
}
