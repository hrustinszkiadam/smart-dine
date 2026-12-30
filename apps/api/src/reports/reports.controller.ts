import { Controller, Get, Query, SerializeOptions } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import {
  type AuditLog,
  auditLogSchema,
  type AuditQuery,
  auditQuerySchema,
  type Report,
  type ReportQuery,
  reportQuerySchema,
  reportSchema,
} from '@smartdine/contracts';
import { Access, type Actor, CurrentActor } from '../auth/access.js';
import { ReportsService } from './reports.service.js';

@ApiTags('owner')
@ApiParam({ name: 'restaurantId', schema: { type: 'string', format: 'uuid' } })
@Access('owner')
@Controller('restaurants/:restaurantId')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('reports')
  @ApiOperation({ summary: 'Guests, revenue, no-shows and busy hours' })
  @ApiOkResponse({ standardSchema: reportSchema })
  @SerializeOptions({ schema: reportSchema })
  getReport(
    @CurrentActor() actor: Actor,
    @Query({ schema: reportQuerySchema }) query: ReportQuery,
  ): Promise<Report> {
    return this.reports.report(actor, query);
  }

  @Get('audit-log')
  @ApiOperation({ summary: 'Who changed what, the latest first' })
  @ApiOkResponse({ standardSchema: auditLogSchema })
  @SerializeOptions({ schema: auditLogSchema })
  listHistory(
    @CurrentActor() actor: Actor,
    @Query({ schema: auditQuerySchema }) query: AuditQuery,
  ): Promise<AuditLog> {
    return this.reports.history(actor, query);
  }
}
