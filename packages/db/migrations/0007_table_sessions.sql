CREATE TABLE "table_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"tab_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "table_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "table_sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "request_id" text;--> statement-breakpoint
ALTER TABLE "table_sessions" ADD CONSTRAINT "table_sessions_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "table_sessions" ADD CONSTRAINT "table_sessions_tab_fk" FOREIGN KEY ("tab_id","restaurant_id") REFERENCES "public"."tabs"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "table_sessions_tab_idx" ON "table_sessions" USING btree ("tab_id");--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_request" UNIQUE("tab_id","request_id");--> statement-breakpoint
-- The bill that the phone's token belongs to, for as long as the bill isn't closed.
CREATE FUNCTION app_tab_id() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT tabs.id FROM public.table_sessions
    JOIN public.tabs ON tabs.id = table_sessions.tab_id
    WHERE table_sessions.token_hash = nullif(current_setting('app.table_token_hash', true), '')
      AND tabs.status <> 'closed'
  $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_tab_id() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_tab_id() TO smartdine_app;--> statement-breakpoint
-- Members may also book at a restaurant that isn't published, which every demo is.
CREATE OR REPLACE FUNCTION free_tables(wanted_restaurant uuid, starts timestamptz[], stay interval)
  RETURNS TABLE (starts_at timestamptz, table_ids uuid[])
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT slot.starts_at,
      coalesce(array_agg(t.id) FILTER (WHERE t.id IS NOT NULL), '{}')
    FROM unnest(starts) AS slot (starts_at)
    LEFT JOIN public.tables t
      ON t.restaurant_id = wanted_restaurant
      AND EXISTS (
        SELECT 1 FROM public.restaurants
        WHERE id = wanted_restaurant
          AND (
            is_published
            OR id IN (
              SELECT restaurant_id FROM public.memberships
              WHERE user_id = public.app_user_id()
            )
          )
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.reservations r
        WHERE r.table_id = t.id
          AND tstzrange(r.starts_at, r.ends_at, '[)')
            && tstzrange(slot.starts_at, slot.starts_at + stay, '[)')
          AND (
            r.status IN ('confirmed', 'seated')
            OR r.status = 'held'
              AND r.hold_expires_at > now()
              AND r.user_id IS DISTINCT FROM public.app_user_id()
          )
      )
    GROUP BY slot.starts_at
  $$;--> statement-breakpoint
CREATE POLICY "tabs_guest_read" ON "tabs" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (id = (SELECT app_tab_id()));--> statement-breakpoint
CREATE POLICY "tabs_guest_lock" ON "tabs" AS PERMISSIVE FOR UPDATE TO "smartdine_app" USING (id = (SELECT app_tab_id())) WITH CHECK (false);--> statement-breakpoint
CREATE POLICY "ticket_items_guest_read" ON "ticket_items" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (ticket_id IN (SELECT id FROM tickets WHERE tab_id = (SELECT app_tab_id())));--> statement-breakpoint
CREATE POLICY "ticket_items_guest_add" ON "ticket_items" AS PERMISSIVE FOR INSERT TO "smartdine_app" WITH CHECK (ticket_id IN (SELECT id FROM tickets WHERE tab_id = (SELECT app_tab_id())) AND status = 'queued');--> statement-breakpoint
CREATE POLICY "tickets_guest_read" ON "tickets" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (tab_id = (SELECT app_tab_id()));--> statement-breakpoint
CREATE POLICY "tickets_guest_add" ON "tickets" AS PERMISSIVE FOR INSERT TO "smartdine_app" WITH CHECK (tab_id = (SELECT app_tab_id()) AND source = 'guest');--> statement-breakpoint
CREATE POLICY "table_sessions_member" ON "table_sessions" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
ALTER POLICY "closures_read" ON "closures" TO smartdine_app USING (restaurant_id IN (SELECT id FROM restaurants));--> statement-breakpoint
ALTER POLICY "menu_categories_read" ON "menu_categories" TO smartdine_app USING (restaurant_id IN (SELECT id FROM restaurants));--> statement-breakpoint
ALTER POLICY "menu_items_read" ON "menu_items" TO smartdine_app USING (restaurant_id IN (SELECT id FROM restaurants));--> statement-breakpoint
ALTER POLICY "opening_hours_read" ON "opening_hours" TO smartdine_app USING (restaurant_id IN (SELECT id FROM restaurants));--> statement-breakpoint
ALTER POLICY "restaurants_read" ON "restaurants" TO smartdine_app USING (is_published OR id IN (SELECT restaurant_id FROM memberships WHERE user_id = (SELECT app_user_id())) OR id IN (SELECT restaurant_id FROM tabs WHERE id = (SELECT app_tab_id())));--> statement-breakpoint
ALTER POLICY "tables_read" ON "tables" TO smartdine_app USING (restaurant_id IN (SELECT id FROM restaurants));--> statement-breakpoint
ALTER POLICY "reservations_guest_hold" ON "reservations" TO smartdine_app WITH CHECK (user_id = (SELECT app_user_id()) AND status = 'held' AND restaurant_id IN (SELECT id FROM restaurants));--> statement-breakpoint
ALTER POLICY "outbox_add" ON "outbox" TO smartdine_app WITH CHECK (restaurant_id = (SELECT app_restaurant_id()) OR restaurant_id IN (SELECT id FROM restaurants));