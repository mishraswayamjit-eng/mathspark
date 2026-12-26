import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { FREE_DAILY_MINUTES, UNLIMITED_THRESHOLD, isUnlimitedPlan, isPracticeAllowed } from '@/lib/usageLimits';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { MONETIZATION_ENABLED } from '@/lib/monetization';
import { logError } from '@/lib/logger';
import { istDayStart, usageDayKey } from '@/lib/sharedUtils';
import { getEffectivePlan } from '@/lib/tierGate';

export const dynamic = 'force-dynamic';

// GET /api/usage/check
export async function GET() {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    // Monetization OFF → everyone is effectively subscribed with unlimited usage.
    if (!MONETIZATION_ENABLED) {
      return NextResponse.json({
        allowed:   true,
        used:      0,
        limit:     UNLIMITED_THRESHOLD,
        remaining: null,
        trial:     { isSubscribed: true, lifetimeQuestions: 0, todayQuestions: 0 },
      });
    }

    const now = new Date();
    const [student, plan, todayLog, lifetimeCount, todayAttemptCount] = await Promise.all([
      prisma.student.findUnique({ where: { id: studentId }, select: { id: true } }),
      // Paid status: a paid plan that has not run out (Student.subscriptionId
      // is never cleared when a plan ends).
      getEffectivePlan(studentId, now),
      // Today's minutes: the India-day UsageLog row the heartbeat counts into.
      prisma.usageLog.findUnique({
        where:  { studentId_date: { studentId, date: usageDayKey(now) } },
        select: { minutesUsed: true },
      }),
      prisma.attempt.count({ where: { studentId } }),
      prisma.attempt.count({
        where: {
          studentId,
          createdAt: { gte: istDayStart(now) },
        },
      }),
    ]);

    if (!student) return NextResponse.json({ error: 'Student not found' }, { status: 404 });

    const used  = todayLog ? todayLog.minutesUsed : 0;
    const limit = plan ? plan.dailyLimitMinutes : FREE_DAILY_MINUTES;

    const allowed   = isUnlimitedPlan(limit) || isPracticeAllowed(used, limit);
    const remaining = isUnlimitedPlan(limit) ? null : Math.max(0, limit - used);

    const trial = {
      isSubscribed:      plan !== null,
      lifetimeQuestions: lifetimeCount,
      todayQuestions:    todayAttemptCount,
    };

    return NextResponse.json({ allowed, used, limit, remaining, trial });
  } catch (err) {
    logError('[usage/check]', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
