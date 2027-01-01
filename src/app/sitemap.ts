import type { MetadataRoute } from 'next';
import { buildSitemap, seoConfig } from '@/lib/seo/site';

// /sitemap.xml: the published routes (src/lib/seo/site.ts, publishedRoutes) on the
// public origin. Empty unless this is a production deployment with NEXT_PUBLIC_SITE_URL set.
export default function sitemap(): MetadataRoute.Sitemap {
  return buildSitemap(seoConfig());
}
