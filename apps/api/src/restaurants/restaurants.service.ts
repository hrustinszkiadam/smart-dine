import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  cityNames,
  cuisineNames,
  type City,
  type Cuisine,
  type Locale,
  type Menu,
  type Restaurant,
  type RestaurantFacets,
  type RestaurantList,
  type RestaurantQuery,
} from '@smartdine/contracts';
import {
  schema,
  withTenant,
  type Database,
  type Tenant,
  type Transaction,
} from '@smartdine/db';
import {
  and,
  asc,
  count,
  eq,
  getTableColumns,
  gt,
  inArray,
  isNull,
  max,
  or,
  sql,
  type SQL,
  type SQLWrapper,
} from 'drizzle-orm';
import { DATABASE } from '../common/database.module.js';
import { StripeService } from '../payments/stripe.service.js';
import { readHours } from './hours.js';

const { menuCategories, menuItems, restaurants, tables } = schema;

const guest = { userId: null, restaurantId: null };
const published = eq(restaurants.isPublished, true);

@Injectable()
export class RestaurantsService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly stripe: StripeService,
  ) {}

  list({ q, city, cuisine, cursor, limit }: RestaurantQuery) {
    const matches = and(
      published,
      q ? matchesText(q) : undefined,
      city && eq(restaurants.city, city),
      cuisine && eq(restaurants.cuisine, cuisine),
    );

    return this.read(async (tx): Promise<RestaurantList> => {
      const [counted] = await tx
        .select({ total: count() })
        .from(restaurants)
        .where(matches);
      const rows = await selectRestaurants(tx)
        .where(and(matches, cursor ? gt(restaurants.slug, cursor) : undefined))
        .orderBy(asc(restaurants.slug))
        .limit(limit + 1);
      const page = rows.slice(0, limit);

      return {
        items: page.map((row) => ({
          ...row,
          updatedAt: row.updatedAt.toISOString(),
        })),
        total: counted!.total,
        nextCursor: rows.length > limit ? page.at(-1)!.slug : null,
      };
    });
  }

  facets() {
    return this.read(async (tx): Promise<RestaurantFacets> => {
      const cities = await tx
        .select({ city: restaurants.city, count: count() })
        .from(restaurants)
        .where(published)
        .groupBy(restaurants.city)
        .orderBy(asc(restaurants.city));
      const cuisines = await tx
        .select({ cuisine: restaurants.cuisine, count: count() })
        .from(restaurants)
        .where(published)
        .groupBy(restaurants.cuisine)
        .orderBy(asc(restaurants.cuisine));
      return { cities, cuisines };
    });
  }

  /** Its members also find one that isn't published. */
  findBySlug(tenant: Tenant, slug: string) {
    return withTenant(this.db, tenant, async (tx): Promise<Restaurant> => {
      const [row] = await selectRestaurants(tx).where(
        eq(restaurants.slug, slug),
      );
      if (!row) throw new NotFoundException();

      const hours = await readHours(tx, row);
      const floor = await tx
        .select()
        .from(tables)
        .where(and(eq(tables.restaurantId, row.id), isNull(tables.removedAt)));

      return {
        ...row,
        updatedAt: row.updatedAt.toISOString(),
        depositPerGuest:
          row.depositPerGuest === null || !this.stripe.isOn
            ? null
            : { amount: row.depositPerGuest, currency: row.currency },
        ...hours,
        tables: floor.toSorted((a, b) =>
          a.label.localeCompare(b.label, 'en', { numeric: true }),
        ),
      };
    });
  }

  menu(tenant: Tenant, restaurantId: string) {
    return withTenant(this.db, tenant, async (tx): Promise<Menu> => {
      const [restaurant] = await tx
        .select({ currency: restaurants.currency })
        .from(restaurants)
        .where(eq(restaurants.id, restaurantId));
      if (!restaurant) throw new NotFoundException();

      const categories = await tx
        .select()
        .from(menuCategories)
        .where(eq(menuCategories.restaurantId, restaurantId))
        .orderBy(asc(menuCategories.position), asc(menuCategories.id));
      const items = await tx
        .select()
        .from(menuItems)
        .where(eq(menuItems.restaurantId, restaurantId))
        .orderBy(asc(menuItems.position), asc(menuItems.id));
      const byCategory = Map.groupBy(items, (item) => item.categoryId);

      return {
        categories: categories.map(({ id, name }) => ({
          id,
          name,
          items: (byCategory.get(id) ?? []).map((item) => ({
            ...item,
            price: { amount: item.price, currency: restaurant.currency },
          })),
        })),
      };
    });
  }

  private read<T>(query: (tx: Transaction) => Promise<T>) {
    return withTenant(this.db, guest, query);
  }
}

/** All columns, with `updatedAt` also covering changes to the menu. */
function selectRestaurants(tx: Transaction) {
  const menu = tx
    .select({
      restaurantId: menuItems.restaurantId,
      updatedAt: max(menuItems.updatedAt).as('menu_updated_at'),
    })
    .from(menuItems)
    .groupBy(menuItems.restaurantId)
    .as('menu');

  return tx
    .select({
      ...getTableColumns(restaurants),
      updatedAt:
        sql`greatest(${restaurants.updatedAt}, ${menu.updatedAt})`.mapWith(
          restaurants.updatedAt,
        ),
    })
    .from(restaurants)
    .leftJoin(menu, eq(menu.restaurantId, restaurants.id))
    .$dynamic();
}

/** Ignores case and accents. `strpos` has no wildcards, so `%` and `_` are plain text. */
function matchesText(q: string): SQL | undefined {
  const contains = (value: SQLWrapper) =>
    sql`strpos(lower(unaccent(${value})), lower(unaccent(${q}))) > 0`;
  return or(
    contains(restaurants.name),
    contains(sql`${restaurants.summary} ->> 'en'`),
    contains(sql`${restaurants.summary} ->> 'hu'`),
    inArray(restaurants.city, keysNamed<City>(cityNames, q)),
    inArray(restaurants.cuisine, keysNamed<Cuisine>(cuisineNames, q)),
  );
}

function keysNamed<Key extends string>(
  names: Record<Key, Record<Locale, string>>,
  q: string,
): Key[] {
  const wanted = fold(q);
  return (Object.keys(names) as Key[]).filter((key) =>
    Object.values(names[key]).some((name) => fold(name).includes(wanted)),
  );
}

function fold(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
