import { createHmac, randomUUID } from 'node:crypto';
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * Answers like the parts of Stripe and Resend that SmartDine uses, so tests need no accounts and
 * no network. Both services repeat their first answer to a repeated idempotency key.
 */

export interface Session {
  id: string;
  object: 'checkout.session';
  status: 'open' | 'complete' | 'expired';
  payment_status: 'paid' | 'unpaid';
  payment_intent: string | null;
  url: string | null;
  metadata: { paymentId: string };
  amount_total: number;
  currency: string;
  success_url: string;
  cancel_url: string;
}
export interface Refund {
  id: string;
  payment_intent: string;
  amount: number;
}
export interface Email {
  to: string[];
  subject: string;
  html: string;
  text: string;
  attachments?: { filename: string; content: string }[];
}

interface Options {
  port?: number;
  /** Where the payment page reports what happened. Without it, a test sends the events itself. */
  webhookUrl?: string;
  webhookSecret: string;
}

export async function startStandIns({
  port = 0,
  webhookUrl,
  webhookSecret,
}: Options) {
  const sessions = new Map<string, Session>();
  const refunds: Refund[] = [];
  const emails: Email[] = [];
  const answers = new Map<string, unknown>();
  let isEmailDown = false;
  let isStripeDown = false;
  let url = '';

  const once = <T>(request: IncomingMessage, work: () => T): T => {
    const key = request.headers['idempotency-key'];
    if (typeof key !== 'string') return work();
    if (!answers.has(key)) answers.set(key, work());
    return answers.get(key) as T;
  };

  function createSession(form: URLSearchParams): Session {
    const id = `cs_test_${randomUUID()}`;
    const price = 'line_items[0][price_data]';
    const session: Session = {
      id,
      object: 'checkout.session',
      status: 'open',
      payment_status: 'unpaid',
      payment_intent: null,
      url: `${url}/pay/${id}`,
      metadata: { paymentId: form.get('metadata[paymentId]') ?? '' },
      amount_total: Number(form.get(`${price}[unit_amount]`)),
      currency: form.get(`${price}[currency]`) ?? '',
      success_url: form.get('success_url') ?? '',
      cancel_url: form.get('cancel_url') ?? '',
    };
    sessions.set(id, session);
    return session;
  }

  function finish(id: string, status: 'complete' | 'expired') {
    const session = sessions.get(id);
    if (session?.status !== 'open') throw new Error(`${id} is not open`);
    session.status = status;
    session.url = null;
    if (status === 'complete') {
      session.payment_status = 'paid';
      session.payment_intent = `pi_test_${randomUUID()}`;
    }
    return session;
  }

  /** The body and the signature of the event that Stripe would send about this session. */
  function eventOf(session: Session, id = `evt_test_${randomUUID()}`) {
    const type = `checkout.session.${session.status === 'complete' ? 'completed' : 'expired'}`;
    const body = JSON.stringify({
      id,
      object: 'event',
      type,
      data: { object: session },
    });
    const time = Math.floor(Date.now() / 1000);
    const signature = createHmac('sha256', webhookSecret)
      .update(`${time}.${body}`)
      .digest('hex');
    return { body, signature: `t=${time},v1=${signature}` };
  }

  async function report(session: Session) {
    if (!webhookUrl) return;
    const { body, signature } = eventOf(session);
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'stripe-signature': signature,
      },
      body,
    });
    if (!response.ok) throw new Error(`Webhook: ${response.status}`);
  }

  async function answer(request: IncomingMessage, response: ServerResponse) {
    const { pathname } = new URL(request.url ?? '/', url);
    const route = `${request.method} ${pathname}`;
    const body = await read(request);
    const json = (value: unknown, status = 200) =>
      response
        .writeHead(status, { 'content-type': 'application/json' })
        .end(JSON.stringify(value));

    if (route === 'GET /emails') return json(emails);
    if (route === 'POST /emails') {
      if (isEmailDown) return json({ name: 'internal_server_error' }, 500);
      return json(
        once(request, () => {
          emails.push(JSON.parse(body) as Email);
          return { id: randomUUID() };
        }),
      );
    }

    if (isStripeDown) return json({ error: { type: 'api_error' } }, 500);
    const form = new URLSearchParams(body);
    if (route === 'POST /v1/checkout/sessions') {
      return json(once(request, () => createSession(form)));
    }
    if (route === 'POST /v1/refunds') {
      return json(
        once(request, () => {
          const refund = {
            id: `re_test_${randomUUID()}`,
            payment_intent: form.get('payment_intent') ?? '',
            amount: Number(form.get('amount')),
          };
          refunds.push(refund);
          return refund;
        }),
      );
    }

    const id = pathname.split('/').find((part) => part.startsWith('cs_'));
    const session = id && sessions.get(id);
    if (!session) return json({ error: { message: 'Not found' } }, 404);
    if (route === `GET /v1/checkout/sessions/${id}`) return json(session);
    if (route === `POST /v1/checkout/sessions/${id}/expire`) {
      if (session.status !== 'open') {
        const error = {
          type: 'invalid_request_error',
          message: 'Only open sessions can be expired',
        };
        return json({ error }, 400);
      }
      return json(finish(session.id, 'expired'));
    }
    if (route === `GET /pay/${id}`) {
      return response
        .writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
        .end(paymentPage(session));
    }
    if (route === `POST /pay/${id}`) {
      await report(finish(session.id, 'complete'));
      return response.writeHead(303, { location: session.success_url }).end();
    }
    return json({ error: { message: 'Not found' } }, 404);
  }

  const server = createServer((request, response) => {
    answer(request, response).catch((error: unknown) => {
      response.writeHead(500).end(String(error));
    });
  });
  await new Promise<void>((resolve) => server.listen(port, resolve));
  url = `http://localhost:${(server.address() as AddressInfo).port}`;

  return {
    url,
    sessions,
    refunds,
    emails,
    pay: (id: string) => finish(id, 'complete'),
    expire: (id: string) => finish(id, 'expired'),
    eventOf,
    breakEmail: (isDown: boolean) => {
      isEmailDown = isDown;
    },
    breakStripe: (isDown: boolean) => {
      isStripeDown = isDown;
    },
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
export type StandIns = Awaited<ReturnType<typeof startStandIns>>;

async function read(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString();
}

const paymentPage = ({ amount_total, currency, cancel_url }: Session) =>
  `<!doctype html><html lang="en"><title>Test payment</title>
<h1>Test payment</h1><p>${amount_total / 100} ${currency.toUpperCase()}</p>
<form method="post"><button>Pay</button></form><a href="${cancel_url}">Go back</a></html>`;
