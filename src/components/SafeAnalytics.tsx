'use client';

import { Analytics } from '@vercel/analytics/next';
import { analyticsSafeUrl } from '@/lib/analyticsUrl';

/**
 * Vercel Analytics without the one-time secrets in /auth/ page addresses.
 * A client component, because `beforeSend` is a function.
 */
export default function SafeAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: analyticsSafeUrl(event.url) })} />;
}
