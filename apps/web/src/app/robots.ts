import type { MetadataRoute } from 'next';
import { isProduction } from '@/lib/deployment';
import { assetUrl } from '@/lib/page-metadata';

export default function robots(): MetadataRoute.Robots {
  return isProduction()
    ? {
        rules: { userAgent: '*', allow: '/' },
        sitemap: assetUrl('/sitemap.xml'),
      }
    : { rules: { userAgent: '*', disallow: '/' } };
}
