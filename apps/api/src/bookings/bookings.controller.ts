import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  SerializeOptions,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type Availability,
  type AvailabilityQuery,
  availabilityQuerySchema,
  availabilitySchema,
  type DayReservations,
  dayReservationsSchema,
  type GuestDetails,
  guestDetailsSchema,
  type NewReservation,
  newReservationSchema,
  type Reservation,
  type ReservationList,
  reservationListSchema,
  type ReservationQuery,
  reservationQuerySchema,
  reservationSchema,
} from '@smartdine/contracts';
import type { Tenant } from '@smartdine/db';
import { z } from 'zod';
import {
  Access,
  CurrentTenant,
  Limit,
  type UserTenant,
} from '../auth/access.js';
import { ValidationException } from '../common/validation.exception.js';
import { BookingsService } from './bookings.service.js';

const id = { schema: z.uuid() };
const idempotencyKeySchema = z.object({
  'idempotency-key': z.string().regex(/^[\w-]{8,100}$/),
});

@ApiTags('bookings')
@Controller()
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Get('restaurants/:id/availability')
  @Access('visitor')
  @ApiOperation({ summary: 'The times of a day with the tables free at each' })
  @ApiOkResponse({ standardSchema: availabilitySchema })
  @SerializeOptions({ schema: availabilitySchema })
  getAvailability(
    @CurrentTenant() tenant: Tenant,
    @Param('id', id) restaurantId: string,
    @Query({ schema: availabilityQuerySchema }) { date }: AvailabilityQuery,
  ): Promise<Availability> {
    return this.bookings.availability(tenant, restaurantId, date);
  }

  @Post('restaurants/:id/reservations')
  @Limit({ max: 20, seconds: 60 })
  @ApiOperation({
    summary: 'Hold a table while the guest enters their details',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Send the same key when repeating the same request',
    schema: { type: 'string', pattern: '^[\\w-]{8,100}$' },
  })
  @ApiCreatedResponse({ standardSchema: reservationSchema })
  @SerializeOptions({ schema: reservationSchema })
  holdTable(
    @CurrentTenant() tenant: UserTenant,
    @Param('id', id) restaurantId: string,
    @Headers('idempotency-key') header: string | undefined,
    @Body({ schema: newReservationSchema }) wanted: NewReservation,
  ): Promise<Reservation> {
    const key = idempotencyKeySchema.safeParse({ 'idempotency-key': header });
    if (!key.success) throw new ValidationException(key.error.issues);
    return this.bookings.hold(
      tenant,
      restaurantId,
      key.data['idempotency-key'],
      wanted,
    );
  }

  @Post('reservations/:id/confirm')
  @HttpCode(200)
  // Keeps one visitor from filling restaurants, and leaves room for a shared address
  @Limit({ max: 40, seconds: 60 * 60 })
  @ApiOperation({ summary: 'Turn a hold into a reservation' })
  @ApiOkResponse({ standardSchema: reservationSchema })
  @SerializeOptions({ schema: reservationSchema })
  confirmReservation(
    @CurrentTenant() tenant: UserTenant,
    @Param('id', id) reservationId: string,
    @Body({ schema: guestDetailsSchema }) details: GuestDetails,
  ): Promise<Reservation> {
    return this.bookings.confirm(tenant, reservationId, details);
  }

  @Post('reservations/:id/cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel a hold or a reservation before it starts' })
  @ApiOkResponse({ standardSchema: reservationSchema })
  @SerializeOptions({ schema: reservationSchema })
  cancelReservation(
    @CurrentTenant() tenant: UserTenant,
    @Param('id', id) reservationId: string,
  ): Promise<Reservation> {
    return this.bookings.cancel(tenant, reservationId);
  }

  @Get('me/reservations')
  @ApiOperation({ summary: "The guest's own reservations" })
  @ApiOkResponse({ standardSchema: reservationListSchema })
  @SerializeOptions({ schema: reservationListSchema })
  listMyReservations(
    @CurrentTenant() tenant: UserTenant,
    @Query({ schema: reservationQuerySchema }) query: ReservationQuery,
  ): Promise<ReservationList> {
    return this.bookings.listOwn(tenant, query);
  }

  @Get('restaurants/:restaurantId/reservations')
  @Access('staff')
  @ApiOperation({ summary: "A day's reservations, for the restaurant's staff" })
  @ApiOkResponse({ standardSchema: dayReservationsSchema })
  @SerializeOptions({ schema: dayReservationsSchema })
  listDayReservations(
    @CurrentTenant() tenant: Tenant,
    @Param('restaurantId', id) restaurantId: string,
    @Query({ schema: availabilityQuerySchema }) { date }: AvailabilityQuery,
  ): Promise<DayReservations> {
    return this.bookings.listDay(tenant, restaurantId, date);
  }
}
