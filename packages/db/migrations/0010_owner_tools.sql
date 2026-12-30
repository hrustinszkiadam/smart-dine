ALTER TABLE "tables" DROP CONSTRAINT "tables_label";--> statement-breakpoint
ALTER TABLE "tables" ADD COLUMN "removed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- Requests can't read `users`, so this answers for them.
CREATE FUNCTION app_is_admin() RETURNS boolean
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT EXISTS (
      SELECT 1 FROM public.users WHERE id = public.app_user_id() AND is_admin
    )
  $$;--> statement-breakpoint
-- Where the guest has a reservation or waits for a table. A policy can't look there itself, because
-- the policies of those tables look at restaurants.
CREATE FUNCTION app_visited_restaurant_ids() RETURNS SETOF uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT restaurant_id FROM public.reservations WHERE user_id = public.app_user_id()
    UNION
    SELECT restaurant_id FROM public.waitlist_entries WHERE user_id = public.app_user_id()
  $$;--> statement-breakpoint
-- The restaurant of the request, but only if its owner asks.
CREATE FUNCTION app_owned_restaurant_id() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT restaurant_id FROM public.memberships
    WHERE user_id = public.app_user_id()
      AND restaurant_id = public.app_restaurant_id()
      AND role = 'owner'
  $$;--> statement-breakpoint
CREATE FUNCTION restaurant_members()
  RETURNS TABLE (user_id uuid, name text, email text, role text)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT u.id, u.name, u.email, m.role
    FROM public.memberships m
    JOIN public.users u ON u.id = m.user_id
    WHERE m.restaurant_id = public.app_owned_restaurant_id()
  $$;--> statement-breakpoint
-- Returns nothing when nobody has signed in with this address. Owners can't change their own role,
-- so removing members never takes the last owner. Deleting an account still can.
CREATE FUNCTION add_member(wanted_email text, wanted_role text) RETURNS SETOF uuid
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
    INSERT INTO public.memberships AS m (user_id, restaurant_id, role)
    SELECT u.id, owned.id, wanted_role
    FROM public.users u, public.app_owned_restaurant_id() AS owned (id)
    WHERE u.email = lower(wanted_email)
      AND u.email_verified
      AND NOT u.is_anonymous
      AND owned.id IS NOT NULL
    ON CONFLICT (user_id, restaurant_id) DO UPDATE
      SET role = CASE
        WHEN m.user_id = public.app_user_id() THEN m.role
        ELSE excluded.role
      END
    RETURNING m.user_id
  $$;--> statement-breakpoint
CREATE FUNCTION remove_member(wanted_user uuid) RETURNS SETOF uuid
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
    DELETE FROM public.memberships
    WHERE user_id = wanted_user
      AND user_id <> public.app_user_id()
      AND restaurant_id = public.app_owned_restaurant_id()
    RETURNING user_id
  $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION app_is_admin(), app_visited_restaurant_ids(), app_owned_restaurant_id(), restaurant_members(), add_member(text, text), remove_member(uuid) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_is_admin(), app_visited_restaurant_ids(), restaurant_members(), add_member(text, text), remove_member(uuid) TO smartdine_app;--> statement-breakpoint
-- Leaves out the tables that were removed from the floor plan.
CREATE OR REPLACE FUNCTION free_tables(wanted_restaurant uuid, starts timestamptz[], stay interval)
  RETURNS TABLE (starts_at timestamptz, table_ids uuid[])
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT slot.starts_at,
      coalesce(array_agg(t.id) FILTER (WHERE t.id IS NOT NULL), '{}')
    FROM unnest(starts) AS slot (starts_at)
    LEFT JOIN public.tables t
      ON t.restaurant_id = wanted_restaurant
      AND t.removed_at IS NULL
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
CREATE UNIQUE INDEX "tables_label" ON "tables" USING btree ("restaurant_id","label") WHERE "tables"."removed_at" IS NULL;--> statement-breakpoint
CREATE POLICY "restaurants_admin_update" ON "restaurants" AS PERMISSIVE FOR UPDATE TO "smartdine_app" USING ((SELECT app_is_admin())) WITH CHECK ((SELECT app_is_admin()));--> statement-breakpoint
CREATE POLICY "audit_log_admin_add" ON "audit_log" AS PERMISSIVE FOR INSERT TO "smartdine_app" WITH CHECK ((SELECT app_is_admin()) AND action IN ('restaurant.published', 'restaurant.hidden'));--> statement-breakpoint
ALTER POLICY "restaurants_read" ON "restaurants" TO smartdine_app USING (is_published OR id IN (SELECT restaurant_id FROM memberships WHERE user_id = (SELECT app_user_id())) OR id IN (SELECT restaurant_id FROM tabs WHERE id = (SELECT app_tab_id())) OR id IN (SELECT app_visited_restaurant_ids()) OR (SELECT app_is_admin()));--> statement-breakpoint
ALTER POLICY "reservations_guest_hold" ON "reservations" TO smartdine_app WITH CHECK (user_id = (SELECT app_user_id()) AND status = 'held' AND (restaurant_id IN (SELECT id FROM restaurants WHERE is_published) OR restaurant_id IN (SELECT restaurant_id FROM memberships WHERE user_id = (SELECT app_user_id()))));--> statement-breakpoint
ALTER POLICY "waitlist_entries_join" ON "waitlist_entries" TO smartdine_app WITH CHECK (user_id = (SELECT app_user_id()) AND status = 'waiting' AND (restaurant_id IN (SELECT id FROM restaurants WHERE is_published) OR restaurant_id IN (SELECT restaurant_id FROM memberships WHERE user_id = (SELECT app_user_id()))));