// Simple in-memory rate limiter (per-process, suitable for MVP).
// For production at scale, replace with Upstash Redis.

const store = new Map<string, { count: number; resetAt: number }>();
let callCount = 0;

/**
 * Returns true if the request is allowed, false if rate-limited.
 * @param key     Unique key e.g. `auth:1.2.3.4`
 * @param limit   Max requests in the window
 * @param windowMs Window length in milliseconds
 */
export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();

  // Periodic cleanup of expired entries to prevent memory leak
  if (++callCount % 100 === 0) {
    for (const [k, v] of Array.from(store)) {
      if (now > v.resetAt) store.delete(k);
    }
  }

  const entry = store.get(key);

  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (entry.count >= limit) return false;
  entry.count++;
  return true;
}

// ── Failure-counting helpers ────────────────────────────────────────────────
// checkRateLimit counts every request. For lockouts (wrong PIN, wrong password)
// only FAILED attempts should count, so the owner's own successful logins never
// lock them out. Pattern: `isRateLimited` before the check, `recordRateLimitHit`
// after a failure. Same in-memory store, same per-process caveat as above.

/**
 * Returns true if `key` already has `limit` or more hits in its current window.
 * Does not count a hit.
 */
export function isRateLimited(key: string, limit: number): boolean {
  const entry = store.get(key);
  if (!entry || Date.now() > entry.resetAt) return false;
  return entry.count >= limit;
}

/** How many hits `key` has in its current window (0 when none is open). Does not count a hit. */
export function rateLimitHits(key: string): number {
  const entry = store.get(key);
  if (!entry || Date.now() > entry.resetAt) return 0;
  return entry.count;
}

/** Counts one hit (e.g. a failed attempt) against `key`, opening a window if none is open. */
export function recordRateLimitHit(key: string, windowMs: number): void {
  const now = Date.now();
  const entry = store.get(key);
  if (!entry || now > entry.resetAt) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count++;
}

/**
 * Client IP from an `x-forwarded-for` value (first hop; Vercel sets this header).
 * Accepts the raw header value, an array of values, or nothing.
 */
export function clientIpFromForwardedFor(value: unknown): string {
  const raw: unknown = Array.isArray(value) ? value[0] : value;
  if (typeof raw !== 'string') return 'unknown';
  const first = raw.split(',')[0].trim();
  return first || 'unknown';
}
