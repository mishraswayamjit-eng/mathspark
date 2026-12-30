import { MS_PER_DAY } from '@/lib/timeConstants';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { computeCardXP, getStreakMultiplier } from '@/lib/flashcardXP';
import { creditCappedXP, ensureCurrentWeekLeague } from '@/lib/leaderboard';
import { heldBackByDailyCap } from '@/lib/xpCapNote';
import { getFlashcardById } from '@/data/flashcardData';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { validateBody, ValidationError } from '@/lib/validateBody';
import { checkRateLimit } from '@/lib/rateLimit';
import { computeStreak, usageDayKey } from '@/lib/sharedUtils';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

// Leitner box → review interval in days
const BOX_INTERVALS = [0, 1, 2, 5, 14, 30]; // index 0 unused; box 1→1d, box 2→2d, etc.

const BOX_NAMES = ['', 'Rookie', 'Rising', 'Strong', 'Expert', 'Master'];

/** The streak multiplier tops out at 30 days, so a month of sessions is enough to read. */
const STREAK_LOOKBACK_DAYS = 31;

/**
 * POST /api/flashcards/progress
 * Body: { cardId, correct: boolean }
 *
 * Updates Leitner box state for one card:
 *   correct → box = min(box + 1, 5), streak++
 *   wrong   → box = 1, streak = 0
 * Sets nextReviewAt = now + BOX_INTERVALS[newBox] days
 *
 * This is where flashcard XP is earned: the card's XP (times the flashcard
 * study-streak multiplier) is credited here, through the same daily cap as
 * practice, onto the daily log, the weekly league and the lifetime total.
 * `xpEarned` in the reply is what was actually credited (0 once the day's cap
 * is reached).
 *
 * Returns oldBox, newBox, leveledUp, milestone flags for client celebrations.
 */
export async function POST(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!checkRateLimit(`fc-progress:${studentId}`, 30, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    const { cardId, correct } = validateBody<{ cardId?: string; correct?: boolean }>(
      await req.json(),
      { cardId: 'string?', correct: 'boolean?' },
    );

    if (!cardId || typeof correct !== 'boolean') {
      return NextResponse.json(
        { error: 'cardId and correct (boolean) required' },
        { status: 400 },
      );
    }
    // Only real cards (the static deck content) can be recorded and earn XP.
    if (cardId.length > 100 || !getFlashcardById(cardId)) {
      return NextResponse.json({ error: 'Unknown card' }, { status: 404 });
    }

    const now = new Date();
    const today = usageDayKey(now);

    // League week and flashcard study streak, read before the transaction (as
    // the attempts route does): only a right answer can earn anything.
    let membershipId: string | null = null;
    let streakMultiplier = 1;
    if (correct) {
      const [membership, sessions] = await Promise.all([
        ensureCurrentWeekLeague(studentId).catch((err) => {
          logError('[flashcards/progress] ensureCurrentWeekLeague failed:', err);
          return null;
        }),
        prisma.flashcardSession.findMany({
          where:  { studentId, createdAt: { gte: new Date(now.getTime() - STREAK_LOOKBACK_DAYS * MS_PER_DAY) } },
          select: { createdAt: true },
        }),
      ]);
      membershipId = membership ? membership.id : null;
      // Days in a row with a flashcard session, in India-time days (today's
      // session is saved at its end, so a run that reached yesterday counts).
      streakMultiplier = getStreakMultiplier(computeStreak(sessions, false, now));
    }

    const result = await prisma.$transaction(async (tx) => {
      // Lock this child's daily-log row first: every XP credit for the child
      // (practice answers and flashcards) waits here for the one before it, so
      // the daily cap holds and the same card cannot be paid twice at once.
      await tx.usageLog.upsert({
        where:  { studentId_date: { studentId, date: today } },
        update: { xpEarned: { increment: 0 } },
        create: { studentId, date: today },
      });

      const existing = await tx.flashcardProgress.findUnique({
        where: { studentId_cardId: { studentId, cardId } },
      });

      const wasNew = !existing;
      const oldBox = existing?.leitnerBox ?? 0; // 0 = never seen
      const newBox = correct ? Math.min(Math.max(oldBox, 1) + 1, 5) : 1;
      const intervalDays = BOX_INTERVALS[newBox] ?? 1;
      const nextReviewAt = new Date(now.getTime() + intervalDays * MS_PER_DAY);

      const streak = correct ? (existing?.streakOnCard ?? 0) + 1 : 0;

      const progress = await tx.flashcardProgress.upsert({
        where: { studentId_cardId: { studentId, cardId } },
        create: {
          studentId,
          cardId,
          leitnerBox: newBox,
          nextReviewAt,
          timesSeen: 1,
          timesCorrect: correct ? 1 : 0,
          lastSeenAt: now,
          streakOnCard: streak,
        },
        update: {
          leitnerBox: newBox,
          nextReviewAt,
          timesSeen: { increment: 1 },
          timesCorrect: correct ? { increment: 1 } : undefined,
          lastSeenAt: now,
          streakOnCard: streak,
        },
      });

      // Detect level-up and milestones
      const leveledUp = correct && newBox > oldBox && oldBox > 0;
      const reachedMastery = newBox === 5 && oldBox < 5;
      const reachedStrong = newBox >= 3 && oldBox < 3;

      // Server-authoritative anti-tap: derive how long since this exact card was
      // last answered from the stored `lastSeenAt` (NOT a client-supplied timer).
      // Re-answering the same card faster than ANTI_SPAM_MS earns 0 XP, so a script
      // hammering one cardId can't farm XP. A brand-new card has no prior timestamp
      // (undefined → full XP); it can only be spammed on the *next* submit.
      const elapsedMs = existing?.lastSeenAt ? now.getTime() - existing.lastSeenAt.getTime() : undefined;

      // Compute XP for this card, then credit it through the daily cap.
      const cardXP = computeCardXP(correct, leveledUp, reachedMastery, reachedStrong, elapsedMs);
      const xpAsked = Math.round(cardXP.xp * streakMultiplier);
      const xpCredited = await creditCappedXP(tx, studentId, membershipId, xpAsked, today);
      // Display only: the day's cap held some of this card's XP back.
      const xpCapped = heldBackByDailyCap(xpAsked, xpCredited);

      return { progress, wasNew, oldBox, newBox, leveledUp, reachedMastery, reachedStrong, cardXP, xpCredited, xpCapped };
    });

    return NextResponse.json({
      ok: true,
      oldBox: result.oldBox,
      newBox: result.progress.leitnerBox,
      oldBoxName: BOX_NAMES[result.oldBox] ?? '',
      newBoxName: BOX_NAMES[result.newBox] ?? '',
      leveledUp: result.leveledUp,
      reachedMastery: result.reachedMastery,
      reachedStrong: result.reachedStrong,
      wasNew: result.wasNew,
      nextReviewAt: result.progress.nextReviewAt,
      streakOnCard: result.progress.streakOnCard,
      xpEarned: result.xpCredited,
      xpCapped: result.xpCapped,
      xpBreakdown: result.cardXP.breakdown,
      streakMultiplier,
    });
  } catch (err) {
    if (err instanceof ValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    logError('[flashcards/progress] Error:', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}
