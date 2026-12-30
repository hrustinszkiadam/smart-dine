import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  SerializeOptions,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type NewWaitlistEntry,
  newWaitlistEntrySchema,
  type Waitlist,
  type WaitlistEntry,
  waitlistEntrySchema,
  waitlistSchema,
} from '@smartdine/contracts';
import { z } from 'zod';
import { CurrentTenant, Limit, type UserTenant } from '../auth/access.js';
import { WaitlistService } from './waitlist.service.js';

const id = { schema: z.uuid() };

@ApiTags('bookings')
@Controller()
export class WaitlistController {
  constructor(private readonly waitlist: WaitlistService) {}

  @Post('restaurants/:id/waitlist')
  // Each entry may hold a table and send an email
  @Limit({ max: 20, seconds: 60 * 60 })
  @ApiOperation({ summary: 'Wait for a table that suits, on one day' })
  @ApiCreatedResponse({ standardSchema: waitlistEntrySchema })
  @SerializeOptions({ schema: waitlistEntrySchema })
  joinWaitlist(
    @CurrentTenant() tenant: UserTenant,
    @Param('id', id) restaurantId: string,
    @Body({ schema: newWaitlistEntrySchema }) entry: NewWaitlistEntry,
  ): Promise<WaitlistEntry> {
    return this.waitlist.join(tenant, restaurantId, entry);
  }

  @Get('me/waitlist')
  @ApiOperation({ summary: 'Where the guest is waiting or has an offer' })
  @ApiOkResponse({ standardSchema: waitlistSchema })
  @SerializeOptions({ schema: waitlistSchema })
  listMyWaitlist(@CurrentTenant() tenant: UserTenant): Promise<Waitlist> {
    return this.waitlist.listOwn(tenant);
  }

  @Post('waitlist/:id/cancel')
  @HttpCode(204)
  @ApiOperation({ summary: 'Stop waiting' })
  @ApiNoContentResponse()
  leaveWaitlist(
    @CurrentTenant() tenant: UserTenant,
    @Param('id', id) entryId: string,
  ): Promise<void> {
    return this.waitlist.leave(tenant, entryId);
  }
}
