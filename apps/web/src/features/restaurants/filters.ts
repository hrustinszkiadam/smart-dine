import {
  citySchema,
  cuisineSchema,
  type RestaurantQuery,
} from '@smartdine/contracts';

export type RestaurantFilters = Pick<RestaurantQuery, 'q' | 'city' | 'cuisine'>;

type SearchParams = Record<string, string | string[] | undefined>;

export const maxSearchLength = 80;

const single = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/** An address may hold anything. What isn't a filter is left out. */
export function readFilters(params: SearchParams): RestaurantFilters {
  return {
    q:
      single(params.q)?.replaceAll('\0', '').trim().slice(0, maxSearchLength) ||
      undefined,
    city: citySchema.safeParse(single(params.city)).data,
    cuisine: cuisineSchema.safeParse(single(params.cuisine)).data,
  };
}

export function readCursor(params: SearchParams) {
  const cursor = single(params.cursor);
  return cursor && /^[a-z0-9-]{1,80}$/.test(cursor) ? cursor : undefined;
}

export function restaurantsPath(query: RestaurantFilters, cursor?: string) {
  const entries = Object.entries({ ...query, cursor }).filter(
    (entry): entry is [string, string] => Boolean(entry[1]),
  );
  return entries.length > 0
    ? `/restaurants?${new URLSearchParams(entries)}`
    : '/restaurants';
}
