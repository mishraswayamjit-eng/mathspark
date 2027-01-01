// The daily count for the smaller AI helpers (stuck coach, lesson re-explain,
// session wrap-up), per child, per kind and per India-time day, in server
// memory. The database keeps one count for all kinds together
// (UsageLog.helpUses, src/lib/billing/childMeters.ts), which is what a plan's
// monthly allowance is measured against; the per-kind daily caps stay here, so
// a cold start or a second server instance starts its own per-kind count and
// each cap is a ceiling per instance, as before.
//
// The cap comes from the child's entitlements (src/lib/billing/entitlements.ts):
// with payments off that is today's env cap (aiHelpDailyCap), unchanged.

import { rateLimitHits, recordRateLimitHit } from '@/lib/rateLimit';
import { istDayNumber } from '@/lib/sharedUtils';
import { decideDailyCap, type AiHelpKind } from '@/lib/llm/dailyCaps';
import type { Entitlements } from '@/lib/billing/entitlements';

const DAY_MS = 24 * 60 * 60_000;

function helpKey(kind: AiHelpKind, studentId: string, now: number): string {
  return `ai-help-day:${kind}:${studentId}:${istDayNumber(now)}`;
}

/** Is there a use of `kind` left for this child today (in this server's count)? Counts nothing. */
export function aiHelpLeftToday(
  kind: AiHelpKind,
  studentId: string,
  ent: Pick<Entitlements, 'help'>,
  now: number = Date.now(),
): boolean {
  return decideDailyCap(rateLimitHits(helpKey(kind, studentId, now)), ent.help.daily[kind]).allowed;
}

/** Counts one use of `kind` for this child today (in this server's count). */
export function recordAiHelpUse(kind: AiHelpKind, studentId: string, now: number = Date.now()): void {
  recordRateLimitHit(helpKey(kind, studentId, now), DAY_MS);
}

/**
 * Counts one use of `kind` for this child today and says whether it may go
 * ahead. Call it just before the model would be called; a use that is not
 * allowed is not counted. In server memory only: the routes use
 * `takeHelpUse` (src/lib/billing/childMeters.ts), which adds the database
 * count for the monthly allowance; Home's narration still calls this one.
 */
export function takeAiHelpUse(
  kind: AiHelpKind,
  studentId: string,
  ent: Pick<Entitlements, 'help'>,
  now: number = Date.now(),
): boolean {
  if (!aiHelpLeftToday(kind, studentId, ent, now)) return false;
  recordAiHelpUse(kind, studentId, now);
  return true;
}
