'use server';

import { updateTag } from 'next/cache';
import { cookies } from 'next/headers';
import { getMe } from './generated';
import { connect, dataOf } from './server';

/** Makes the public pages show what an owner or an admin has just saved. */
export async function refreshRestaurant(slug: string) {
  const headers = { cookie: (await cookies()).toString() };
  const me = dataOf(await getMe({ ...connect(), headers }));
  const isOwner = me.memberships.some(
    (own) => own.slug === slug && own.role === 'owner',
  );
  if (!isOwner && !me.isAdmin) throw new Error('Only owners may do this');
  updateTag(`restaurant:${slug}`);
  updateTag('restaurants');
}
