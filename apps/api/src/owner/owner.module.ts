import { Module } from '@nestjs/common';
import { FloorPlanService } from './floor-plan.service.js';
import { HoursService } from './hours.service.js';
import { MembersService } from './members.service.js';
import { MenuEditorService } from './menu-editor.service.js';
import { OwnerController } from './owner.controller.js';

@Module({
  controllers: [OwnerController],
  providers: [
    FloorPlanService,
    HoursService,
    MembersService,
    MenuEditorService,
  ],
})
export class OwnerModule {}
