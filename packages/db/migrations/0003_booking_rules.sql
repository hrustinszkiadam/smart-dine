REVOKE ALL ON users, sessions, accounts, verifications FROM smartdine_app;--> statement-breakpoint
ALTER TABLE reservations
  ADD CONSTRAINT reservations_no_overlap
  EXCLUDE USING gist (
    table_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status IN ('held', 'confirmed', 'seated'));--> statement-breakpoint
-- The setting alone gives no access: the current user must also belong to that restaurant.
CREATE OR REPLACE FUNCTION app_restaurant_id() RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT restaurant_id FROM public.memberships
    WHERE user_id = public.app_user_id()
      AND restaurant_id = nullif(current_setting('app.restaurant_id', true), '')::uuid
  $$;--> statement-breakpoint
-- Tells guests which tables are free without showing them anyone's reservation.
-- A guest's own hold counts as free, because the next hold replaces it.
CREATE FUNCTION free_tables(wanted_restaurant uuid, starts timestamptz[], stay interval)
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
          AND (is_published OR id = public.app_restaurant_id())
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
-- The overlap constraint can't look at the clock, so outdated holds are expired before booking.
-- The lock makes bookings of one table queue up, because two of them could otherwise deadlock.
CREATE FUNCTION expire_holds(wanted_table uuid) RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
    SELECT pg_advisory_xact_lock(hashtextextended('table:' || wanted_table, 0));
    UPDATE public.reservations
    SET status = 'expired', hold_expires_at = NULL, updated_at = now()
    WHERE table_id = wanted_table AND status = 'held' AND hold_expires_at <= now();
  $$;--> statement-breakpoint
-- Runs however an account is deleted, so personal details can't stay behind.
CREATE FUNCTION forget_guest() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
  AS $$
  BEGIN
    UPDATE public.reservations
    SET guest_name = NULL, guest_email = NULL, guest_phone = NULL, note = NULL,
      status = CASE
        WHEN status = 'held' OR (status = 'confirmed' AND starts_at > now()) THEN 'cancelled'
        ELSE status
      END,
      hold_expires_at = NULL,
      updated_at = now()
    WHERE user_id = OLD.id;
    RETURN OLD;
  END
  $$;--> statement-breakpoint
CREATE TRIGGER users_forget_guest BEFORE DELETE ON users
  FOR EACH ROW EXECUTE FUNCTION forget_guest();--> statement-breakpoint
REVOKE ALL ON FUNCTION app_restaurant_id(), free_tables(uuid, timestamptz[], interval), expire_holds(uuid), forget_guest() FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION app_restaurant_id(), free_tables(uuid, timestamptz[], interval), expire_holds(uuid) TO smartdine_app;
