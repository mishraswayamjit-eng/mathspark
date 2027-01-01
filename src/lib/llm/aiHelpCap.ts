// The daily count for the smaller AI helpers (stuck coach, lesson re-explain,
// session wrap-up), per child and per India-time day, in server memory, the
// same way the board coach counts its looks. No database column: a cold start
// or a second server instance starts its own count, so the cap is a ceiling
// per instance, not an exact number.
//
// The cap comes from the child's entitlements (src/lib/billing/entitlements.ts):
// with payments off that is today's env cap (aiHelpDailyCap), unchanged.

import { rateLimitHits, recordRateLimitHit } from '@/lib/rateLimit';
import { istDayNumber } from '@/lib/sharedUtils';
import { decideDailyCap, type AiHelpKind } from '@/lib/llm/dailyCaps';
import type { Entitlements } from '@/lib/billing/entitlements';

const DAY_MS = 24 * 60 * 60_000;

/**
 * Counts one use of `kind` for this child today and says whether it may go
 * ahead. Call it just before the model would be called; a use that is not
 * allowed is not counted.
 */
export function takeAiHelpUse(
  kind: AiHelpKind,
  studentId: string,
  ent: Pick<Entitlements, 'help'>,
  now: number = Date.now(),
): boolean {
  const key = `ai-help-day:${kind}:${studentId}:${istDayNumber(now)}`;
  if (!decideDailyCap(rateLimitHits(key), ent.help.daily[kind]).allowed) return false;
  recordRateLimitHit(key, DAY_MS);
  return true;
}
