import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Post,
  Res,
  SerializeOptions,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type CurrentDemo,
  currentDemoSchema,
  type NewDemo,
  newDemoSchema,
} from '@smartdine/contracts';
import type { Tenant } from '@smartdine/db';
import type { Response } from 'express';
import {
  Access,
  CurrentSessionId,
  CurrentTenant,
  Limit,
  type UserTenant,
} from '../auth/access.js';
import { ENV, type Env } from '../config/env.js';
import { setKioskCookie } from '../kiosk/kiosk-cookie.js';
import { DemoService } from './demo.service.js';

@ApiTags('demo')
@Controller('demo')
export class DemoController {
  constructor(
    private readonly demos: DemoService,
    @Inject(ENV) private readonly env: Env,
  ) {}

  @Get()
  @Access('visitor')
  @ApiOperation({ summary: "The visitor's demo restaurant and their progress" })
  @ApiOkResponse({ standardSchema: currentDemoSchema })
  @SerializeOptions({ schema: currentDemoSchema })
  async getDemo(@CurrentTenant() { userId }: Tenant): Promise<CurrentDemo> {
    return { demo: userId ? await this.demos.find(userId) : null };
  }

  @Post()
  @HttpCode(200)
  @Limit({ max: 20, seconds: 60 * 60 })
  @ApiOperation({ summary: 'Open a private demo restaurant with its kiosks' })
  @ApiOkResponse({ standardSchema: currentDemoSchema })
  @SerializeOptions({ schema: currentDemoSchema })
  createDemo(
    @CurrentTenant() { userId }: UserTenant,
    @CurrentSessionId() sessionId: string,
    @Body({ schema: newDemoSchema }) { locale }: NewDemo,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CurrentDemo> {
    return this.open(response, { userId, sessionId }, () =>
      this.demos.create(userId, locale),
    );
  }

  @Post('reset')
  @HttpCode(200)
  @Limit({ max: 10, seconds: 60 * 60 })
  @ApiOperation({ summary: 'Replace the demo restaurant with a fresh one' })
  @ApiOkResponse({ standardSchema: currentDemoSchema })
  @SerializeOptions({ schema: currentDemoSchema })
  resetDemo(
    @CurrentTenant() { userId }: UserTenant,
    @CurrentSessionId() sessionId: string,
    @Body({ schema: newDemoSchema }) { locale }: NewDemo,
    @Res({ passthrough: true }) response: Response,
  ): Promise<CurrentDemo> {
    return this.open(response, { userId, sessionId }, () =>
      this.demos.reset(userId, locale),
    );
  }

  private async open(
    response: Response,
    { userId, sessionId }: { userId: string; sessionId: string },
    prepare: () => Promise<{ restaurantId: string; employeeId: string }>,
  ): Promise<CurrentDemo> {
    const { restaurantId, employeeId } = await prepare();
    setKioskCookie(response, this.env, { restaurantId, sessionId, employeeId });
    return { demo: await this.demos.find(userId) };
  }
}
