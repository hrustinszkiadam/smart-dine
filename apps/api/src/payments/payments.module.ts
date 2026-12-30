import { Global, Module } from '@nestjs/common';
import { CheckoutService } from './checkout.service.js';
import {
  CancelCheckoutController,
  StripeWebhookController,
  TableCheckoutController,
} from './payments.controller.js';
import { SettlementService } from './settlement.service.js';
import { StripeService } from './stripe.service.js';
import { TablePaymentsService } from './table-payments.service.js';

@Global()
@Module({
  controllers: [
    TableCheckoutController,
    CancelCheckoutController,
    StripeWebhookController,
  ],
  providers: [
    CheckoutService,
    SettlementService,
    StripeService,
    TablePaymentsService,
  ],
  exports: [CheckoutService, SettlementService, StripeService],
})
export class PaymentsModule {}
