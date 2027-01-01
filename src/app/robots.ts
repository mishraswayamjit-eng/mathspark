import type { MetadataRoute } from 'next';
import { buildRobots, seoConfig } from '@/lib/seo/site';

// /robots.txt. The rules live in src/lib/seo/site.ts (buildRobots): production lets
// ordinary crawlers and OAI-SearchBot fetch public pages but not the app, APIs or /dev;
// preview and local builds block everything. AI training crawlers are one open setting there (AI_TRAINING_CRAWLERS).
export default function robots(): MetadataRoute.Robots {
  return buildRobots(seoConfig());
}
