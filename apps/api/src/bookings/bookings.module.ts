import { Module } from '@nestjs/common';
import { BookingsController } from './bookings.controller.js';
import { BookingsService } from './bookings.service.js';
import { LinkedReservationController } from './linked-reservation.controller.js';

@Module({
  controllers: [BookingsController, LinkedReservationController],
  providers: [BookingsService],
})
export class BookingsModule {}
