CREATE TABLE "closures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"date" date NOT NULL,
	"reason" jsonb,
	CONSTRAINT "closures_date" UNIQUE("restaurant_id","date")
);
--> statement-breakpoint
ALTER TABLE "closures" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "menu_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"name" jsonb NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "menu_categories_id_restaurant" UNIQUE("id","restaurant_id"),
	CONSTRAINT "menu_categories_name" CHECK (coalesce("menu_categories"."name" ->> 'en', "menu_categories"."name" ->> 'hu', '') <> '')
);
--> statement-breakpoint
ALTER TABLE "menu_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "menu_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"name" jsonb NOT NULL,
	"description" jsonb,
	"position" integer NOT NULL,
	"price" integer NOT NULL,
	"allergens" text[] NOT NULL,
	"photo" jsonb,
	"is_available" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "menu_items_id_restaurant" UNIQUE("id","restaurant_id"),
	CONSTRAINT "menu_items_name" CHECK (coalesce("menu_items"."name" ->> 'en', "menu_items"."name" ->> 'hu', '') <> ''),
	CONSTRAINT "menu_items_price" CHECK ("menu_items"."price" >= 0)
);
--> statement-breakpoint
ALTER TABLE "menu_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "opening_hours" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"weekday" smallint NOT NULL,
	"opens" time(0) NOT NULL,
	"closes" time(0) NOT NULL,
	CONSTRAINT "opening_hours_period" UNIQUE("restaurant_id","weekday","opens"),
	CONSTRAINT "opening_hours_weekday" CHECK ("opening_hours"."weekday" BETWEEN 1 AND 7)
);
--> statement-breakpoint
ALTER TABLE "opening_hours" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "restaurants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"summary" jsonb NOT NULL,
	"description" jsonb NOT NULL,
	"city" text NOT NULL,
	"cuisine" text NOT NULL,
	"price_level" smallint NOT NULL,
	"photo" jsonb NOT NULL,
	"address" text NOT NULL,
	"postal_code" text NOT NULL,
	"country" text NOT NULL,
	"phone" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"time_zone" text NOT NULL,
	"default_locale" text NOT NULL,
	"currency" text NOT NULL,
	"deposit_per_guest" integer,
	"room" jsonb NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"demo_expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "restaurants_slug_unique" UNIQUE("slug"),
	CONSTRAINT "restaurants_main_language" CHECK (coalesce("restaurants"."summary" ->> "restaurants"."default_locale", '') <> '' AND coalesce("restaurants"."description" ->> "restaurants"."default_locale", '') <> ''),
	CONSTRAINT "restaurants_price_level" CHECK ("restaurants"."price_level" BETWEEN 1 AND 3),
	CONSTRAINT "restaurants_deposit" CHECK ("restaurants"."deposit_per_guest" > 0),
	CONSTRAINT "restaurants_demo_is_private" CHECK ("restaurants"."demo_expires_at" IS NULL OR NOT "restaurants"."is_published")
);
--> statement-breakpoint
ALTER TABLE "restaurants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "tables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"restaurant_id" uuid NOT NULL,
	"label" text NOT NULL,
	"seats" smallint NOT NULL,
	"shape" text NOT NULL,
	"x" integer NOT NULL,
	"y" integer NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"rotation" smallint DEFAULT 0 NOT NULL,
	CONSTRAINT "tables_label" UNIQUE("restaurant_id","label"),
	CONSTRAINT "tables_id_restaurant" UNIQUE("id","restaurant_id"),
	CONSTRAINT "tables_seats" CHECK ("tables"."seats" BETWEEN 1 AND 20),
	CONSTRAINT "tables_size" CHECK ("tables"."width" > 0 AND "tables"."height" > 0),
	CONSTRAINT "tables_rotation" CHECK ("tables"."rotation" BETWEEN 0 AND 359)
);
--> statement-breakpoint
ALTER TABLE "tables" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "closures" ADD CONSTRAINT "closures_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_categories" ADD CONSTRAINT "menu_categories_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_category_fk" FOREIGN KEY ("category_id","restaurant_id") REFERENCES "public"."menu_categories"("id","restaurant_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "opening_hours" ADD CONSTRAINT "opening_hours_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tables" ADD CONSTRAINT "tables_restaurant_id_restaurants_id_fk" FOREIGN KEY ("restaurant_id") REFERENCES "public"."restaurants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "menu_categories_restaurant_idx" ON "menu_categories" USING btree ("restaurant_id");--> statement-breakpoint
CREATE INDEX "menu_items_category_idx" ON "menu_items" USING btree ("category_id");--> statement-breakpoint
CREATE INDEX "restaurants_city_idx" ON "restaurants" USING btree ("city");--> statement-breakpoint
CREATE INDEX "restaurants_cuisine_idx" ON "restaurants" USING btree ("cuisine");--> statement-breakpoint
CREATE POLICY "closures_read" ON "closures" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (restaurant_id = app_restaurant_id() OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
CREATE POLICY "closures_write" ON "closures" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = app_restaurant_id()) WITH CHECK (restaurant_id = app_restaurant_id());--> statement-breakpoint
CREATE POLICY "menu_categories_read" ON "menu_categories" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (restaurant_id = app_restaurant_id() OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
CREATE POLICY "menu_categories_write" ON "menu_categories" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = app_restaurant_id()) WITH CHECK (restaurant_id = app_restaurant_id());--> statement-breakpoint
CREATE POLICY "menu_items_read" ON "menu_items" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (restaurant_id = app_restaurant_id() OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
CREATE POLICY "menu_items_write" ON "menu_items" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = app_restaurant_id()) WITH CHECK (restaurant_id = app_restaurant_id());--> statement-breakpoint
CREATE POLICY "opening_hours_read" ON "opening_hours" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (restaurant_id = app_restaurant_id() OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
CREATE POLICY "opening_hours_write" ON "opening_hours" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = app_restaurant_id()) WITH CHECK (restaurant_id = app_restaurant_id());--> statement-breakpoint
CREATE POLICY "restaurants_read" ON "restaurants" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (is_published OR id = app_restaurant_id());--> statement-breakpoint
CREATE POLICY "restaurants_update" ON "restaurants" AS PERMISSIVE FOR UPDATE TO "smartdine_app" USING (id = app_restaurant_id()) WITH CHECK (id = app_restaurant_id());--> statement-breakpoint
CREATE POLICY "tables_read" ON "tables" AS PERMISSIVE FOR SELECT TO "smartdine_app" USING (restaurant_id = app_restaurant_id() OR restaurant_id IN (SELECT id FROM restaurants WHERE is_published));--> statement-breakpoint
CREATE POLICY "tables_write" ON "tables" AS PERMISSIVE FOR ALL TO "smartdine_app" USING (restaurant_id = app_restaurant_id()) WITH CHECK (restaurant_id = app_restaurant_id());