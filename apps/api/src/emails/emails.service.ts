import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { cityNames, type Locale, type Money } from '@smartdine/contracts';
import { type Database, schema } from '@smartdine/db';
import { eq } from 'drizzle-orm';
import { createReservationToken } from '../auth/reservation-token.js';
import { DATABASE } from '../common/database.module.js';
import { RateLimiter } from '../common/rate-limiter.js';
import { sign } from '../common/signature.js';
import { ENV, type Env, pageUrl } from '../config/env.js';
import { OutboxService } from '../outbox/outbox.service.js';
import { type PaidDeposit, readDeposits } from '../payments/deposits.js';
import { createCalendar } from './calendar.js';
import { renderHtml, renderText } from './render.js';
import { type EmailKind, words } from './texts.js';

const { payments, reservations, restaurants, tables } = schema;

/** Anyone can type anyone's address, so no address gets more than this. */
const dailyLimit = { max: 20, seconds: 24 * 60 * 60 };

const events = {
  confirmed: 'reservation.confirmed',
  cancelled: 'reservation.cancelled',
  reminder: 'reservation.reminder',
  lost: 'reservation.lost',
  offered: 'waitlist.offered',
} as const;

/** An email that no longer matches the reservation when its turn comes isn't sent. */
const wantedStatus: Partial<Record<EmailKind, string>> = {
  confirmed: 'confirmed',
  cancelled: 'cancelled',
  reminder: 'confirmed',
  offered: 'held',
};

@Injectable()
export class EmailsService implements OnModuleInit {
  private readonly logger = new Logger(EmailsService.name);

  constructor(
    @Inject(DATABASE) private readonly db: Database,
    @Inject(ENV) private readonly env: Env,
    private readonly outbox: OutboxService,
    private readonly rateLimiter: RateLimiter,
  ) {}

  onModuleInit() {
    for (const [kind, event] of Object.entries(events)) {
      this.outbox.on(event, ({ id, data }) =>
        this.write(kind as EmailKind, id, data.reservationId!, data.paymentId),
      );
    }
  }

  private async write(
    kind: EmailKind,
    eventId: string,
    reservationId: string,
    paymentId: string | undefined,
  ) {
    const [found] = await this.db
      .select({
        reservation: reservations,
        restaurant: restaurants,
        table: tables.label,
      })
      .from(reservations)
      .innerJoin(restaurants, eq(restaurants.id, reservations.restaurantId))
      .innerJoin(tables, eq(tables.id, reservations.tableId))
      .where(eq(reservations.id, reservationId));
    // The guest may have deleted their account, and their address with it
    const address = found?.reservation.guestEmail;
    if (!address) return;
    const { reservation, restaurant, table } = found;
    const wanted = wantedStatus[kind];
    if (wanted && reservation.status !== wanted) return;

    const { locale } = reservation;
    const deposit = paymentId
      ? await this.readPayment(paymentId)
      : (
          await this.db.transaction((tx) => readDeposits(tx, [reservationId]))
        ).get(reservationId);
    const time = (moment: Date, style: Intl.DateTimeFormatOptions) =>
      new Intl.DateTimeFormat(locale, {
        ...style,
        timeZone: restaurant.timeZone,
        hourCycle: 'h23',
      }).format(moment);
    const text = words[locale];
    const { subject, paragraphs, button } = text.write[kind]({
      restaurant: restaurant.name,
      deposit: deposit
        ? {
            amount: formatMoney(deposit, locale),
            isReturned: deposit.returnedAmount > 0,
          }
        : null,
      offeredUntil: reservation.holdExpiresAt
        ? time(reservation.holdExpiresAt, {
            hour: '2-digit',
            minute: '2-digit',
          })
        : '',
    });
    const url = pageUrl(
      this.env,
      locale,
      `/reservation/${createReservationToken(this.env.BETTER_AUTH_SECRET, reservationId)}`,
    );
    const place = `${restaurant.address}, ${restaurant.postalCode} ${cityNames[restaurant.city][locale]}`;
    const content = {
      locale,
      title: subject,
      paragraphs,
      details: [
        [
          text.when,
          time(reservation.startsAt, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          }),
        ],
        [text.guests, String(reservation.partySize)],
        [text.table, table],
        [text.address, place],
        [text.phone, restaurant.phone],
      ] satisfies [string, string][],
      link: button ? { label: button, url } : null,
      footer: text.footer,
    };
    await this.send(eventId, address, {
      subject,
      html: renderHtml(content),
      text: renderText(content),
      ...(kind === 'confirmed' && {
        attachments: [
          {
            filename: 'reservation.ics',
            content: Buffer.from(
              createCalendar({
                id: reservationId,
                createdAt: reservation.confirmedAt!,
                startsAt: reservation.startsAt,
                endsAt: reservation.endsAt,
                title: restaurant.name,
                location: place,
                url,
              }),
            ).toString('base64'),
          },
        ],
      }),
    });
  }

  private async readPayment(id: string): Promise<PaidDeposit | undefined> {
    const [payment] = await this.db
      .select()
      .from(payments)
      .where(eq(payments.id, id));
    return payment;
  }

  /** The event's id makes sure that Resend sends a repeated email only once. */
  private async send(eventId: string, address: string, email: object) {
    if (!this.env.RESEND_API_KEY) {
      this.logger.log(`Emails are off, so event ${eventId} sends none`);
      return;
    }
    const recipient = sign(
      this.env.BETTER_AUTH_SECRET,
      'email',
      address.toLowerCase(),
    );
    if (await this.rateLimiter.consume(`email:${recipient}`, dailyLimit)) {
      this.logger.warn(`Event ${eventId} sends no email: too many today`);
      return;
    }
    const response = await fetch(new URL('/emails', this.env.RESEND_API_URL), {
      method: 'POST',
      headers: {
        authorization: `Bearer ${this.env.RESEND_API_KEY}`,
        'content-type': 'application/json',
        'idempotency-key': eventId,
      },
      body: JSON.stringify({
        from: `SmartDine <reservations@${new URL(this.env.APP_URL).hostname}>`,
        to: [address],
        ...email,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return;
    const { name } = (await response.json()) as { name?: string };
    // An earlier attempt went through, and the reservation has changed since
    if (name === 'invalid_idempotent_request') return;
    throw new Error(`Resend answered ${response.status} ${name ?? ''}`);
  }
}

const formatMoney = ({ amount, currency }: Money, locale: Locale) =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    ...(currency === 'HUF' && { maximumFractionDigits: 0 }),
  }).format(amount / 100);
