import { Module } from '@nestjs/common';
import { CleanupService } from './cleanup.service.js';
import { WaitlistModule } from '../waitlist/waitlist.module.js';
import { MaintenanceController } from './maintenance.controller.js';

@Module({
  imports: [WaitlistModule],
  controllers: [MaintenanceController],
  providers: [CleanupService],
})
export class MaintenanceModule {}
