/**
 * The child's AI meters as the routes use them (server only): the database
 * count of `meters.ts` first, today's in-memory counter when the database step
 * fails. Limits come from the child's entitlements: with payments off each
 * daily cap is exactly today's env value and there is no monthly allowance, so
 * the routes answer as they always have (the same caps, the same kind lines).
 *
 *   takeCoachLook   board-coach looks        UsageLog.coachLooks
 *   reserveVoice    characters spoken live   UsageLog.voiceChars (refundVoice gives them back)
 *   takeListen      spoken turns listened to UsageLog.listenTurns
 *   takeHelpUse     AI helper uses           UsageLog.helpUses (all kinds; the per-kind daily
 *                                            caps stay in memory, src/lib/llm/aiHelpCap.ts)
 *
 * Speaking requests a day (`voiceCalls`) stay in memory: a guard against
 * endless tiny requests, the same on every plan, not an allowance.
 */

import { rateLimitHits, recordRateLimitHit } from '@/lib/rateLimit';
import { istDayNumber } from '@/lib/sharedUtils';
import { decideDailyCap, type AiHelpKind } from '@/lib/llm/dailyCaps';
import { aiHelpLeftToday, recordAiHelpUse } from '@/lib/llm/aiHelpCap';
import { refundVoiceChars, reserveVoiceChars, takeListenTurn } from '@/lib/speech/voiceBudget';
import type { Entitlements } from './entitlements';
import { giveBackMeter, takeMeter } from './meters';

const DAY_MS = 24 * 60 * 60_000;

export type MeterAnswer = { allowed: true } | { allowed: false; reason: 'daily' | 'monthly' };

const YES: MeterAnswer = { allowed: true };
const DAILY: MeterAnswer = { allowed: false, reason: 'daily' };

type Ent = Pick<Entitlements, 'period'>;

function periodStart(ent: Ent): Date | null {
  return ent.period ? ent.period.start : null;
}

/** One board-coach look. At the cap the route gives its usual kind line. */
export async function takeCoachLook(
  studentId: string,
  ent: Pick<Entitlements, 'coach' | 'period'>,
  now: number = Date.now(),
): Promise<MeterAnswer> {
  const r = await takeMeter(
    studentId, 'coach', 1,
    { daily: ent.coach.daily, monthly: ent.coach.monthly, periodStart: periodStart(ent) },
    new Date(now),
  );
  if (r.allowed === true) return YES;
  if (r.allowed === false) return { allowed: false, reason: r.reason };
  // The database step failed: today's in-memory count (the key the route always used).
  const key = `coach-board-day:${studentId}:${istDayNumber(now)}`;
  if (!decideDailyCap(rateLimitHits(key), ent.coach.daily).allowed) return DAILY;
  recordRateLimitHit(key, DAY_MS);
  return YES;
}

/** Characters held for one speech; give them back with `refundVoice` (same `via`) if it is not made. */
export type VoiceHold = (MeterAnswer & { via: 'db' | 'memory' });

export async function reserveVoice(
  studentId: string,
  chars: number,
  ent: Pick<Entitlements, 'voiceChars' | 'period'>,
  now: number = Date.now(),
): Promise<VoiceHold> {
  const n = Math.max(0, Math.ceil(chars));
  const r = await takeMeter(
    studentId, 'voiceChars', n,
    { daily: ent.voiceChars.daily, monthly: ent.voiceChars.monthly, periodStart: periodStart(ent) },
    new Date(now),
  );
  if (r.allowed === true) return { allowed: true, via: 'db' };
  if (r.allowed === false) return { allowed: false, reason: r.reason, via: 'db' };
  return reserveVoiceChars(studentId, n, ent, now)
    ? { allowed: true, via: 'memory' }
    : { allowed: false, reason: 'daily', via: 'memory' };
}

export async function refundVoice(
  studentId: string,
  chars: number,
  via: 'db' | 'memory',
  now: number = Date.now(),
): Promise<void> {
  const n = Math.max(0, Math.ceil(chars));
  if (via === 'memory') {
    refundVoiceChars(studentId, n, now);
    return;
  }
  await giveBackMeter(studentId, 'voiceChars', n, new Date(now));
}

/** One spoken turn listened to. */
export async function takeListen(
  studentId: string,
  ent: Pick<Entitlements, 'listenTurns' | 'period'>,
  now: number = Date.now(),
): Promise<MeterAnswer> {
  const r = await takeMeter(
    studentId, 'listenTurns', 1,
    { daily: ent.listenTurns.daily, monthly: ent.listenTurns.monthly, periodStart: periodStart(ent) },
    new Date(now),
  );
  if (r.allowed === true) return YES;
  if (r.allowed === false) return { allowed: false, reason: r.reason };
  return takeListenTurn(studentId, ent, now) ? YES : DAILY;
}

/**
 * One use of an AI helper. The per-kind daily cap is checked in memory (as
 * before); the database counts every kind together for the monthly allowance.
 * A use that is not allowed is counted nowhere.
 */
export async function takeHelpUse(
  kind: AiHelpKind,
  studentId: string,
  ent: Pick<Entitlements, 'help' | 'period'>,
  now: number = Date.now(),
): Promise<boolean> {
  if (!aiHelpLeftToday(kind, studentId, ent, now)) return false;
  const r = await takeMeter(
    studentId, 'help', 1,
    { daily: null, monthly: ent.help.monthly, periodStart: periodStart(ent) },
    new Date(now),
  );
  if (r.allowed === false) return false;
  recordAiHelpUse(kind, studentId, now);
  return true;
}
