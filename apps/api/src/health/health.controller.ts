import {
  Controller,
  Get,
  HttpStatus,
  Res,
  SerializeOptions,
  VERSION_NEUTRAL,
} from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  healthSchema,
  readinessSchema,
  type Health,
  type Readiness,
} from '@smartdine/contracts';
import type { Response } from 'express';
import { Access } from '../auth/access.js';
import { HealthService } from './health.service.js';

@Access('public')
@ApiTags('health')
@Controller({ version: VERSION_NEUTRAL })
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get('health')
  @ApiOperation({ summary: 'The process is running' })
  @ApiOkResponse({ standardSchema: healthSchema })
  @SerializeOptions({ schema: healthSchema })
  getHealth(): Health {
    return this.health.getHealth();
  }

  @Get('ready')
  @ApiOperation({ summary: 'The database and Redis answer' })
  @ApiOkResponse({ standardSchema: readinessSchema })
  @ApiServiceUnavailableResponse({ standardSchema: readinessSchema })
  @SerializeOptions({ schema: readinessSchema })
  async getReadiness(
    @Res({ passthrough: true }) response: Response,
  ): Promise<Readiness> {
    const readiness = await this.health.getReadiness();
    if (readiness.status !== 'ready') {
      response.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return readiness;
  }
}
