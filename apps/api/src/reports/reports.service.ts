import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  type AuditLog,
  type AuditQuery,
  type Report,
  type ReportQuery,
  serviceActions,
  settingsActions,
} from '@smartdine/contracts';
import { type Database, schema, withTenant } from '@smartdine/db';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Actor } from '../auth/access.js';
import { DATABASE } from '../common/database.module.js';
import {
  type ReportPeriod,
  revenueQuery,
  visitsQuery,
} from './report-queries.js';

const { auditLog, employees, restaurants, tables } = schema;

interface VisitRow extends Record<string, unknown> {
  date: string;
  hour: number;
  weekday: number;
  guests: number;
  visits: number;
  no_shows: number;
  due: number;
}

interface RevenueRow extends Record<string, unknown> {
  date: string;
  bills: number;
  revenue: number;
}

const actionsAbout = { service: serviceActions, settings: settingsActions };

@Injectable()
export class ReportsService {
  constructor(@Inject(DATABASE) private readonly db: Database) {}

  report(actor: Actor, { from, until }: ReportQuery): Promise<Report> {
    const { restaurantId } = actor;
    return withTenant(this.db, actor, async (tx) => {
      const [restaurant] = await tx
        .select({
          timeZone: restaurants.timeZone,
          currency: restaurants.currency,
        })
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId));
      const { timeZone, currency } = restaurant!;
      const first = Temporal.PlainDate.from(from);
      const length = first.until(until).days + 1;
      const period: ReportPeriod = {
        restaurantId,
        timeZone,
        from,
        before: first.add({ days: length }).toString(),
      };
      const { rows: visits } = await tx.execute<VisitRow>(visitsQuery(period));
      const { rows: bills } = await tx.execute<RevenueRow>(
        revenueQuery(period),
      );

      const guestsOn = Map.groupBy(visits, ({ date }) => date);
      const revenueOn = new Map(bills.map((row) => [row.date, row.revenue]));
      const byHour = Map.groupBy(
        visits,
        ({ weekday, hour }) => weekday * 24 + hour,
      );
      return {
        guests: total(visits, 'guests'),
        visits: total(visits, 'visits'),
        dueReservations: total(visits, 'due'),
        noShows: total(visits, 'no_shows'),
        revenue: { amount: total(bills, 'revenue'), currency },
        bills: total(bills, 'bills'),
        days: Array.from({ length }, (_, index) => {
          const date = first.add({ days: index }).toString();
          return {
            date,
            guests: total(guestsOn.get(date) ?? [], 'guests'),
            revenue: revenueOn.get(date) ?? 0,
          };
        }),
        hours: [...byHour.values()].map((rows) => ({
          weekday: rows[0]!.weekday,
          hour: rows[0]!.hour,
          guests: total(rows, 'guests'),
        })),
      };
    });
  }

  history(actor: Actor, { about, cursor, limit }: AuditQuery) {
    const { restaurantId } = actor;
    return withTenant(this.db, actor, async (tx): Promise<AuditLog> => {
      const [after] = cursor
        ? await tx
            .select({ id: auditLog.id })
            .from(auditLog)
            .where(eq(auditLog.id, cursor))
        : [];
      if (cursor && !after) throw new NotFoundException();
      const place = sql`(${auditLog.createdAt}, ${auditLog.id})`;
      const page = tx
        .select()
        .from(auditLog)
        .where(
          and(
            eq(auditLog.restaurantId, restaurantId),
            about && inArray(auditLog.action, [...actionsAbout[about]]),
            after &&
              sql`${place} < (SELECT created_at, id FROM audit_log WHERE id = ${after.id})`,
          ),
        )
        .orderBy(desc(auditLog.createdAt), desc(auditLog.id))
        .limit(limit + 1)
        .as('page');
      // The subject is a reservation, a bill, a round or an item. Only one of them has its id.
      const rows = await tx
        .select({
          id: page.id,
          action: page.action,
          createdAt: page.createdAt,
          details: page.details,
          employee: employees.name,
          account: sql<string | null>`member.name`,
          table: sql<string | null>`(
            SELECT ${tables.label} FROM ${tables} WHERE ${tables.id} = coalesce(
              (SELECT table_id FROM reservations WHERE id = ${page.subjectId}),
              (SELECT table_id FROM tabs WHERE id = ${page.subjectId}),
              (SELECT tabs.table_id FROM tickets JOIN tabs ON tabs.id = tickets.tab_id WHERE tickets.id = ${page.subjectId}),
              (SELECT tabs.table_id FROM ticket_items JOIN tickets ON tickets.id = ticket_items.ticket_id JOIN tabs ON tabs.id = tickets.tab_id WHERE ticket_items.id = ${page.subjectId})
            )
          )`,
        })
        .from(page)
        .leftJoin(employees, eq(employees.id, page.employeeId))
        .leftJoin(
          sql`restaurant_members() AS member`,
          sql`member.user_id = ${page.userId}`,
        )
        .orderBy(desc(page.createdAt), desc(page.id));
      const items = rows.slice(0, limit);
      return {
        items: items.map((row) => ({
          ...row,
          createdAt: row.createdAt.toISOString(),
        })),
        nextCursor: rows.length > limit ? items.at(-1)!.id : null,
      };
    });
  }
}

function total<Key extends string>(rows: Record<Key, number>[], key: Key) {
  return rows.reduce((sum, row) => sum + row[key], 0);
}
