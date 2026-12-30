import { Module } from '@nestjs/common';
import { CleanupService } from './cleanup.service.js';
import { MaintenanceController } from './maintenance.controller.js';

@Module({
  controllers: [MaintenanceController],
  providers: [CleanupService],
})
export class MaintenanceModule {}
