import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { FREE_DAILY_MINUTES, UNLIMITED_THRESHOLD, isUnlimitedPlan } from '@/lib/usageLimits';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { logError } from '@/lib/logger';
import { istDayStart, usageDayKey } from '@/lib/sharedUtils';
import { getEffectivePlan } from '@/lib/tierGate';
import { checkRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

// POST /api/usage/heartbeat
// Called every 60 seconds from practice pages to track daily usage.
export async function POST() {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // One beat a minute per open practice page; 30 a minute leaves room for
    // many tabs at once while stopping a script from adding minutes.
    if (!checkRateLimit(`usage-heartbeat:${studentId}`, 30, 60_000)) {
      return NextResponse.json({ error: 'Too many requests. Try again in a moment.' }, { status: 429 });
    }

    // Monetization OFF → no usage tracking/gating; always allow.
    if (!MONETIZATION_ENABLED) {
      return NextResponse.json({ allowed: true, used: 0, limit: UNLIMITED_THRESHOLD, remaining: null });
    }

    const now      = new Date();
    const today    = usageDayKey(now);   // the India-time day (UsageLog key)
    const dayStart = istDayStart(now);   // its first instant

    const student = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
    if (!student) throw new Error('Student not found');

    // Upsert daily usage log (increment 1 minute per heartbeat). This row is
    // keyed by the India day, so its count is today's minutes.
    const log = await prisma.usageLog.upsert({
      where:  { studentId_date: { studentId, date: today } },
      update: { minutesUsed: { increment: 1 } },
      create: { studentId, date: today, minutesUsed: 1 },
      select: { minutesUsed: true },
    });
    const newUsed = log.minutesUsed;

    // Keep the student's daily counters in step. The day test is the India day
    // (as in src/lib/llm/usage.ts, which shares lastActiveDate): comparing UTC
    // dates here used to reset the AI chat count between 00:00 and 05:30 IST.
    // Each write carries its own condition, so concurrent heartbeats (or a chat
    // message) cannot both reset the day.
    await prisma.$transaction(async (tx) => {
      const reset = await tx.student.updateMany({
        where: {
          id: studentId,
          OR: [{ lastActiveDate: null }, { lastActiveDate: { lt: dayStart } }],
        },
        data: { dailyUsageMinutes: 1, aiChatMessagesUsedToday: 0, lastActiveDate: today },
      });
      if (reset.count !== 1) {
        await tx.student.update({
          where: { id: studentId },
          data:  { dailyUsageMinutes: { increment: 1 }, lastActiveDate: today },
        });
      }
    });

    // The limit comes from a paid plan that has not run out.
    const plan  = await getEffectivePlan(studentId, now);
    const limit = plan ? plan.dailyLimitMinutes : FREE_DAILY_MINUTES;

    if (isUnlimitedPlan(limit)) {
      return NextResponse.json({ allowed: true, used: newUsed, limit, remaining: null });
    }

    const remaining = Math.max(0, limit - newUsed);
    return NextResponse.json({ allowed: remaining > 0, used: newUsed, limit, remaining });
  } catch (err) {
    if ((err as Error).message === 'Student not found') {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }
    logError('[heartbeat]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
