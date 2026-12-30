import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  SerializeOptions,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  type AddedClosure,
  addedClosureSchema,
  type CategoryInput,
  categoryInputSchema,
  type ClosureInput,
  closureInputSchema,
  type Created,
  createdSchema,
  type FloorPlanChange,
  floorPlanChangeSchema,
  type ItemChange,
  itemChangeSchema,
  type MemberList,
  memberListSchema,
  type MenuOrder,
  menuOrderSchema,
  type NewItem,
  newItemSchema,
  type NewMember,
  newMemberSchema,
  type OpeningHoursInput,
  openingHoursInputSchema,
  calendarDateSchema,
} from '@smartdine/contracts';
import { z } from 'zod';
import { Access, type Actor, CurrentActor, Limit } from '../auth/access.js';
import { FloorPlanService } from './floor-plan.service.js';
import { HoursService } from './hours.service.js';
import { MembersService } from './members.service.js';
import { MenuEditorService } from './menu-editor.service.js';

const id = { schema: z.uuid() };

@ApiTags('owner')
@ApiParam({ name: 'restaurantId', schema: { type: 'string', format: 'uuid' } })
@Access('owner')
@Controller('restaurants/:restaurantId')
export class OwnerController {
  constructor(
    private readonly menu: MenuEditorService,
    private readonly hours: HoursService,
    private readonly floorPlan: FloorPlanService,
    private readonly members: MembersService,
  ) {}

  @Post('menu/categories')
  @ApiOperation({ summary: 'Add a category at the end of the menu' })
  @ApiCreatedResponse({ standardSchema: createdSchema })
  @SerializeOptions({ schema: createdSchema })
  addCategory(
    @CurrentActor() actor: Actor,
    @Body({ schema: categoryInputSchema }) category: CategoryInput,
  ): Promise<Created> {
    return this.menu.addCategory(actor, category);
  }

  @Patch('menu/categories/:categoryId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Rename a category' })
  @ApiNoContentResponse()
  renameCategory(
    @CurrentActor() actor: Actor,
    @Param('categoryId', id) categoryId: string,
    @Body({ schema: categoryInputSchema }) category: CategoryInput,
  ): Promise<void> {
    return this.menu.renameCategory(actor, categoryId, category);
  }

  @Delete('menu/categories/:categoryId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a category and its dishes' })
  @ApiNoContentResponse()
  removeCategory(
    @CurrentActor() actor: Actor,
    @Param('categoryId', id) categoryId: string,
  ): Promise<void> {
    return this.menu.removeCategory(actor, categoryId);
  }

  @Post('menu/items')
  @ApiOperation({ summary: 'Add a dish at the end of a category' })
  @ApiCreatedResponse({ standardSchema: createdSchema })
  @SerializeOptions({ schema: createdSchema })
  addItem(
    @CurrentActor() actor: Actor,
    @Body({ schema: newItemSchema }) item: NewItem,
  ): Promise<Created> {
    return this.menu.addItem(actor, item);
  }

  @Patch('menu/items/:menuItemId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Change a dish. Bills keep the price it had' })
  @ApiNoContentResponse()
  changeItem(
    @CurrentActor() actor: Actor,
    @Param('menuItemId', id) itemId: string,
    @Body({ schema: itemChangeSchema }) change: ItemChange,
  ): Promise<void> {
    return this.menu.changeItem(actor, itemId, change);
  }

  @Delete('menu/items/:menuItemId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Remove a dish. Bills keep it' })
  @ApiNoContentResponse()
  removeItem(
    @CurrentActor() actor: Actor,
    @Param('menuItemId', id) itemId: string,
  ): Promise<void> {
    return this.menu.removeItem(actor, itemId);
  }

  @Put('menu/order')
  @HttpCode(204)
  @ApiOperation({ summary: 'Put the categories and dishes in a new order' })
  @ApiNoContentResponse()
  reorderMenu(
    @CurrentActor() actor: Actor,
    @Body({ schema: menuOrderSchema }) order: MenuOrder,
  ): Promise<void> {
    return this.menu.reorder(actor, order);
  }

  @Put('opening-hours')
  @HttpCode(204)
  @ApiOperation({ summary: 'Replace the weekly opening hours' })
  @ApiNoContentResponse()
  replaceOpeningHours(
    @CurrentActor() actor: Actor,
    @Body({ schema: openingHoursInputSchema }) hours: OpeningHoursInput,
  ): Promise<void> {
    return this.hours.replace(actor, hours);
  }

  @Post('closures')
  @ApiOperation({ summary: 'Close on one day. Its reservations stay' })
  @ApiCreatedResponse({ standardSchema: addedClosureSchema })
  @SerializeOptions({ schema: addedClosureSchema })
  addClosure(
    @CurrentActor() actor: Actor,
    @Body({ schema: closureInputSchema }) closure: ClosureInput,
  ): Promise<AddedClosure> {
    return this.hours.close(actor, closure);
  }

  @Delete('closures/:date')
  @HttpCode(204)
  @ApiOperation({ summary: 'Open on that day after all' })
  @ApiNoContentResponse()
  removeClosure(
    @CurrentActor() actor: Actor,
    @Param('date', { schema: calendarDateSchema }) date: string,
  ): Promise<void> {
    return this.hours.reopen(actor, date);
  }

  @Patch('floor-plan')
  @HttpCode(204)
  @ApiOperation({ summary: 'Add, change and remove tables in one step' })
  @ApiNoContentResponse()
  changeFloorPlan(
    @CurrentActor() actor: Actor,
    @Body({ schema: floorPlanChangeSchema }) change: FloorPlanChange,
  ): Promise<void> {
    return this.floorPlan.change(actor, change);
  }

  @Get('members')
  @ApiOperation({ summary: 'The accounts that belong to the restaurant' })
  @ApiOkResponse({ standardSchema: memberListSchema })
  @SerializeOptions({ schema: memberListSchema })
  listMembers(@CurrentActor() actor: Actor): Promise<MemberList> {
    return this.members.list(actor);
  }

  @Post('members')
  @HttpCode(204)
  // The list of members shows the name behind an address, so nobody may try many
  @Limit({ max: 20, seconds: 3600 })
  @ApiOperation({ summary: 'Let an account work at the restaurant' })
  @ApiNoContentResponse()
  addMember(
    @CurrentActor() actor: Actor,
    @Body({ schema: newMemberSchema }) member: NewMember,
  ): Promise<void> {
    return this.members.add(actor, member);
  }

  @Delete('members/:userId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Take an account’s access away' })
  @ApiNoContentResponse()
  removeMember(
    @CurrentActor() actor: Actor,
    @Param('userId', id) userId: string,
  ): Promise<void> {
    return this.members.remove(actor, userId);
  }
}
