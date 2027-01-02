/**
 * Timed sets, the database side (server only). The rules are in src/lib/timedSet.ts.
 *
 * One light read per topic: the topic's database pool, Medium and Hard, usable rows,
 * the sources a generated mock may use (`mockSourceWhere`), and, as for a generated mock,
 * only questions with a worked solution to show in the review (`hasServedWorkedSolution`).
 * The selection itself is the
 * pure code in timedSet.ts.
 *
 * Whether a topic page offers a set is cached in server memory per topic for an hour
 * (as the chapter counts are): the bank and the serve flags only change on a deploy.
 * A failed read is not cached: the entry is simply absent that time.
 */

import { prisma, USABLE_QUESTION_FILTER } from '@/lib/db';
import {
  EXAM_PACE_MS_PER_QUESTION, examHardShare, hasServedWorkedSolution, isMockEligibleSource, mockSourceWhere, recentTestQuestions,
} from '@/lib/mockTest';
import { logError } from '@/lib/logger';
import type { TopicNode } from '@/data/topicTree';
import {
  TIMED_SET_DIFFICULTIES,
  TIMED_SET_SIZE,
  pickTimedSet,
  timedSetAvailable,
  timedSetMinutes,
  timedSetNode,
  timedSetPool,
  timedSetSplit,
  timedSetTimeLimitMs,
  type TimedSetCandidate,
  type TimedSetOffer,
} from '@/lib/timedSet';

/**
 * The time a timed set allows: TIMED_SET_SIZE questions at the exam's pace (15 minutes).
 * A function, not a constant, so nothing is read from mockTest.ts when this file loads.
 */
export function timedSetTimeLimit(): number {
  return timedSetTimeLimitMs(TIMED_SET_SIZE, EXAM_PACE_MS_PER_QUESTION);
}

/** Every question a timed set on `node` may use (timedSetPool), read from the database. */
export async function timedSetPoolFor(node: TopicNode): Promise<TimedSetCandidate[]> {
  const rows = await prisma.question.findMany({
    where: {
      topicId: node.dbTopicId,
      difficulty: { in: TIMED_SET_DIFFICULTIES.slice() },
      ...mockSourceWhere(),
      ...USABLE_QUESTION_FILTER,
    },
    select: { id: true, topicId: true, subTopic: true, nodeId: true, difficulty: true, source: true, stepByStep: true },
  });
  return timedSetPool(rows.filter(hasServedWorkedSolution), node, isMockEligibleSource);
}

const TTL_MS = 60 * 60 * 1000;
const offerCache = new Map<string, { at: number; offer: TimedSetOffer | null }>();

/** The cache key: the node and the sources mocks may use now (a serve flag changes it). */
function offerKey(nodeId: string): string {
  return `${nodeId}|${mockSourceWhere().source.notIn.join(',')}`;
}

/**
 * What the topic page offers for `nodeId`: a timed set, or null (not a timed-set
 * topic, fewer than TIMED_SET_SIZE eligible questions, or the read failed).
 */
export async function timedSetOfferFor(nodeId: string): Promise<TimedSetOffer | null> {
  const node = timedSetNode(nodeId);
  if (!node) return null;
  const key = offerKey(node.id);
  const hit = offerCache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.offer;
  try {
    const pool = await timedSetPoolFor(node);
    const offer: TimedSetOffer | null = timedSetAvailable(pool.length)
      ? { nodeId: node.id, questions: TIMED_SET_SIZE, minutes: timedSetMinutes(timedSetTimeLimit()) }
      : null;
    offerCache.set(key, { at: Date.now(), offer });
    return offer;
  } catch (err) {
    logError('[timed-set] offer for ' + nodeId, err);
    return null;
  }
}

/** Tests only: forget every cached offer. */
export function clearTimedSetOfferCache(): void {
  offerCache.clear();
}

/**
 * A new timed set on `node` for this child: the question ids in order, and the time
 * allowed. Fresh questions first (the child's recent tests, as for a mock). No
 * questions at all when the topic cannot fill a whole set.
 */
export async function generateTimedSet(
  studentId: string,
  node: TopicNode,
): Promise<{ questions: Array<{ id: string }>; timeLimitMs: number; totalQuestions: number }> {
  const [pool, seen] = await Promise.all([timedSetPoolFor(node), recentTestQuestions(studentId)]);
  const picked = pickTimedSet(pool, timedSetSplit(TIMED_SET_SIZE, examHardShare(node.grade)), seen);
  return {
    questions: picked.map((q) => ({ id: q.id })),
    timeLimitMs: timedSetTimeLimit(),
    totalQuestions: picked.length,
  };
}
