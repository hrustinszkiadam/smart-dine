ALTER TABLE "reservations" ADD CONSTRAINT "reservations_id_restaurant" UNIQUE("id","restaurant_id");--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"user_id" uuid,
	"employee_id" uuid,
	"action" text NOT NULL,
	"subject_id" uuid NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "employees" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"pin_hash" text NOT NULL,
	"deactivated_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "employees_id_restaurant" UNIQUE("id","restaurant_id")
);
--> statement-breakpoint
ALTER TABLE "employees" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"type" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"available_at" timestamp with time zone DEFAULT now() NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"processed_at" timestamp with time zone,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "outbox" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tabs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"table_id" uuid NOT NULL,
	"reservation_id" uuid NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"currency" text NOT NULL,
	"paid_with" text,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paying_since" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tabs_id_restaurant" UNIQUE("id","restaurant_id"),
	CONSTRAINT "tabs_reservation" UNIQUE("reservation_id"),
	CONSTRAINT "tabs_status" CHECK ("tabs"."status" IN ('open', 'paying', 'closed')),
	CONSTRAINT "tabs_paid_with" CHECK ("tabs"."paid_with" IN ('cash', 'card', 'online')),
	CONSTRAINT "tabs_moments" CHECK (("tabs"."status" = 'closed') = ("tabs"."closed_at" IS NOT NULL) AND ("tabs"."status" = 'paying') = ("tabs"."paying_since" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "tabs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "ticket_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"ticket_id" uuid NOT NULL,
	"menu_item_id" uuid,
	"position" smallint NOT NULL,
	"name" jsonb NOT NULL,
	"price" integer NOT NULL,
	"quantity" smallint NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"has_allergy" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ticket_items_position" UNIQUE("ticket_id","position"),
	CONSTRAINT "ticket_items_status" CHECK ("ticket_items"."status" IN ('queued', 'preparing', 'ready', 'served', 'voided')),
	CONSTRAINT "ticket_items_quantity" CHECK ("ticket_items"."quantity" BETWEEN 1 AND 50),
	CONSTRAINT "ticket_items_price" CHECK ("ticket_items"."price" >= 0)
);
--> statement-breakpoint
ALTER TABLE "ticket_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"tab_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"source" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tickets_id_restaurant" UNIQUE("id","restaurant_id"),
	CONSTRAINT "tickets_number" UNIQUE("tab_id","number"),
	CONSTRAINT "tickets_source" CHECK ("tickets"."source" IN ('staff', 'guest'))
);
--> statement-breakpoint
ALTER TABLE "tickets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_employee_fk" FOREIGN KEY ("employee_id","restaurant_id") REFERENCES "public"."employees"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbox" ADD CONSTRAINT "outbox_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tabs" ADD CONSTRAINT "tabs_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tabs" ADD CONSTRAINT "tabs_table_fk" FOREIGN KEY ("table_id","restaurant_id") REFERENCES "public"."tables"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tabs" ADD CONSTRAINT "tabs_reservation_fk" FOREIGN KEY ("reservation_id","restaurant_id") REFERENCES "public"."reservations"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_items" ADD CONSTRAINT "ticket_items_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_items" ADD CONSTRAINT "ticket_items_ticket_fk" FOREIGN KEY ("ticket_id","restaurant_id") REFERENCES "public"."tickets"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ticket_items" ADD CONSTRAINT "ticket_items_menu_item_fk" FOREIGN KEY ("menu_item_id","restaurant_id") REFERENCES "public"."menu_items"("id","restaurant_id") ON DELETE set null ("menu_item_id") ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_tab_fk" FOREIGN KEY ("tab_id","restaurant_id") REFERENCES "public"."tabs"("id","restaurant_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_log_restaurant_idx" ON "audit_log" USING btree ("restaurant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "employees_active_pin" ON "employees" USING btree ("restaurant_id","pin_hash") WHERE "employees"."deactivated_at" IS NULL;--> statement-breakpoint
CREATE INDEX "outbox_waiting_idx" ON "outbox" USING btree ("available_at") WHERE "outbox"."processed_at" IS NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "tabs_one_per_table" ON "tabs" USING btree ("table_id") WHERE "tabs"."status" <> 'closed';--> statement-breakpoint
CREATE INDEX "tabs_restaurant_idx" ON "tabs" USING btree ("restaurant_id","opened_at");--> statement-breakpoint
CREATE INDEX "ticket_items_unfinished_idx" ON "ticket_items" USING btree ("restaurant_id") WHERE "ticket_items"."status" IN ('queued', 'preparing', 'ready');--> statement-breakpoint
CREATE INDEX "tickets_restaurant_idx" ON "tickets" USING btree ("restaurant_id","created_at");--> statement-breakpoint
CREATE POLICY "audit_log_read" ON "audit_log" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
CREATE POLICY "audit_log_add" ON "audit_log" AS PERMISSIVE FOR INSERT TO "smartdine_app" WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
CREATE POLICY "employees_member" ON "employees" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
CREATE POLICY "outbox_add" ON "outbox" AS PERMISSIVE FOR INSERT TO "smartdine_app" WITH CHECK (restaurant_id = (SELECT app_restaurant_id()) OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
CREATE POLICY "tabs_member" ON "tabs" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
CREATE POLICY "ticket_items_member" ON "ticket_items" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));--> statement-breakpoint
CREATE POLICY "tickets_member" ON "tickets" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = (SELECT app_restaurant_id())) WITH CHECK (restaurant_id = (SELECT app_restaurant_id()));