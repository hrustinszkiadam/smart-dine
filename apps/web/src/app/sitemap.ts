import type { MetadataRoute } from 'next';
import { connection } from 'next/server';
import { sitemapEntries } from '@/features/seo/sitemap-entries';
import { listAllRestaurants } from '@/lib/api/restaurants';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // The API is offline during the build
  await connection();
  return sitemapEntries(await listAllRestaurants());
}
