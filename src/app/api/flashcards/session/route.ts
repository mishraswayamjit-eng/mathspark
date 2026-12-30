import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getAchievedMilestone, getMilestoneProgress } from '@/lib/flashcardXP';
import { creditCappedXP, ensureCurrentWeekLeague } from '@/lib/leaderboard';
import { heldBackByDailyCap } from '@/lib/xpCapNote';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { checkRateLimit } from '@/lib/rateLimit';
import { computeStreak, istDayStart, usageDayKey } from '@/lib/sharedUtils';
import { MS_PER_DAY } from '@/lib/timeConstants';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

const MODES = ['classic', 'quiz', 'speed', 'match', 'warmup', 'voice'];

/** Longest a session can sensibly last, in seconds (a stored figure only). */
const MAX_DURATION_S = 6 * 60 * 60;

/** A whole number from 0 to `max`, or null when `value` is not one. */
function wholeNumber(value: number | undefined, max: number): number | null {
  if (value === undefined) return 0;
  if (typeof value !== 'number' || !isFinite(value) || value < 0 || value > max) return null;
  return Math.round(value);
}

/**
 * POST /api/flashcards/session
 * Body: { mode, cardsReviewed, cardsCorrect?, duration? }
 *
 * Records a finished flashcard session. The counts are stored for the child's
 * own statistics only: XP is never worked out from them (card XP is earned,
 * and checked, card by card in /api/flashcards/progress). The one reward here
 * is the study-streak milestone bonus, which the server works out from the
 * sessions it has recorded, and pays at most once a day (on the day's first
 * session), through the daily XP cap.
 */
export async function POST(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!checkRateLimit(`fc-session:${studentId}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
    }

    const body = validateBody<{ mode: string; cardsReviewed: number; cardsCorrect?: number; duration?: number }>(
      rawBody,
      { mode: 'string', cardsReviewed: 'number', cardsCorrect: 'number?', duration: 'number?' },
    );

    if (MODES.indexOf(body.mode) === -1) {
      return NextResponse.json({ error: 'Invalid mode' }, { status: 400 });
    }
    const cardsReviewed = wholeNumber(body.cardsReviewed, 1000);
    if (cardsReviewed === null || cardsReviewed < 1) {
      return NextResponse.json({ error: 'Invalid cardsReviewed' }, { status: 400 });
    }
    const cardsCorrect = wholeNumber(body.cardsCorrect, cardsReviewed);
    if (cardsCorrect === null) {
      return NextResponse.json({ error: 'Invalid cardsCorrect' }, { status: 400 });
    }
    const duration = wholeNumber(body.duration, MAX_DURATION_S);
    if (duration === null) {
      return NextResponse.json({ error: 'Invalid duration' }, { status: 400 });
    }

    const now = new Date();
    const today = usageDayKey(now);
    const todayStart = istDayStart(now);

    // ── Study streak (India-time days), counting this session as today's ────
    const sessions = await prisma.flashcardSession.findMany({
      where:  { studentId, createdAt: { gte: new Date(now.getTime() - 365 * MS_PER_DAY) } },
      select: { createdAt: true },
    });
    const dailyStreak = computeStreak(sessions.concat([{ createdAt: now }]), false, now);
    const milestone = getAchievedMilestone(dailyStreak);

    const membership = milestone
      ? await ensureCurrentWeekLeague(studentId).catch((err) => {
          logError('[flashcards/session] ensureCurrentWeekLeague failed:', err);
          return null;
        })
      : null;

    const { session, milestoneXP, milestoneToday, milestoneCapped } = await prisma.$transaction(async (tx) => {
      // Lock this child's daily-log row, so two sessions saved at once are
      // handled one after the other and only the first can be the day's first.
      await tx.usageLog.upsert({
        where:  { studentId_date: { studentId, date: today } },
        update: { xpEarned: { increment: 0 } },
        create: { studentId, date: today },
      });

      // The milestone is reached on the day's first session; later sessions
      // the same day have the same streak and are not paid again.
      const earlierToday = await tx.flashcardSession.count({
        where: { studentId, createdAt: { gte: todayStart } },
      });
      const isFirstToday = earlierToday === 0;
      const reached = isFirstToday && milestone !== null;

      const credited = reached && milestone
        ? await creditCappedXP(tx, studentId, membership ? membership.id : null, milestone.xpBonus, today)
        : 0;

      const created = await tx.flashcardSession.create({
        data: {
          studentId,
          mode: body.mode,
          cardsReviewed,
          cardsCorrect,
          duration,
          xpEarned: credited,
        },
      });

      return {
        session: created, milestoneXP: credited, milestoneToday: reached,
        // Display only: the day's cap held some of the milestone bonus back.
        milestoneCapped: reached && milestone ? heldBackByDailyCap(milestone.xpBonus, credited) : false,
      };
    });

    const milestoneProgress = getMilestoneProgress(dailyStreak);

    return NextResponse.json({
      ok: true,
      sessionId: session.id,
      // Only the milestone bonus is paid here; card XP was paid card by card.
      xp: {
        total: milestoneXP,
        milestoneBonus: milestoneXP,
        capped: milestoneCapped,
      },
      streak: {
        days: dailyStreak,
        achievedMilestone: milestoneToday ? milestone : null,
        nextMilestone: milestoneProgress.milestone,
        progress: milestoneProgress.progress,
      },
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[flashcards/session] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
