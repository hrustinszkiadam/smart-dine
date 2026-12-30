import { startStandIns } from './stand-ins.ts';

const { url } = await startStandIns({
  port: Number(process.env.STAND_INS_PORT ?? 4010),
  webhookUrl: `${process.env.API_URL ?? 'http://localhost:4000'}/api/v1/webhooks/stripe`,
  webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? 'whsec_stand_in',
});
console.log(`Stand-ins for Stripe and Resend are on ${url}`);
