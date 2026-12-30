import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  HttpCode,
  Param,
  Post,
  type RawBodyRequest,
  Req,
  SerializeOptions,
} from '@nestjs/common';
import {
  ApiExcludeController,
  ApiHeader,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  type Checkout,
  checkoutSchema,
  type TableCheckout,
  tableCheckoutSchema,
  tableTokenHeader,
} from '@smartdine/contracts';
import type { Tenant } from '@smartdine/db';
import type { Request } from 'express';
import { z } from 'zod';
import {
  Access,
  type Actor,
  CurrentActor,
  CurrentTenant,
  Limit,
} from '../auth/access.js';
import { SettlementService } from './settlement.service.js';
import { StripeService } from './stripe.service.js';
import { TablePaymentsService } from './table-payments.service.js';

@ApiTags('table')
@ApiHeader({
  name: tableTokenHeader,
  required: true,
  description: 'The token from the QR code',
})
@Access('table')
@Controller('table-session/checkout')
export class TableCheckoutController {
  constructor(private readonly payments: TablePaymentsService) {}

  @Post()
  @HttpCode(200)
  @Limit({ max: 20, seconds: 60 })
  @ApiOperation({ summary: "Open Stripe's page for the bill of this table" })
  @ApiOkResponse({ standardSchema: checkoutSchema })
  @SerializeOptions({ schema: checkoutSchema })
  payBill(
    @CurrentTenant() phone: Tenant,
    @Headers(tableTokenHeader) token: string,
    @Body({ schema: tableCheckoutSchema }) { locale }: TableCheckout,
  ): Promise<Checkout> {
    return this.payments.pay(phone, token, locale);
  }

  @Post('cancel')
  @HttpCode(204)
  @ApiOperation({ summary: 'Give up paying online, to order more' })
  @ApiNoContentResponse()
  stopPayingBill(@CurrentTenant() phone: Tenant): Promise<void> {
    return this.payments.giveUp(phone);
  }
}

@ApiTags('floor')
@ApiParam({ name: 'restaurantId', schema: { type: 'string', format: 'uuid' } })
@Access('kiosk')
@Controller('restaurants/:restaurantId/tabs/:tabId/cancel-checkout')
export class CancelCheckoutController {
  constructor(private readonly payments: TablePaymentsService) {}

  @Post()
  @HttpCode(204)
  @ApiOperation({
    summary: 'Stop an online payment, to take cash or a card instead',
  })
  @ApiNoContentResponse()
  cancelCheckout(
    @CurrentActor() actor: Actor,
    @Param('tabId', { schema: z.uuid() }) tabId: string,
  ): Promise<void> {
    return this.payments.cancelForCashier(actor, tabId);
  }
}

@Access('public')
@ApiExcludeController()
@Controller('webhooks/stripe')
export class StripeWebhookController {
  constructor(
    private readonly stripe: StripeService,
    private readonly settlement: SettlementService,
  ) {}

  /** Stripe repeats an event for days until this answers with success. */
  @Post()
  @HttpCode(204)
  async receive(
    @Req() { rawBody }: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature = '',
  ) {
    let event;
    try {
      event = this.stripe.readEvent(rawBody ?? Buffer.alloc(0), signature);
    } catch (error) {
      throw new BadRequestException(undefined, { cause: error });
    }
    await this.settlement.handle(event);
  }
}
