import {
  Controller,
  Get,
  HttpCode,
  Post,
  SerializeOptions,
} from '@nestjs/common';
import {
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type Checkout,
  checkoutSchema,
  type Reservation,
  reservationSchema,
  reservationTokenHeader,
} from '@smartdine/contracts';
import {
  Access,
  CurrentReservationId,
  CurrentTenant,
  Limit,
  type UserTenant,
} from '../auth/access.js';
import { BookingsService } from './bookings.service.js';

/** For links in emails, which may open in a browser without the guest's session. */
@ApiTags('bookings')
@ApiHeader({
  name: reservationTokenHeader,
  required: true,
  description: 'The token from the link',
})
@Access('reservation')
@Controller('linked-reservation')
export class LinkedReservationController {
  constructor(private readonly bookings: BookingsService) {}

  @Get()
  @ApiOperation({ summary: 'The reservation that the link belongs to' })
  @ApiOkResponse({ standardSchema: reservationSchema })
  @SerializeOptions({ schema: reservationSchema })
  getLinkedReservation(
    @CurrentTenant() guest: UserTenant,
    @CurrentReservationId() id: string,
  ): Promise<Reservation> {
    return this.bookings.readOwn(guest, id);
  }

  @Post('accept')
  @HttpCode(200)
  @Limit({ max: 40, seconds: 60 * 60 })
  @ApiOperation({ summary: 'Accept the table that the waitlist offered' })
  @ApiOkResponse({ standardSchema: reservationSchema })
  @SerializeOptions({ schema: reservationSchema })
  acceptOffer(
    @CurrentTenant() guest: UserTenant,
    @CurrentReservationId() id: string,
  ): Promise<Reservation> {
    return this.bookings.confirm(guest, id);
  }

  @Post('checkout')
  @HttpCode(200)
  @Limit({ max: 40, seconds: 60 * 60 })
  @ApiOperation({ summary: "Open Stripe's page for the deposit" })
  @ApiOkResponse({ standardSchema: checkoutSchema })
  @SerializeOptions({ schema: checkoutSchema })
  payLinkedDeposit(
    @CurrentTenant() guest: UserTenant,
    @CurrentReservationId() id: string,
  ): Promise<Checkout> {
    return this.bookings.payDeposit(guest, id);
  }

  @Post('cancel')
  @HttpCode(200)
  @ApiOperation({ summary: 'Cancel the reservation, or decline the offer' })
  @ApiOkResponse({ standardSchema: reservationSchema })
  @SerializeOptions({ schema: reservationSchema })
  cancelLinkedReservation(
    @CurrentTenant() guest: UserTenant,
    @CurrentReservationId() id: string,
  ): Promise<Reservation> {
    return this.bookings.cancel(guest, id);
  }
}
