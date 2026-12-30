import {
  Controller,
  Get,
  Param,
  Query,
  SerializeOptions,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  menuSchema,
  restaurantFacetsSchema,
  restaurantListSchema,
  restaurantQuerySchema,
  restaurantSchema,
  type Menu,
  type Restaurant,
  type RestaurantFacets,
  type RestaurantList,
  type RestaurantQuery,
} from '@smartdine/contracts';
import type { Tenant } from '@smartdine/db';
import { z } from 'zod';
import { Access, CurrentTenant } from '../auth/access.js';
import { RestaurantsService } from './restaurants.service.js';

@Access('public')
@ApiTags('restaurants')
@Controller('restaurants')
export class RestaurantsController {
  constructor(private readonly restaurants: RestaurantsService) {}

  @Get()
  @ApiOperation({ summary: 'Search the published restaurants' })
  @ApiOkResponse({ standardSchema: restaurantListSchema })
  @SerializeOptions({ schema: restaurantListSchema })
  listRestaurants(
    @Query({ schema: restaurantQuerySchema }) query: RestaurantQuery,
  ): Promise<RestaurantList> {
    return this.restaurants.list(query);
  }

  @Get('facets')
  @ApiOperation({ summary: 'How many restaurants each city and cuisine has' })
  @ApiOkResponse({ standardSchema: restaurantFacetsSchema })
  @SerializeOptions({ schema: restaurantFacetsSchema })
  getRestaurantFacets(): Promise<RestaurantFacets> {
    return this.restaurants.facets();
  }

  @Get(':slug')
  @Access('visitor')
  @ApiOperation({ summary: 'A restaurant with its hours and floor plan' })
  @ApiOkResponse({ standardSchema: restaurantSchema })
  @SerializeOptions({ schema: restaurantSchema })
  getRestaurant(
    @CurrentTenant() tenant: Tenant,
    @Param('slug') slug: string,
  ): Promise<Restaurant> {
    return this.restaurants.findBySlug(tenant, slug);
  }

  @Get(':id/menu')
  @Access('visitor')
  @ApiOperation({ summary: 'The menu of a restaurant' })
  @ApiOkResponse({ standardSchema: menuSchema })
  @SerializeOptions({ schema: menuSchema })
  getMenu(
    @CurrentTenant() tenant: Tenant,
    @Param('id', { schema: z.uuid() }) id: string,
  ): Promise<Menu> {
    return this.restaurants.menu(tenant, id);
  }
}
