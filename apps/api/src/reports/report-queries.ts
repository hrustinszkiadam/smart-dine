import { sql, type SQL } from 'drizzle-orm';

export interface ReportPeriod {
  restaurantId: string;
  timeZone: string;
  from: string;
  /** The first day that is no longer part of the period. */
  before: string;
}

/** Midnight at the restaurant, as a moment that an index can be searched for. */
const midnight = (day: string, timeZone: string) =>
  sql`(${day}::date::timestamp AT TIME ZONE ${timeZone})`;

/** Guests by the day and hour they arrived, and the reservations that were due. */
export const visitsQuery = ({
  restaurantId,
  timeZone,
  from,
  before,
}: ReportPeriod): SQL => sql`
  SELECT to_char(arrival.hour, 'YYYY-MM-DD') AS date,
    extract(hour FROM arrival.hour)::int AS hour,
    extract(isodow FROM arrival.hour)::int AS weekday,
    coalesce(sum(party_size) FILTER (WHERE status <> 'no_show'), 0)::int AS guests,
    count(*) FILTER (WHERE status <> 'no_show')::int AS visits,
    count(*) FILTER (WHERE status = 'no_show')::int AS no_shows,
    count(confirmed_at)::int AS due
  FROM (
    SELECT date_trunc('hour', starts_at AT TIME ZONE ${timeZone}) AS hour,
      party_size, status, confirmed_at
    FROM reservations
    WHERE restaurant_id = ${restaurantId}
      AND starts_at >= ${midnight(from, timeZone)}
      AND starts_at < ${midnight(before, timeZone)}
      AND status IN ('seated', 'completed', 'no_show')
  ) AS arrival
  GROUP BY arrival.hour`;

/** What the closed bills of each day add up to, by the day they were opened. */
export const revenueQuery = ({
  restaurantId,
  timeZone,
  from,
  before,
}: ReportPeriod): SQL => sql`
  WITH bill AS (
    SELECT id, (opened_at AT TIME ZONE ${timeZone})::date AS day
    FROM tabs
    WHERE restaurant_id = ${restaurantId}
      AND opened_at >= ${midnight(from, timeZone)}
      AND opened_at < ${midnight(before, timeZone)}
      AND status = 'closed'
  ), income AS (
    SELECT bill.day, sum(item.price::bigint * item.quantity) AS amount
    FROM bill
    JOIN tickets ON tickets.tab_id = bill.id
    JOIN ticket_items AS item ON item.ticket_id = tickets.id
    WHERE item.status <> 'voided'
    GROUP BY bill.day
  )
  SELECT bill.day::text AS date, count(*)::int AS bills,
    coalesce(max(income.amount), 0)::float8 AS revenue
  FROM bill
  LEFT JOIN income ON income.day = bill.day
  GROUP BY bill.day`;
