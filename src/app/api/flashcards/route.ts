import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import {
  getFlashcardsForGrade,
  getTopicsForGradeFlashcards,
} from '@/data/flashcardData';
import { getTopicColor } from '@/data/topicColors';
import { getStreakMultiplier, getMilestoneProgress, getAchievedMilestone } from '@/lib/flashcardXP';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { computeStreak, istDayStart } from '@/lib/sharedUtils';
import { MS_PER_DAY } from '@/lib/timeConstants';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

// GET /api/flashcards?grade=N
export async function GET(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const { searchParams } = new URL(req.url);
    const grade = parseInt(searchParams.get('grade') ?? '4', 10);

    const gradeCards = getFlashcardsForGrade(grade);
    const gradeCardIds = gradeCards.map((c) => c.id);

    const now = new Date();
    // "Today" is the child's day in India, not the server's.
    const todayStart = istDayStart(now);

    // The three queries below need only the student id (and this grade's card
    // ids), not each other's results, so they run together.
    const [progress, sessions, newCardsToday] = await Promise.all([
      // All FlashcardProgress for this student + grade's cards
      prisma.flashcardProgress.findMany({
        where: { studentId, cardId: { in: gradeCardIds } },
        select: {
          cardId: true,
          leitnerBox: true,
          nextReviewAt: true,
          timesSeen: true,
          timesCorrect: true,
        },
      }),
      // Recent flashcard sessions, for the study streak
      prisma.flashcardSession.findMany({
        // A date window, not a row count: several sessions a day must not cut
        // the streak short.
        where: { studentId, createdAt: { gte: new Date(now.getTime() - 365 * MS_PER_DAY) } },
        select: { createdAt: true },
      }),
      // New cards first seen today, for the daily cap
      prisma.flashcardProgress.count({
        where: {
          studentId,
          lastSeenAt: { gte: todayStart },
          timesSeen: 1,
        },
      }),
    ]);

    const progressMap = new Map(progress.map((p) => [p.cardId, p]));

    // ── Compute per-topic deck stats ────────────────────────────────────────
    const topics = getTopicsForGradeFlashcards(grade);

    const decks = topics.map((t) => {
      const topicCards = gradeCards.filter((c) => c.topicId === t.topicId);
      let dueCount = 0;
      let mastered = 0;
      const boxDist = [0, 0, 0, 0, 0, 0]; // index 0=unseen, 1-5=box levels
      for (const card of topicCards) {
        const p = progressMap.get(card.id);
        if (!p || new Date(p.nextReviewAt) <= now) dueCount++;
        if (p && p.leitnerBox >= 4) mastered++;
        boxDist[p?.leitnerBox ?? 0]++;
      }
      return {
        id: t.topicId,
        name: t.topicName,
        cardCount: topicCards.length,
        dueCount,
        mastered,
        total: topicCards.length,
        topicColor: getTopicColor(t.topicName),
        boxDistribution: boxDist,
      };
    });

    // ── Special decks ───────────────────────────────────────────────────────

    // "Due for Review" — all cards where nextReviewAt <= now (or never seen)
    let totalDue = 0;
    for (const card of gradeCards) {
      const p = progressMap.get(card.id);
      if (!p || new Date(p.nextReviewAt) <= now) totalDue++;
    }

    // Mental math cards
    const mentalCards = gradeCards.filter(
      (c) => c.category === 'mental_math' || c.category === 'warm_up',
    );

    const specialDecks = [
      {
        id: 'due',
        name: 'Due for Review',
        cardCount: totalDue,
        dueCount: totalDue,
        mastered: 0,
        total: totalDue,
        topicColor: '#EF4444',
      },
      {
        id: 'quick',
        name: 'Quick Review',
        cardCount: Math.min(10, gradeCards.length),
        dueCount: 10,
        mastered: 0,
        total: 10,
        topicColor: '#F59E0B',
      },
      {
        id: 'mental_math',
        name: 'Mental Math',
        cardCount: mentalCards.length,
        dueCount: mentalCards.filter((c) => {
          const p = progressMap.get(c.id);
          return !p || new Date(p.nextReviewAt) <= now;
        }).length,
        mastered: mentalCards.filter((c) => {
          const p = progressMap.get(c.id);
          return p && p.leitnerBox >= 4;
        }).length,
        total: mentalCards.length,
        topicColor: '#E879F9',
      },
    ];

    // ── Global stats ────────────────────────────────────────────────────────
    const totalSeen = progress.filter((p) => p.timesSeen > 0).length;
    const totalMastered = progress.filter((p) => p.leitnerBox >= 4).length;

    // ── Flashcard study streak ─────────────────────────────────────────────
    // Consecutive India-time days with at least 1 flashcard session, ending
    // today (or yesterday, when today has none yet).
    const studyStreak = computeStreak(sessions, false, now);

    // ── Daily new card cap info: newCardsToday, fetched above ───────────────

    // ── Streak economy data ────────────────────────────────────────────────
    const milestoneProgress = getMilestoneProgress(studyStreak);
    const streakMultiplier = getStreakMultiplier(studyStreak);

    return NextResponse.json({
      decks: [...specialDecks, ...decks],
      stats: {
        totalCards: gradeCards.length,
        totalSeen,
        totalMastered,
        studyStreak,
        newCardsToday,
        maxNewPerDay: 5,
        streakMultiplier,
        milestoneProgress: {
          current: milestoneProgress.current,
          target: milestoneProgress.target,
          progress: milestoneProgress.progress,
          nextMilestone: milestoneProgress.milestone,
        },
      },
    });
  } catch (err) {
    logError('[flashcards] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
