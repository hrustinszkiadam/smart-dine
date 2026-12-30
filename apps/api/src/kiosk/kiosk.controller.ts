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
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  type Employee,
  employeeSchema,
  type Kiosk,
  kioskSchema,
  type NewEmployee,
  newEmployeeSchema,
  type Unlock,
  unlockSchema,
} from '@smartdine/contracts';
import type { CookieOptions, Response } from 'express';
import { Access, type Actor, CurrentActor } from '../auth/access.js';
import { ENV, type Env, siteOrigins } from '../config/env.js';
import { KioskService } from './kiosk.service.js';
import { kioskCookie, kioskMilliseconds } from './pin.js';

@ApiTags('kiosk')
@ApiParam({ name: 'restaurantId', schema: { type: 'string', format: 'uuid' } })
@Access('staff')
@Controller('restaurants/:restaurantId')
export class KioskController {
  private readonly isSecure: boolean;

  constructor(
    private readonly kiosk: KioskService,
    @Inject(ENV) env: Env,
  ) {
    this.isSecure = siteOrigins(env)[0].startsWith('https:');
  }

  @Get('kiosk')
  @ApiOperation({ summary: 'Which employee is using this kiosk' })
  @ApiOkResponse({ standardSchema: kioskSchema })
  @SerializeOptions({ schema: kioskSchema })
  getKiosk(@CurrentActor() { employee }: Actor): Kiosk {
    return { employee };
  }

  @Post('kiosk/unlock')
  @HttpCode(200)
  @ApiOperation({ summary: 'Open the kiosk for the employee with this PIN' })
  @ApiOkResponse({ standardSchema: kioskSchema })
  @SerializeOptions({ schema: kioskSchema })
  async unlockKiosk(
    @CurrentActor() actor: Actor,
    @Body({ schema: unlockSchema }) { pin }: Unlock,
    @Res({ passthrough: true }) response: Response,
  ): Promise<Kiosk> {
    const { employee, token } = await this.kiosk.unlock(actor, pin);
    response.cookie(kioskCookie, token, {
      ...this.cookieOptions(actor),
      maxAge: kioskMilliseconds,
    });
    return { employee };
  }

  @Post('kiosk/lock')
  @HttpCode(204)
  @ApiOperation({ summary: 'Lock the kiosk' })
  @ApiNoContentResponse()
  lockKiosk(
    @CurrentActor() actor: Actor,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.clearCookie(kioskCookie, this.cookieOptions(actor));
  }

  @Post('employees')
  @Access('owner')
  @ApiOperation({ summary: 'Add an employee with a PIN of their own' })
  @ApiCreatedResponse({ standardSchema: employeeSchema })
  @SerializeOptions({ schema: employeeSchema })
  addEmployee(
    @CurrentActor() actor: Actor,
    @Body({ schema: newEmployeeSchema }) employee: NewEmployee,
  ): Promise<Employee> {
    return this.kiosk.addEmployee(actor, employee);
  }

  /** The path keeps the kiosks of two restaurants in one browser apart. */
  private cookieOptions({ restaurantId }: Actor): CookieOptions {
    return {
      httpOnly: true,
      secure: this.isSecure,
      sameSite: 'lax',
      path: `/api/v1/restaurants/${restaurantId}`,
    };
  }
}
