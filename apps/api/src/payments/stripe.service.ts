import { Inject, Injectable } from '@nestjs/common';
import {
  type Checkout,
  isPayableOnline,
  type Locale,
  type Money,
} from '@smartdine/contracts';
import { Stripe } from 'stripe';
import { ENV, type Env } from '../config/env.js';

/** Stripe's least is 30 minutes, counted from when its server gets the request. */
const sessionMinutes = 35;

export interface NewSession {
  paymentId: string;
  amount: Money;
  /** What the guest reads next to the amount. */
  title: string;
  locale: Locale;
  successUrl: string;
  cancelUrl: string;
}

/** The only part that talks to Stripe. Amounts need no conversion, because ours are in its units. */
@Injectable()
export class StripeService {
  private readonly stripe: Stripe | undefined;
  private readonly webhookSecret: string | undefined;

  constructor(@Inject(ENV) env: Env) {
    const { STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: secret } = env;
    if (!key || !secret) return;
    this.webhookSecret = secret;
    this.stripe = new Stripe(key, {
      timeout: 10_000,
      maxNetworkRetries: 2,
      telemetry: false,
      ...(env.STRIPE_API_URL && addressOf(env.STRIPE_API_URL)),
    });
  }

  /** Without keys, restaurants ask for no deposit and bills are paid at the table. */
  get isOn() {
    return this.stripe !== undefined;
  }

  canTake(amount: Money) {
    return this.isOn && isPayableOnline(amount);
  }

  async createSession({
    paymentId,
    amount,
    title,
    locale,
    successUrl,
    cancelUrl,
  }: NewSession): Promise<Checkout & { id: string }> {
    const { id, url } = await this.client.checkout.sessions.create(
      {
        mode: 'payment',
        allowed_payment_method_types: ['card'],
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: amount.currency.toLowerCase(),
              unit_amount: amount.amount,
              product_data: { name: title },
            },
          },
        ],
        locale,
        metadata: { paymentId },
        expires_at: Math.floor(Date.now() / 1000) + sessionMinutes * 60,
        success_url: successUrl,
        cancel_url: cancelUrl,
      },
      { idempotencyKey: paymentId },
    );
    if (!url) throw new Error('Stripe returned a session without a page');
    return { id, url };
  }

  findSession(id: string) {
    return this.client.checkout.sessions.retrieve(id);
  }

  /** False if the guest has already paid. */
  async expireSession(id: string): Promise<boolean> {
    try {
      await this.client.checkout.sessions.expire(id);
      return true;
    } catch (error) {
      if (!(error instanceof Stripe.errors.StripeInvalidRequestError)) {
        throw error;
      }
      const { status } = await this.findSession(id);
      if (status === 'open') throw error;
      return status === 'expired';
    }
  }

  /** May be repeated: each payment is returned only once. */
  async returnMoney(
    paymentId: string,
    { stripePaymentId, amount }: { stripePaymentId: string; amount: number },
  ) {
    await this.client.refunds.create(
      { payment_intent: stripePaymentId, amount, metadata: { paymentId } },
      { idempotencyKey: `return:${paymentId}` },
    );
  }

  /** Throws unless the event comes from Stripe's test mode. */
  readEvent(body: Buffer, signature: string) {
    if (!this.webhookSecret) throw new Error('Payments are off');
    const event = this.client.webhooks.constructEvent(
      body,
      signature,
      this.webhookSecret,
    );
    if (event.livemode) throw new Error('Live payments are not accepted');
    return event;
  }

  private get client() {
    if (!this.stripe) throw new Error('Payments are off');
    return this.stripe;
  }
}

function addressOf(address: string) {
  const { protocol, hostname, port } = new URL(address);
  return {
    protocol: protocol === 'https:' ? ('https' as const) : ('http' as const),
    host: hostname,
    port,
  };
}
