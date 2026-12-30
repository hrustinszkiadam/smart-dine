import 'server-only';

import type {
  Menu,
  Restaurant,
  RestaurantFacets,
  RestaurantList,
  RestaurantQuery,
  RestaurantSummary,
} from '@smartdine/contracts';
import { cacheLife, cacheTag } from 'next/cache';
import {
  getMenu as requestMenu,
  getRestaurant as requestRestaurant,
  getRestaurantFacets as requestFacets,
  listRestaurants as requestList,
} from './generated';
import { connect, dataOf } from './server';

export async function listRestaurants(
  query: Partial<RestaurantQuery>,
): Promise<RestaurantList> {
  'use cache';
  cacheTag('restaurants');
  cacheLife('hours');
  return dataOf(await requestList({ ...connect(), query }));
}

export async function listAllRestaurants(): Promise<RestaurantSummary[]> {
  const found: RestaurantSummary[] = [];
  let cursor: string | undefined;
  do {
    const page = await listRestaurants({ cursor, limit: 50 });
    found.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return found;
}

export async function getFacets(): Promise<RestaurantFacets> {
  'use cache';
  cacheTag('restaurants');
  cacheLife('hours');
  return dataOf(await requestFacets(connect()));
}

const slugPattern = /^[a-z0-9-]{1,80}$/;

/** Null when there is no such restaurant. */
export async function getRestaurant(slug: string): Promise<Restaurant | null> {
  return slugPattern.test(slug) ? loadRestaurant(slug) : null;
}

async function loadRestaurant(slug: string): Promise<Restaurant | null> {
  'use cache';
  cacheTag('restaurants', `restaurant:${slug}`);
  const result = await requestRestaurant({ ...connect(), path: { slug } });
  if (result.response?.status === 404) {
    cacheLife('minutes');
    return null;
  }
  cacheLife('hours');
  return dataOf(result);
}

export async function getMenu(id: string, slug: string): Promise<Menu> {
  'use cache';
  cacheTag(`restaurant:${slug}`);
  cacheLife('hours');
  return dataOf(await requestMenu({ ...connect(), path: { id } }));
}
