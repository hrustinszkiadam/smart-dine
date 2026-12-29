CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" text,
	"is_anonymous" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "verifications" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"user_id" uuid NOT NULL,
	"key" text NOT NULL,
	"request_hash" text NOT NULL,
	"response" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "idempotency_keys_user_id_key_pk" PRIMARY KEY("user_id","key")
);
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "memberships" (
	"user_id" uuid NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"role" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "memberships_user_id_restaurant_id_pk" PRIMARY KEY("user_id","restaurant_id"),
	CONSTRAINT "memberships_role" CHECK ("memberships"."role" IN ('staff', 'owner'))
);
--> statement-breakpoint
ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "reservations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"table_id" uuid NOT NULL,
	"user_id" uuid,
	"status" text NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"party_size" smallint NOT NULL,
	"hold_expires_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"locale" text NOT NULL,
	"guest_name" text,
	"guest_email" text,
	"guest_phone" text,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reservations_status" CHECK ("reservations"."status" IN ('held', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show', 'expired')),
	CONSTRAINT "reservations_period" CHECK ("reservations"."ends_at" > "reservations"."starts_at"),
	CONSTRAINT "reservations_party_size" CHECK ("reservations"."party_size" BETWEEN 1 AND 20),
	CONSTRAINT "reservations_hold" CHECK (("reservations"."status" = 'held') = ("reservations"."hold_expires_at" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "reservations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_table_fk" FOREIGN KEY ("table_id","restaurant_id") REFERENCES "public"."tables"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "accounts_user_idx" ON "accounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "verifications_identifier_idx" ON "verifications" USING btree ("identifier");--> statement-breakpoint
CREATE INDEX "idempotency_keys_created_idx" ON "idempotency_keys" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "memberships_restaurant_idx" ON "memberships" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "reservations_restaurant_idx" ON "reservations" USING btree ("restaurant_id","starts_at");--> statement-breakpoint
CREATE INDEX "reservations_user_idx" ON "reservations" USING btree ("user_id","starts_at");--> statement-breakpoint
CREATE POLICY "idempotency_keys_own" ON "idempotency_keys" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (user_id = (SELECT app_user_id())) WITH CHECK (user_id = (SELECT app_user_id()));--> statement-breakpoint
CREATE POLICY "memberships_read" ON "memberships" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (user_id = (SELECT app_user_id()) OR restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
CREATE POLICY "reservations_guest_read" ON "reservations" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (user_id = (SELECT app_user_id()));--> statement-breakpoint
CREATE POLICY "reservations_guest_hold" ON "reservations" AS PERMISSIVE FOR INSERT TO "smartdine_app" WITH CHECK (user_id = (SELECT app_user_id()) AND status = 'held' AND restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
CREATE POLICY "reservations_guest_update" ON "reservations" AS PERMISSIVE FOR UPDATE TO "smartdine_app" USING (user_id = (SELECT app_user_id()) AND status IN ('held', 'confirmed')) WITH CHECK (user_id = (SELECT app_user_id()) AND status IN ('confirmed', 'cancelled'));--> statement-breakpoint
CREATE POLICY "reservations_member" ON "reservations" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
ALTER POLICY "closures_read" ON "closures" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id()) OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
ALTER POLICY "closures_write" ON "closures" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
ALTER POLICY "menu_categories_read" ON "menu_categories" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id()) OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
ALTER POLICY "menu_categories_write" ON "menu_categories" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
ALTER POLICY "menu_items_read" ON "menu_items" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id()) OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
ALTER POLICY "menu_items_write" ON "menu_items" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
ALTER POLICY "opening_hours_read" ON "opening_hours" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id()) OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
ALTER POLICY "opening_hours_write" ON "opening_hours" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
ALTER POLICY "restaurants_read" ON "restaurants" TO smartdine_app USING (is_published OR id = (SELECT app_restaurant_id()));--> statement-breakpoint
ALTER POLICY "restaurants_update" ON "restaurants" TO smartdine_app USING (id = (SELECT app_restaurant_id())) WITH CHECK (id = (SELECT app_restaurant_id()));--> statement-breakpoint
ALTER POLICY "tables_read" ON "tables" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id()) OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
ALTER POLICY "tables_write" ON "tables" TO smartdine_app USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));