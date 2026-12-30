CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"purpose" text NOT NULL,
	"reservation_id" uuid,
	"tab_id" uuid,
	"status" text DEFAULT 'open' NOT NULL,
	"amount" integer NOT NULL,
	"currency" text NOT NULL,
	"returned_amount" integer DEFAULT 0 NOT NULL,
	"returned_at" timestamp with time zone,
	"stripe_session_id" text,
	"stripe_payment_id" text,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_stripe_session_id_unique" UNIQUE("stripe_session_id"),
	CONSTRAINT "payments_subject" CHECK (("payments"."purpose" = 'deposit' AND "payments"."reservation_id" IS NOT NULL AND "payments"."tab_id" IS NULL) OR ("payments"."purpose" = 'bill' AND "payments"."tab_id" IS NOT NULL AND "payments"."reservation_id" IS NULL)),
	CONSTRAINT "payments_status" CHECK ("payments"."status" IN ('open', 'paid', 'canceled')),
	CONSTRAINT "payments_paid" CHECK (("payments"."status" = 'paid') = ("payments"."paid_at" IS NOT NULL) AND ("payments"."status" = 'paid') = ("payments"."stripe_payment_id" IS NOT NULL)),
	CONSTRAINT "payments_amount" CHECK ("payments"."amount" > 0),
	CONSTRAINT "payments_returned" CHECK ("payments"."returned_amount" BETWEEN 0 AND "payments"."amount" AND ("payments"."returned_amount" = 0 OR "payments"."status" = 'paid'))
);
--> statement-breakpoint
ALTER TABLE "payments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "stripe_events" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stripe_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "waitlist_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"status" text DEFAULT 'waiting' NOT NULL,
	"date" date NOT NULL,
	"starts_from" timestamp with time zone NOT NULL,
	"starts_until" timestamp with time zone NOT NULL,
	"party_size" smallint NOT NULL,
	"offered_reservation_id" uuid,
	"locale" text NOT NULL,
	"guest_name" text NOT NULL,
	"guest_email" text NOT NULL,
	"guest_phone" text NOT NULL,
	"note" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "waitlist_entries_status" CHECK ("waitlist_entries"."status" IN ('waiting', 'offered', 'accepted', 'declined', 'expired', 'cancelled')),
	CONSTRAINT "waitlist_entries_offer" CHECK ("waitlist_entries"."status" NOT IN ('offered', 'accepted') OR "waitlist_entries"."offered_reservation_id" IS NOT NULL),
	CONSTRAINT "waitlist_entries_window" CHECK ("waitlist_entries"."starts_until" >= "waitlist_entries"."starts_from"),
	CONSTRAINT "waitlist_entries_party_size" CHECK ("waitlist_entries"."party_size" BETWEEN 1 AND 20)
);
--> statement-breakpoint
ALTER TABLE "waitlist_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "restaurants" DROP CONSTRAINT "restaurants_demo_is_private";--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_reservation_fk" FOREIGN KEY ("reservation_id","restaurant_id") REFERENCES "public"."reservations"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_tab_fk" FOREIGN KEY ("tab_id","restaurant_id") REFERENCES "public"."tabs"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "waitlist_entries" ADD CONSTRAINT "waitlist_entries_reservation_fk" FOREIGN KEY ("offered_reservation_id","restaurant_id") REFERENCES "public"."reservations"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "payments_one_open_per_tab" ON "payments" USING btree ("tab_id") WHERE "payments"."status" = 'open';--> statement-breakpoint
CREATE UNIQUE INDEX "payments_one_open_per_reservation" ON "payments" USING btree ("reservation_id") WHERE "payments"."status" = 'open';--> statement-breakpoint
CREATE INDEX "payments_reservation_idx" ON "payments" USING btree ("reservation_id");--> statement-breakpoint
CREATE INDEX "payments_tab_idx" ON "payments" USING btree ("tab_id");--> statement-breakpoint
CREATE UNIQUE INDEX "waitlist_entries_one_a_day" ON "waitlist_entries" USING btree ("user_id","restaurant_id","date") WHERE "waitlist_entries"."status" IN ('waiting', 'offered');--> statement-breakpoint
CREATE INDEX "waitlist_entries_waiting_idx" ON "waitlist_entries" USING btree ("restaurant_id","created_at") WHERE "waitlist_entries"."status" IN ('waiting', 'offered');--> statement-breakpoint
ALTER TABLE "restaurants" DROP COLUMN "demo_expires_at";--> statement-breakpoint
CREATE POLICY "payments_guest_read" ON "payments" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (reservation_id IN (SELECT id FROM reservations WHERE user_id = (SELECT app_user_id())) OR tab_id = (SELECT app_tab_id()) OR reservation_id IN (SELECT reservation_id FROM tabs WHERE id = (SELECT app_tab_id())));--> statement-breakpoint
CREATE POLICY "payments_guest_start" ON "payments" AS PERMISSIVE FOR INSERT TO "smartdine_app" WITH CHECK (status = 'open' AND (reservation_id IN (SELECT id FROM reservations WHERE user_id = (SELECT app_user_id())) OR tab_id = (SELECT app_tab_id())));--> statement-breakpoint
CREATE POLICY "payments_guest_give_up" ON "payments" AS PERMISSIVE FOR UPDATE TO "smartdine_app" USING (status = 'open' AND (reservation_id IN (SELECT id FROM reservations WHERE user_id = (SELECT app_user_id())) OR tab_id = (SELECT app_tab_id()))) WITH CHECK (status IN ('open', 'canceled') AND (reservation_id IN (SELECT id FROM reservations WHERE user_id = (SELECT app_user_id())) OR tab_id = (SELECT app_tab_id())));--> statement-breakpoint
CREATE POLICY "payments_member_read" ON "payments" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
CREATE POLICY "payments_member_give_up" ON "payments" AS PERMISSIVE FOR UPDATE TO "smartdine_app" USING (status = 'open' AND restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (status = 'canceled' AND restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
CREATE POLICY "waitlist_entries_read" ON "waitlist_entries" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (user_id = (SELECT app_user_id()));--> statement-breakpoint
CREATE POLICY "waitlist_entries_join" ON "waitlist_entries" AS PERMISSIVE FOR INSERT TO "smartdine_app" WITH CHECK (user_id = (SELECT app_user_id()) AND status = 'waiting' AND restaurant_id IN (SELECT id FROM restaurants));--> statement-breakpoint
CREATE POLICY "waitlist_entries_answer" ON "waitlist_entries" AS PERMISSIVE FOR UPDATE TO "smartdine_app" USING (user_id = (SELECT app_user_id()) AND status IN ('waiting', 'offered')) WITH CHECK (user_id = (SELECT app_user_id()) AND status IN ('accepted', 'declined', 'cancelled'));--> statement-breakpoint
ALTER POLICY "reservations_guest_update" ON "reservations" TO smartdine_app USING (user_id = (SELECT app_user_id()) AND status IN ('held', 'expired', 'confirmed')) WITH CHECK (user_id = (SELECT app_user_id()) AND status IN ('held', 'confirmed', 'cancelled'));--> statement-breakpoint
ALTER POLICY "tabs_guest_lock" ON "tabs" TO smartdine_app USING (id = (SELECT app_tab_id())) WITH CHECK (id = (SELECT app_tab_id()) AND status IN ('open', 'paying') AND paid_with IS NULL);--> statement-breakpoint
REVOKE ALL ON "stripe_events" FROM smartdine_app;--> statement-breakpoint
-- Whose reservation a signed link opens. Without an account behind it, the link opens nothing.
CREATE FUNCTION reservation_guest(wanted uuid) RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
  AS $$ SELECT user_id FROM public.reservations WHERE id = wanted $$;--> statement-breakpoint
-- Requests can't change a payment that went through. This lets them give a deposit back, once, and
-- only for a reservation that is over or cancelled.
CREATE FUNCTION return_deposit(wanted_reservation uuid, wanted_amount integer) RETURNS void
  LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = ''
  AS $$
    WITH returned AS (
      UPDATE public.payments
      SET returned_amount = least(wanted_amount, amount), updated_at = now()
      WHERE reservation_id = wanted_reservation
        AND status = 'paid'
        AND returned_amount = 0
        AND wanted_amount > 0
        AND EXISTS (
          SELECT 1 FROM public.reservations
          WHERE id = wanted_reservation
            AND status IN ('cancelled', 'completed')
            AND (user_id = public.app_user_id() OR restaurant_id = public.app_restaurant_id())
        )
      RETURNING id, restaurant_id
    )
    INSERT INTO public.outbox (restaurant_id, type, data)
    SELECT restaurant_id, 'payment.returned', jsonb_build_object('paymentId', id) FROM returned
  $$;--> statement-breakpoint
REVOKE ALL ON FUNCTION reservation_guest(uuid), return_deposit(uuid, integer) FROM PUBLIC;--> statement-breakpoint
GRANT EXECUTE ON FUNCTION reservation_guest(uuid), return_deposit(uuid, integer) TO smartdine_app;--> statement-breakpoint
-- Cancelling by deleting the account follows the same rules: deposits go back until 24 hours before,
-- and the table is offered to the waitlist.
CREATE OR REPLACE FUNCTION forget_guest() RETURNS trigger
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
  AS $$
  BEGIN
    -- A payment may be confirming one of them right now
    PERFORM 1 FROM public.reservations WHERE user_id = OLD.id ORDER BY id FOR UPDATE;

    INSERT INTO public.outbox (restaurant_id, type)
    SELECT DISTINCT restaurant_id, event
    FROM public.reservations, unnest(ARRAY['tables.changed', 'waitlist.check']) AS event
    WHERE user_id = OLD.id AND status = 'confirmed' AND ends_at > now();

    WITH returned AS (
      UPDATE public.payments
      SET returned_amount = amount, updated_at = now()
      FROM public.reservations
      WHERE reservations.id = payments.reservation_id
        AND reservations.user_id = OLD.id
        AND reservations.status = 'confirmed'
        AND reservations.starts_at >= now() + interval '24 hours'
        AND payments.status = 'paid'
        AND payments.returned_amount = 0
      RETURNING payments.id, payments.restaurant_id
    )
    INSERT INTO public.outbox (restaurant_id, type, data)
    SELECT restaurant_id, 'payment.returned', jsonb_build_object('paymentId', id) FROM returned;

    UPDATE public.ticket_items
    SET note = '', has_allergy = false, updated_at = now()
    FROM public.tickets, public.tabs, public.reservations
    WHERE tickets.id = ticket_items.ticket_id
      AND tabs.id = tickets.tab_id
      AND tabs.status = 'closed'
      AND reservations.id = tabs.reservation_id
      AND reservations.user_id = OLD.id
      AND (ticket_items.note <> '' OR ticket_items.has_allergy);

    UPDATE public.reservations
    SET guest_name = NULL, guest_email = NULL, guest_phone = NULL, note = NULL,
      status = CASE
        -- An expired one could still be paid
        WHEN status IN ('held', 'expired') OR (status = 'confirmed' AND starts_at > now()) THEN 'cancelled'
        ELSE status
      END,
      hold_expires_at = NULL,
      updated_at = now()
    WHERE user_id = OLD.id;
    RETURN OLD;
  END
  $$;
