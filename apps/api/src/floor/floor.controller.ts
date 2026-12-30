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
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  type Floor,
  floorSchema,
  type WalkIn,
  walkInSchema,
} from '@smartdine/contracts';
import { z } from 'zod';
import { Access, type Actor, CurrentActor } from '../auth/access.js';
import { FloorService } from './floor.service.js';

const id = { schema: z.uuid() };

@ApiTags('floor')
@ApiParam({ name: 'restaurantId', schema: { type: 'string', format: 'uuid' } })
@Access('kiosk')
@Controller('restaurants/:restaurantId')
export class FloorController {
  constructor(private readonly floor: FloorService) {}

  @Get('floor')
  @ApiOperation({ summary: 'Tables, open bills and arriving guests' })
  @ApiOkResponse({ standardSchema: floorSchema })
  @SerializeOptions({ schema: floorSchema })
  getFloor(@CurrentActor() actor: Actor): Promise<Floor> {
    return this.floor.read(actor);
  }

  @Post('reservations/:reservationId/seat')
  @HttpCode(204)
  @ApiOperation({ summary: 'Seat the guests of a reservation' })
  @ApiNoContentResponse()
  seatReservation(
    @CurrentActor() actor: Actor,
    @Param('reservationId', id) reservationId: string,
  ): Promise<void> {
    return this.floor.seat(actor, reservationId);
  }

  @Post('reservations/:reservationId/no-show')
  @HttpCode(204)
  @ApiOperation({
    summary: 'Record that the guests of a reservation never came',
  })
  @ApiNoContentResponse()
  markNoShow(
    @CurrentActor() actor: Actor,
    @Param('reservationId', id) reservationId: string,
  ): Promise<void> {
    return this.floor.markNoShow(actor, reservationId);
  }

  @Post('walk-ins')
  @HttpCode(204)
  @ApiOperation({ summary: 'Seat guests who came without a reservation' })
  @ApiNoContentResponse()
  seatWalkIn(
    @CurrentActor() actor: Actor,
    @Body({ schema: walkInSchema }) walkIn: WalkIn,
  ): Promise<void> {
    return this.floor.seatWalkIn(actor, walkIn);
  }
}
