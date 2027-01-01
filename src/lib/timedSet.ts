/**
 * Timed sets: a short exam-style set on ONE topic, at the real exam's pace, with a
 * clock and a review at the end. Between untimed practice and a whole mock test.
 *
 * A timed set is a kind of mock test (`MockTest.type` = 'timed'): the same tables,
 * server-side grading, clock, submit, XP and review screen. No schema change: the
 * topic is not stored, it is the topic every question of the set belongs to
 * (`timedSetTopic`).
 *
 *   - TIMED_SET_SIZE questions of the topic, for the child's own grade, Medium and Hard
 *     only, never the same question twice in a set, chosen on the server.
 *   - Only from the sources a generated mock may use (`isMockEligibleSource` in
 *     src/lib/mockTest.ts: no real past-paper questions, generated sources only under
 *     their serve flags), usable rows only (not retired, no blank option).
 *   - Offered only where the topic has at least TIMED_SET_SIZE such questions, in the
 *     grades listed in TIMED_SET_GRADES, and never for an extra-practice topic (not a
 *     chapter of the exam).
 *   - The time allowed is the exam's pace, EXAM_PACE_MS_PER_QUESTION (90 seconds) a
 *     question: 15 minutes for 10.
 *
 * Pure: no database, no browser. Safe for server and client code. The database side is
 * src/lib/timedSetPaper.ts.
 */

import { TOPIC_TREE, type TopicNode } from '@/data/topicTree';
import { nodeIdForQuestion } from '@/lib/sharedUtils';

/** `MockTest.type` of a timed set. */
export const TIMED_SET_TYPE = 'timed';

/** Questions in a timed set. A topic with fewer eligible questions offers none. */
export const TIMED_SET_SIZE = 10;

/** The grades whose topic pages offer a timed set (Grade 5 first). */
export const TIMED_SET_GRADES: readonly number[] = [5];

/** The difficulties a timed set draws: exam-like, no Easy. */
export const TIMED_SET_DIFFICULTIES: readonly string[] = ['Medium', 'Hard'];

/** A topic-tree node id is short. Anything longer is not one. */
const MAX_TOPIC_ID_LENGTH = 64;

/** What the topic page needs to offer a timed set. */
export interface TimedSetOffer {
  /** The topic-tree node the set is on. */
  nodeId: string;
  /** Questions in the set. */
  questions: number;
  /** Minutes allowed. */
  minutes: number;
}

/** Kind lines the start route sends back; the topic page shows them as they are. */
export const TIMED_SET_UNAVAILABLE = "This topic doesn't have a timed set yet. Practise is ready for you.";
export const TIMED_SET_OTHER_GRADE = 'Timed sets are for the topics of your own grade.';

/**
 * The topic-tree node a timed set may be built for, or null. Only a known node id (a
 * short string), in one of TIMED_SET_GRADES, that is a chapter of the exam: not an
 * extra-practice topic and not a grade's whole past-paper pool (`_ipm`). Anything else
 * (not a string, empty, too long, unknown) gives null: refused, never an error.
 */
export function timedSetNode(topic: unknown): TopicNode | null {
  if (typeof topic !== 'string') return null;
  const id = topic.trim();
  if (id === '' || id.length > MAX_TOPIC_ID_LENGTH) return null;
  for (let i = 0; i < TOPIC_TREE.length; i++) {
    const node = TOPIC_TREE[i];
    if (node.id !== id) continue;
    if (TIMED_SET_GRADES.indexOf(node.grade) === -1) return null;
    if (node.extra === true || node.id.endsWith('_ipm')) return null;
    return node;
  }
  return null;
}

/** The time allowed for a set of `questions` at `msPerQuestion` each. */
export function timedSetTimeLimitMs(questions: number, msPerQuestion: number): number {
  return Math.max(0, questions) * Math.max(0, msPerQuestion);
}

/** Whole minutes for a time limit, for the words on the topic page. */
export function timedSetMinutes(timeLimitMs: number): number {
  return Math.round(timeLimitMs / 60_000);
}

/** The columns a timed set's selection reads from a question. */
export interface TimedSetCandidate {
  id: string;
  topicId: string;
  subTopic: string;
  nodeId?: string | null;
  difficulty: string;
  source: string;
}

function gradeNodes(grade: number): TopicNode[] {
  return TOPIC_TREE.filter((n) => n.grade === grade);
}

/**
 * The questions a timed set on `node` may use: Medium or Hard, from a source a
 * generated mock may use (`sourceOk`), and belonging to this topic by the one rule
 * every per-topic count uses (`nodeIdForQuestion`: the question's own `nodeId` first,
 * else its sub-topic label). Each id once. The caller's read has already kept to
 * usable rows.
 */
