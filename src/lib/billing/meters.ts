/**
 * Per-child meters in the database (server only): board-coach looks, voice
 * characters, listening turns and helper uses, on the child's `UsageLog` row
 * for the India-time day (design/SUBSCRIPTION-PLAN.md, section 4.2). They used
 * to live in server memory, where each server instance kept its own count and a
 * cold start reset it; a paid allowance needs one count.
 *
 * `takeMeter` runs in one transaction under a per-child advisory lock (the
 * pattern of the invoice sequence), reads today's row and, when there is a
 * monthly allowance, the sum since the allowance period began, refuses if
 * either limit would be passed, and otherwise adds the amount. So two requests
 * at once (chat and voice together) cannot both slip past a limit.
 *
 * Limits: the daily cap is the child's entitlement (with payments off, exactly
 * today's env value); the monthly allowance applies only when a plan sets one.
 *
 * Safe fallback: if the database step fails (for example before the new columns
 * exist), the error is logged and the caller uses today's in-memory counter
 * (`via: 'memory'`), so a child is never refused because of it.
 */

import { prisma } from '@/lib/db';
import { logError } from '@/lib/logger';
import { usageDayKey } from '@/lib/sharedUtils';

export type MeterKey = 'coach' | 'voiceChars' | 'listenTurns' | 'help';

/** The UsageLog column of each meter. */
export const METER_COLUMN = {
  coach: 'coachLooks',
  voiceChars: 'voiceChars',
  listenTurns: 'listenTurns',
  help: 'helpUses',
} as const satisfies Record<MeterKey, string>;

type MeterColumn = (typeof METER_COLUMN)[MeterKey];

export interface MeterLimit {
  /** Today's cap; null = no daily cap here (checked elsewhere). */
  daily: number | null;
  /** The allowance for the period; null = none. */
  monthly: number | null;
  /** Where the period began; the monthly allowance is skipped without it. */
  periodStart: Date | null;
}

export type MeterTake =
  | { allowed: true; via: 'db' }
  | { allowed: false; reason: 'daily' | 'monthly'; via: 'db' }
  /** The database step failed: use today's in-memory counter instead. */
  | { allowed: null; via: 'memory' };

const METER_SELECT = { coachLooks: true, voiceChars: true, listenTurns: true, helpUses: true } as const;

function whole(n: number): number {
  return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
}

/**
 * The pure decision: may `amount` more be used, given what is used today and
 * in the period? (The database step and the tests both use it.)
 */
export function decideMeter(
  usedToday: number,
  usedInPeriod: number,
  amount: number,
  limit: Pick<MeterLimit, 'daily' | 'monthly'>,
): { allowed: true } | { allowed: false; reason: 'daily' | 'monthly' } {
  const n = whole(amount);
  if (limit.daily !== null && whole(usedToday) + n > whole(limit.daily)) return { allowed: false, reason: 'daily' };
  if (limit.monthly !== null && whole(usedInPeriod) + n > whole(limit.monthly)) return { allowed: false, reason: 'monthly' };
  return { allowed: true };
}

/**
 * Counts `amount` on `meter` for this child today, if it fits. A refused take
 * counts nothing. `{ allowed: null }` means the database could not be used:
 * the caller falls back to its in-memory counter.
 */
export async function takeMeter(
  studentId: string,
  meter: MeterKey,
  amount: number,
  limit: MeterLimit,
  now: Date = new Date(),
): Promise<MeterTake> {
  const column: MeterColumn = METER_COLUMN[meter];
  const n = whole(amount);
  const date = usageDayKey(now);
  try {
    const answer = await prisma.$transaction(async (tx) => {
      // One child's meters are taken one at a time; released when the transaction ends.
      const lockKey = `meter:${studentId}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;

      const today = await tx.usageLog.findUnique({
        where: { studentId_date: { studentId, date } },
        select: METER_SELECT,
      });
      const usedToday = today ? today[column] : 0;

      let usedInPeriod = 0;
      if (limit.monthly !== null && limit.periodStart) {
        const sum = await tx.usageLog.aggregate({
          where: { studentId, date: { gte: usageDayKey(limit.periodStart) } },
          _sum: METER_SELECT,
        });
        usedInPeriod = sum._sum[column] ?? 0;
      }
      const monthly = limit.periodStart ? limit.monthly : null;
      const decision = decideMeter(usedToday, usedInPeriod, n, { daily: limit.daily, monthly });
      if (!decision.allowed) return { allowed: false as const, reason: decision.reason, via: 'db' as const };

      if (n > 0) {
        await tx.usageLog.upsert({
          where: { studentId_date: { studentId, date } },
          create: { studentId, date, [column]: n },
          update: { [column]: { increment: n } },
        });
      }
      return { allowed: true as const, via: 'db' as const };
    });
    if (!answer || typeof answer !== 'object') throw new Error('no answer from the meter transaction');
    return answer;
  } catch (err) {
    logError(`[meters] ${meter}: the database count failed; the in-memory count is used`, err);
    return { allowed: null, via: 'memory' };
  }
}

/**
 * Gives back `amount` taken today (the speech or the model call was not made).
 * Never takes the count below zero. Returns false when the database could not
 * be used (the caller then gives back to its in-memory counter, if it used it).
 */
export async function giveBackMeter(
  studentId: string,
  meter: MeterKey,
  amount: number,
  now: Date = new Date(),
): Promise<boolean> {
  const column: MeterColumn = METER_COLUMN[meter];
  const n = whole(amount);
  if (n <= 0) return true;
  const date = usageDayKey(now);
  try {
    const row = await prisma.usageLog.findUnique({
      where: { studentId_date: { studentId, date } },
      select: METER_SELECT,
    });
    if (!row) return true;
    const back = Math.min(n, row[column]);
    if (back <= 0) return true;
    await prisma.usageLog.updateMany({
      where: { studentId, date, [column]: { gte: back } },
      data: { [column]: { decrement: back } },
    });
    return true;
  } catch (err) {
    logError(`[meters] ${meter}: could not give back`, err);
    return false;
  }
}
