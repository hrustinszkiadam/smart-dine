import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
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
  type EmployeeChange,
  employeeChangeSchema,
  type EmployeeList,
  employeeListSchema,
  employeeSchema,
  type Kiosk,
  kioskSchema,
  type NewEmployee,
  newEmployeeSchema,
  type Unlock,
  unlockSchema,
} from '@smartdine/contracts';
import type { Response } from 'express';
import { z } from 'zod';
import { Access, type Actor, CurrentActor } from '../auth/access.js';
import { ENV, type Env } from '../config/env.js';
import { clearKioskCookie, setKioskCookie } from './kiosk-cookie.js';
import { KioskService } from './kiosk.service.js';

@ApiTags('kiosk')
@ApiParam({ name: 'restaurantId', schema: { type: 'string', format: 'uuid' } })
@Access('staff')
@Controller('restaurants/:restaurantId')
export class KioskController {
  constructor(
    private readonly kiosk: KioskService,
    @Inject(ENV) private readonly env: Env,
  ) {}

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
    const employee = await this.kiosk.unlock(actor, pin);
    setKioskCookie(response, this.env, { ...actor, employeeId: employee.id });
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
    clearKioskCookie(response, this.env, actor.restaurantId);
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

  @Get('employees')
  @Access('owner')
  @ApiOperation({ summary: 'The employees who can open the kiosk' })
  @ApiOkResponse({ standardSchema: employeeListSchema })
  @SerializeOptions({ schema: employeeListSchema })
  listEmployees(@CurrentActor() actor: Actor): Promise<EmployeeList> {
    return this.kiosk.listEmployees(actor);
  }

  @Patch('employees/:employeeId')
  @Access('owner')
  @HttpCode(204)
  @ApiOperation({ summary: 'Rename an employee or replace their PIN' })
  @ApiNoContentResponse()
  changeEmployee(
    @CurrentActor() actor: Actor,
    @Param('employeeId', { schema: z.uuid() }) employeeId: string,
    @Body({ schema: employeeChangeSchema }) change: EmployeeChange,
  ): Promise<void> {
    return this.kiosk.changeEmployee(actor, employeeId, change);
  }

  @Delete('employees/:employeeId')
  @Access('owner')
  @HttpCode(204)
  @ApiOperation({ summary: 'Take an employee’s PIN away for good' })
  @ApiNoContentResponse()
  deactivateEmployee(
    @CurrentActor() actor: Actor,
    @Param('employeeId', { schema: z.uuid() }) employeeId: string,
  ): Promise<void> {
    return this.kiosk.deactivateEmployee(actor, employeeId);
  }
}
