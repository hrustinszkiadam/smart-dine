import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  SerializeOptions,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  type Kitchen,
  kitchenSchema,
  type NewOrder,
  newOrderSchema,
  type PlacedOrder,
  placedOrderSchema,
  type TabChange,
  tabChangeSchema,
  type TabClose,
  tabCloseSchema,
  ticketItemChangeSchema,
  type TicketMove,
  ticketMoveSchema,
  type TicketVersion,
  ticketVersionSchema,
} from '@smartdine/contracts';
import { z } from 'zod';
import { Access, type Actor, CurrentActor, Limit } from '../auth/access.js';
import {
  IdempotencyKey,
  NeedsIdempotencyKey,
} from '../common/idempotency-key.js';
import { OrdersService } from './orders.service.js';

const id = { schema: z.uuid() };

@ApiTags('orders')
@ApiParam({ name: 'restaurantId', schema: { type: 'string', format: 'uuid' } })
@Access('kiosk')
@Controller('restaurants/:restaurantId')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('kitchen')
  @ApiOperation({ summary: 'The orders that the kitchen has to finish' })
  @ApiOkResponse({ standardSchema: kitchenSchema })
  @SerializeOptions({ schema: kitchenSchema })
  getKitchen(@CurrentActor() actor: Actor): Promise<Kitchen> {
    return this.orders.kitchen(actor);
  }

  @Post('tickets')
  @Limit({ max: 20, seconds: 60 })
  @NeedsIdempotencyKey()
  @ApiOperation({ summary: 'Send a round of orders to the kitchen' })
  @ApiCreatedResponse({ standardSchema: placedOrderSchema })
  @SerializeOptions({ schema: placedOrderSchema })
  placeOrder(
    @CurrentActor() actor: Actor,
    @IdempotencyKey() key: string,
    @Body({ schema: newOrderSchema }) order: NewOrder,
  ): Promise<PlacedOrder> {
    return this.orders.place(actor, key, order);
  }

  @Patch('tickets/:ticketId')
  @ApiOperation({ summary: 'Move a ticket one step, forward or back' })
  @ApiOkResponse({ standardSchema: ticketVersionSchema })
  @SerializeOptions({ schema: ticketVersionSchema })
  moveTicket(
    @CurrentActor() actor: Actor,
    @Param('ticketId', id) ticketId: string,
    @Body({ schema: ticketMoveSchema }) move: TicketMove,
  ): Promise<TicketVersion> {
    return this.orders.moveTicket(actor, ticketId, move);
  }

  @Patch('ticket-items/:itemId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Cancel an ordered item that is not ready yet' })
  @ApiNoContentResponse()
  voidItem(
    @CurrentActor() actor: Actor,
    @Param('itemId', id) itemId: string,
    @Body({ schema: ticketItemChangeSchema })
    _change: z.infer<typeof ticketItemChangeSchema>,
  ): Promise<void> {
    return this.orders.voidItem(actor, itemId);
  }

  @Patch('tabs/:tabId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Record that guests want to pay, or order again' })
  @ApiNoContentResponse()
  changeTab(
    @CurrentActor() actor: Actor,
    @Param('tabId', id) tabId: string,
    @Body({ schema: tabChangeSchema }) change: TabChange,
  ): Promise<void> {
    return this.orders.changeTab(actor, tabId, change);
  }

  @Post('tabs/:tabId/close')
  @HttpCode(204)
  @ApiOperation({ summary: 'Close a bill and free its table' })
  @ApiNoContentResponse()
  closeTab(
    @CurrentActor() actor: Actor,
    @Param('tabId', id) tabId: string,
    @Body({ schema: tabCloseSchema }) close: TabClose,
  ): Promise<void> {
    return this.orders.closeTab(actor, tabId, close);
  }
}