export function timedSetPool<T extends TimedSetCandidate>(
  rows: readonly T[],
  node: Pick<TopicNode, 'id' | 'grade'>,
  sourceOk: (source: string) => boolean,
): T[] {
  const nodes = gradeNodes(node.grade);
  const seen = new Set<string>();
  const out: T[] = [];
  for (let i = 0; i < rows.length; i++) {
    const q = rows[i];
    if (seen.has(q.id)) continue;
    if (TIMED_SET_DIFFICULTIES.indexOf(q.difficulty) === -1) continue;
    if (!sourceOk(q.source)) continue;
    if (nodeIdForQuestion(q, nodes) !== node.id) continue;
    seen.add(q.id);
    out.push(q);
  }
  return out;
}

/** True when a topic has enough eligible questions for a whole set. */
export function timedSetAvailable(poolSize: number): boolean {
  return poolSize >= TIMED_SET_SIZE;
}

/** How many Hard and Medium questions a set of `size` aims for, given the exam's share of Hard. */
export function timedSetSplit(size: number, hardShare: number): { medium: number; hard: number } {
  const share = hardShare >= 0 && hardShare <= 1 ? hardShare : 0.5;
  const hard = Math.round(size * share);
  return { medium: size - hard, hard };
}

/**
 * `rows` in the order a set should take them: a question the child has not met in a
 * recent test first, then the one met longest ago (`seen` maps a question id to how
 * many tests back it was seen, 0 for the latest), in random order within each.
 */
function freshFirst<T extends { id: string }>(rows: T[], seen: Map<string, number>, random: () => number): T[] {
  const a = rows.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const t = a[i];
    a[i] = a[j];
    a[j] = t;
  }
  const age = (q: T) => (seen.has(q.id) ? seen.get(q.id)! : Number.POSITIVE_INFINITY);
  // Array.prototype.sort is stable, so the shuffle decides the order within an age.
  return a.sort((x, y) => (age(x) === age(y) ? 0 : age(x) > age(y) ? -1 : 1));
}

/**
 * The questions of one timed set, from `pool` (timedSetPool): TIMED_SET_SIZE of them,
 * each once, aiming for `split` Medium and Hard (when one level runs short the other
 * makes up the set), fresh questions first. Medium come first, then Hard, as on a
 * mock. Empty when the pool is too small for a whole set: a short set is never made.
 */
export function pickTimedSet<T extends TimedSetCandidate>(
  pool: readonly T[],
  split: { medium: number; hard: number },
  seen: Map<string, number> = new Map(),
  random: () => number = Math.random,
): T[] {
  const size = split.medium + split.hard;
  const unique = timedSetPoolUnique(pool);
  if (size <= 0 || unique.length < size) return [];
  const medium = freshFirst(unique.filter((q) => q.difficulty === 'Medium'), seen, random);
  const hard = freshFirst(unique.filter((q) => q.difficulty === 'Hard'), seen, random);
  let takeHard = Math.min(split.hard, hard.length);
  let takeMedium = Math.min(split.medium, medium.length);
  // One level short: the other fills the set.
  takeHard = Math.min(hard.length, takeHard + (size - takeHard - takeMedium));
  takeMedium = Math.min(medium.length, size - takeHard);
  const chosen = [...medium.slice(0, takeMedium), ...hard.slice(0, takeHard)];
  return chosen.length === size ? chosen : [];
}

function timedSetPoolUnique<T extends { id: string; difficulty: string }>(pool: readonly T[]): T[] {
  const ids = new Set<string>();
  const out: T[] = [];
  for (let i = 0; i < pool.length; i++) {
    if (ids.has(pool[i].id) || TIMED_SET_DIFFICULTIES.indexOf(pool[i].difficulty) === -1) continue;
    ids.add(pool[i].id);
    out.push(pool[i]);
  }
  return out;
}

/**
 * The topic a finished (or running) timed set was on: the node every one of its
 * questions belongs to, or null when they do not share one (or there are none).
 * Used by the review screen for its title and its links back to the topic.
 */
export function timedSetTopic(
  questions: ReadonlyArray<{ topicId: string; subTopic?: string | null; nodeId?: string | null } | null | undefined>,
): TopicNode | null {
  let found: TopicNode | null = null;
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i];
    if (!q) continue;
    let nodeId: string | null = null;
    for (let g = 0; g < TIMED_SET_GRADES.length && !nodeId; g++) {
      nodeId = nodeIdForQuestion({ topicId: q.topicId, subTopic: q.subTopic ?? '', nodeId: q.nodeId }, gradeNodes(TIMED_SET_GRADES[g]));
    }
    if (!nodeId) return null;
    if (found && found.id !== nodeId) return null;
    if (!found) found = TOPIC_TREE.find((n) => n.id === nodeId) ?? null;
    if (!found) return null;
  }
  return found;
}
