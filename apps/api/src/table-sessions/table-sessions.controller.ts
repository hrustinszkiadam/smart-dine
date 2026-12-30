import { Body, Controller, Get, Post, SerializeOptions } from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  type GuestOrder,
  guestOrderSchema,
  type Menu,
  menuSchema,
  type NewTableSession,
  newTableSessionSchema,
  type PlacedOrder,
  placedOrderSchema,
  type TableSession,
  tableSessionSchema,
  type TableToken,
  tableTokenHeader,
  tableTokenSchema,
} from '@smartdine/contracts';
import type { Tenant } from '@smartdine/db';
import {
  Access,
  type Actor,
  CurrentActor,
  CurrentTenant,
  Limit,
} from '../auth/access.js';
import {
  IdempotencyKey,
  NeedsIdempotencyKey,
} from '../common/idempotency-key.js';
import { TableSessionsService } from './table-sessions.service.js';

@ApiTags('table')
@Controller('restaurants/:restaurantId/table-sessions')
@ApiParam({ name: 'restaurantId', schema: { type: 'string', format: 'uuid' } })
@Access('kiosk')
export class TableCodesController {
  constructor(private readonly sessions: TableSessionsService) {}

  @Post()
  @ApiOperation({ summary: 'Make a QR code for the guests of an open bill' })
  @ApiCreatedResponse({ standardSchema: tableTokenSchema })
  @SerializeOptions({ schema: tableTokenSchema })
  createTableSession(
    @CurrentActor() actor: Actor,
    @Body({ schema: newTableSessionSchema }) session: NewTableSession,
  ): Promise<TableToken> {
    return this.sessions.create(actor, session);
  }
}

@ApiTags('table')
@ApiHeader({
  name: tableTokenHeader,
  required: true,
  description: 'The token from the QR code',
})
@Access('table')
@Controller('table-session')
export class TableSessionController {
  constructor(private readonly sessions: TableSessionsService) {}

  @Get()
  @ApiOperation({ summary: 'The table and the bill of this phone' })
  @ApiOkResponse({ standardSchema: tableSessionSchema })
  @SerializeOptions({ schema: tableSessionSchema })
  getTableSession(@CurrentTenant() phone: Tenant): Promise<TableSession> {
    return this.sessions.read(phone);
  }

  @Get('menu')
  @ApiOperation({ summary: 'The menu of the restaurant of this phone' })
  @ApiOkResponse({ standardSchema: menuSchema })
  @SerializeOptions({ schema: menuSchema })
  getTableMenu(@CurrentTenant() phone: Tenant): Promise<Menu> {
    return this.sessions.menu(phone);
  }

  @Post('tickets')
  @Limit({ max: 20, seconds: 60 })
  @NeedsIdempotencyKey()
  @ApiOperation({ summary: 'Send a round of orders from the table' })
  @ApiCreatedResponse({ standardSchema: placedOrderSchema })
  @SerializeOptions({ schema: placedOrderSchema })
  orderFromTable(
    @CurrentTenant() phone: Tenant,
    @IdempotencyKey() key: string,
    @Body({ schema: guestOrderSchema }) order: GuestOrder,
  ): Promise<PlacedOrder> {
    return this.sessions.order(phone, key, order);
  }
}
