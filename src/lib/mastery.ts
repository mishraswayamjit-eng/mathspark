import { prisma } from './db';
import type { MasteryLevel } from '@/types';
import { istDayStart } from './sharedUtils';
import { masteryLevelFrom } from './masteryRule';

/**
 * Recalculate mastery from the student's last 10 first tries on a topic, by the
 * one rule in ./masteryRule.ts (`masteryLevelFrom`):
 *   >= 80% correct, from at least 5 counted tries → Mastered
 *   >= 40% correct                                → Practicing
 *   <  40% correct                                → NotStarted
 */
// India has one time zone and no daylight saving: UTC + 5:30.
const IST_OFFSET_MS = 330 * 60 * 1000;

/** How many recent attempts are read to find the last 10 first tries. */
const RECENT_READ = 60;

/** One recent attempt, as read for mastery. */
interface RecentAttempt {
  isCorrect: boolean;
  questionId?: string;
  createdAt?: Date | string;
}

/** The calendar day in India an attempt was made on, e.g. "2026-11-17". */
function indiaDay(when: Date | string): string {
  return new Date(new Date(when).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * The last 10 attempts that count for mastery, from a newest-first list.
 *
 * Only the FIRST attempt at a question on a given India-time day counts. Later
 * tries at the same question that day (the review round, "review mistakes")
 * are made after the correct answer has been shown, so they say little about
 * what the child knows. A row without a question id or a time is always kept.
 */
export function lastTenFirstTries<T extends RecentAttempt>(newestFirst: T[]): T[] {
  const seen: Record<string, boolean> = Object.create(null);
  const kept: T[] = [];
  // Oldest first, so the first try of the day is the one that is kept.
  for (let i = newestFirst.length - 1; i >= 0; i--) {
    const a = newestFirst[i];
    if (a.questionId && a.createdAt) {
      const key = a.questionId + '|' + indiaDay(a.createdAt);
      if (seen[key]) continue;
      seen[key] = true;
    }
    kept.push(a);
  }
  return kept.slice(-10);
}

/**
 * The same, for the newest `RECENT_READ` attempts of one topic.
 *
 * When that read is full, the oldest day in it may be cut in two: a child who
 * answers many questions in one day can have the FIRST try at a question fall
 * just outside the rows read while a later try the same day is inside them.
 * That later try would then pass for a first try. So the part of that oldest
 * day that was not read is looked up (question ids only), and tries at those
 * questions on that day are left out. Only the oldest day can be affected: on
 * any newer day, the first try is newer than the oldest row and so was read.
 */
async function firstTriesForMastery(
  studentId: string,
  topicId: string,
  newestFirst: Array<{ isCorrect: boolean; questionId: string; createdAt: Date }>,
) {
  if (newestFirst.length < RECENT_READ) return lastTenFirstTries(newestFirst);
  const oldest = newestFirst[newestFirst.length - 1];
  if (!oldest || !oldest.createdAt) return lastTenFirstTries(newestFirst);
  const oldestAt = new Date(oldest.createdAt);
  const dayStart = istDayStart(oldestAt);
  const earlier = await prisma.attempt.findMany({
    where: { studentId, question: { topicId }, createdAt: { gte: dayStart, lt: oldestAt } },
    select: { questionId: true },
    distinct: ['questionId'],
  });
  if (earlier.length === 0) return lastTenFirstTries(newestFirst);
  const triedEarlier: Record<string, boolean> = Object.create(null);
  for (let i = 0; i < earlier.length; i++) triedEarlier[earlier[i].questionId] = true;
  const day = indiaDay(oldestAt);
  return lastTenFirstTries(
    newestFirst.filter((a) => !(triedEarlier[a.questionId] && indiaDay(a.createdAt) === day)),
  );
}

export async function calculateMastery(
  studentId: string,
  topicId: string,
): Promise<MasteryLevel> {
  const read = await prisma.attempt.findMany({
    where: {
      studentId,
      question: { topicId },
    },
    orderBy: { createdAt: 'desc' },
    take: RECENT_READ,
    select: { isCorrect: true, questionId: true, createdAt: true },
  });
  const recent = await firstTriesForMastery(studentId, topicId, read);
  return masteryFromFirstTries(recent);
}

/** The mastery level for a topic from its counted first tries (see lastTenFirstTries). */
export function masteryFromFirstTries(firstTries: ReadonlyArray<{ isCorrect: boolean }>): MasteryLevel {
  return masteryLevelFrom(firstTries.filter((a) => a.isCorrect).length, firstTries.length);
}

// Coalesce concurrent recomputes per (student, topic). `updateProgress` is
// fired fire-and-forget on every attempt, so a burst of rapid answers would
// otherwise stampede the DB with many redundant full-table recounts. While one
// recompute is in flight we only mark the key dirty; the running pass then does
// exactly one trailing recompute so the final persisted counts still reflect
// the latest attempts (never a stale overwrite). Keyed per warm instance.
const inFlightProgress = new Map<string, boolean>(); // key -> dirty

async function recomputeProgress(studentId: string, topicId: string): Promise<void> {
  const where = { studentId, question: { topicId } };

  const [read, attempted, correct] = await prisma.$transaction([
    prisma.attempt.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: RECENT_READ,
      select: { isCorrect: true, questionId: true, createdAt: true },
    }),
    prisma.attempt.count({ where }),
    prisma.attempt.count({ where: { studentId, question: { topicId }, isCorrect: true } }),
  ]);

  // Derive mastery from the last 10 first tries (see lastTenFirstTries)
  const recent = await firstTriesForMastery(studentId, topicId, read);
  const mastery = masteryFromFirstTries(recent);

  await prisma.progress.upsert({
    where:  { studentId_topicId: { studentId, topicId } },
    update: { attempted, correct, mastery },
    create: { studentId, topicId, attempted, correct, mastery },
  });
}

/**
 * Recalculate and persist mastery + aggregate counts for a student/topic pair.
 * Uses a single batched transaction (3 queries → 1 round-trip) + 1 upsert.
 * Concurrent calls for the same (student, topic) are coalesced into one running
 * recompute plus a single trailing pass (see `inFlightProgress`).
 */
export async function updateProgress(studentId: string, topicId: string): Promise<void> {
  const key = `${studentId}::${topicId}`;

  // A recompute is already running for this key — mark dirty and let it catch up.
  if (inFlightProgress.has(key)) {
    inFlightProgress.set(key, true);
    return;
  }

  inFlightProgress.set(key, false);
  try {
    do {
      // Clear the dirty flag before computing; any call that arrives during the
      // recompute will set it again, triggering exactly one more pass.
      inFlightProgress.set(key, false);
      await recomputeProgress(studentId, topicId);
    } while (inFlightProgress.get(key));
  } finally {
    inFlightProgress.delete(key);
  }
}
