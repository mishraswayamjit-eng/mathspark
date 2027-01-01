// SERVER ONLY: talks to the database. Never import this from a client component.
//
// Reads the rows the parent's report is built from (read only: nothing is
// written, nothing is recomputed) and hands them to buildParentReport(). The
// per-topic numbers are counted from the answers themselves (loadGradeAnswerCounts),
// so the report is right without the child opening Home first.

import { prisma } from '@/lib/db';
import { getTopicsCached } from '@/lib/topicCache';
import { TOPIC_ORDER, buildLookupMap } from '@/lib/sharedUtils';
import { displayName } from '@/lib/displayName';
import { weeklyWindowStart } from '@/lib/studentDashboard';
import { loadStreakAttempts } from '@/lib/student/streakData';
import { loadGradeAnswerCounts } from '@/lib/student/nodeCounts';
import { examReadyOffered } from '@/lib/examReady';
import { loadNodesWithQuestions } from '@/lib/examReady/load';
import { buildParentReport, RECENT_TESTS, type ParentReportData } from './buildReport';

/** Upper bounds on rows read (each is a few small columns). */
const MAX_WEEK_ANSWERS = 6000;
const MAX_CONTENT_ROWS = 5000;
const MAX_LESSON_ROWS = 2000;
const MAX_FLASHCARD_ROWS = 3000;

/**
 * The report for one child, or null when the child does not exist. The caller
 * must already have checked that the signed-in parent owns this child.
 */
export async function loadParentReport(studentId: string, now: Date = new Date()): Promise<ParentReportData | null> {
  const weekStart = weeklyWindowStart(now);
  const finishedTest = { studentId, status: 'completed', score: { not: null } };

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { name: true, grade: true },
  });
  if (!student) return null;
  const offerExamReady = examReadyOffered(student.grade);

  const [
    progress, allTopics, answerCounts, practiceMoments, totalSolved,
    tests, testsFinished, contentViews, lessonLevels, flashcardSessions, weekAnswers, withQuestions,
  ] = await Promise.all([
    prisma.progress.findMany({
      where: { studentId },
      select: { topicId: true, attempted: true, correct: true },
    }),
    getTopicsCached(),
    // Per-topic answers, counted from the Attempt rows (each answer under one topic).
    loadGradeAnswerCounts(studentId, student.grade),
    // The same moments the child's streak and week chart are counted from.
    loadStreakAttempts(studentId, now),
    prisma.attempt.count({ where: { studentId, isCorrect: true } }),
    // The latest finished tests; a few more than are listed, to cover this week.
    prisma.mockTest.findMany({
      where: finishedTest,
      orderBy: { completedAt: 'desc' },
      take: RECENT_TESTS + 20,
      select: { type: true, totalQuestions: true, score: true, timeLimitMs: true, startedAt: true, completedAt: true },
    }),
    prisma.mockTest.count({ where: finishedTest }),
    prisma.contentView.findMany({
      where: { studentId, completedAt: { not: null } },
      select: { kind: true, completedAt: true },
      take: MAX_CONTENT_ROWS,
    }),
    prisma.lessonProgress.findMany({
      where: { studentId },
      select: { completedAt: true, durationSec: true },
      take: MAX_LESSON_ROWS,
    }),
    prisma.flashcardSession.findMany({
      where: { studentId },
      select: { createdAt: true, cardsReviewed: true, duration: true },
      orderBy: { createdAt: 'desc' },
      take: MAX_FLASHCARD_ROWS,
    }),
    prisma.attempt.findMany({
      where: { studentId, createdAt: { gte: weekStart } },
      select: { timeTakenMs: true },
      take: MAX_WEEK_ANSWERS,
    }),
    // Exam readiness: the topics with questions (null on a failed read; src/lib/examReady/load.ts).
    offerExamReady ? loadNodesWithQuestions(student.grade) : Promise.resolve(null),
  ]);

  // Only the child's own grade: a Grade 5 report must not list the Grade 4
  // chapters. (filter() also copies, so the shared topic cache is not re-sorted.)
  const progressMap = buildLookupMap(progress, 'topicId');
  const gradeTopics = allTopics
    .filter((t) => t.grade === student.grade)
    .sort((a, b) => TOPIC_ORDER.indexOf(a.id) - TOPIC_ORDER.indexOf(b.id))
    .map((t) => {
      const p = progressMap.get(t.id);
      return { id: t.id, name: t.name, attempted: p?.attempted ?? 0, correct: p?.correct ?? 0 };
    });

  return buildParentReport({
    now,
    // The child's real first name (capitalised for show), never the leaderboard
    // name: the report is for the child's own grown-up.
    student: { name: displayName(student.name), grade: student.grade },
    gradeTopics,
    // Not read: the report shows answers and bands only, never the engine's
    // mastery or status, and its counts come from `answerCounts`.
    storedNodeMastery: null,
    answerCounts,
    practiceMoments,
    totalSolved,
    tests,
    testsFinished,
    contentViews,
    lessonLevels,
    flashcardSessions,
    weekAnswerTimesMs: weekAnswers.map((a) => a.timeTakenMs),
    examReady: offerExamReady ? { withQuestions } : null,
  });
}
