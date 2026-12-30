import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  SerializeOptions,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  type ManagedRestaurantList,
  managedRestaurantListSchema,
  type Publication,
  publicationSchema,
} from '@smartdine/contracts';
import { z } from 'zod';
import { Access, CurrentTenant, type UserTenant } from '../auth/access.js';
import { AdminService } from './admin.service.js';

@ApiTags('admin')
@Access('admin')
@Controller('admin/restaurants')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get()
  @ApiOperation({ summary: 'Every restaurant, also the hidden ones' })
  @ApiOkResponse({ standardSchema: managedRestaurantListSchema })
  @SerializeOptions({ schema: managedRestaurantListSchema })
  listManagedRestaurants(
    @CurrentTenant() tenant: UserTenant,
  ): Promise<ManagedRestaurantList> {
    return this.admin.list(tenant);
  }

  @Patch(':managedId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Publish or hide a restaurant' })
  @ApiNoContentResponse()
  publishRestaurant(
    @CurrentTenant() tenant: UserTenant,
    @Param('managedId', { schema: z.uuid() }) id: string,
    @Body({ schema: publicationSchema }) publication: Publication,
  ): Promise<void> {
    return this.admin.publish(tenant, id, publication);
  }
}
