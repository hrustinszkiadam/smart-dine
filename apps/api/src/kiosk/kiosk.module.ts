import { Module } from '@nestjs/common';
import { KioskController } from './kiosk.controller.js';
import { KioskService } from './kiosk.service.js';

@Module({ controllers: [KioskController], providers: [KioskService] })
export class KioskModule {}
