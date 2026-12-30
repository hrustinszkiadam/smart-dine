import { Module } from '@nestjs/common';
import { RestaurantsModule } from '../restaurants/restaurants.module.js';
import {
  TableCodesController,
  TableSessionController,
} from './table-sessions.controller.js';
import { TableSessionsService } from './table-sessions.service.js';

@Module({
  imports: [RestaurantsModule],
  controllers: [TableCodesController, TableSessionController],
  providers: [TableSessionsService],
})
export class TableSessionsModule {}
