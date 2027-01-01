// The per-topic rows of a keyed grade (grade2/3/5/6/7/8/9), as the child's
// Progress page and the parent's report both show them.
//
// A keyed grade keeps every question under ONE database topic ("grade5"), so the
// Progress table holds a single row for the whole grade. Its real topics are the
// topic-tree nodes (src/data/topicTree.ts). Their answer counts come from the
// Attempt rows (countAnswersByNode, read by ./nodeCounts.ts), so they never wait
// for a recompute; mastery and status are the ones the Brain Engine stored in
// StudentAnalytics.topicMastery (src/lib/brain/engine.ts, computeTopicMastery).
// This file never recomputes mastery.
//
// Pure: no database. Safe for server and client code.

import { getTopicsForGrade } from '@/data/topicTree';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';
import { nodeIdForQuestion } from '@/lib/sharedUtils';

/**
 * One topic of the child's grade: a topic-tree node with the Brain Engine's
 * stored numbers for it.
 */
export interface NodeTopicRow {
  /** Topic-tree node id, e.g. "gr5_fractions". */
  id: string;
  name: string;
  emoji: string;
  /** Practice link that serves exactly this topic (with `?subTopic=` for keyed grades). */
  href: string;
  /** True for an extra-practice topic (not a chapter of the real paper). */
  extra: boolean;
  /** Answers the engine counted for this topic (its latest window of attempts). */
  attempted: number;
  /** Right answers among `attempted`. */
  correct: number;
  /** 0–1. */
  accuracy: number;
  /** Brain Engine mastery, 0–1. */
  mastery: number;
  /** "mastered" | "strong" | "developing" | "weak" | "not_started". */
  status: string;
}

const NODE_STATUSES = ['mastered', 'strong', 'developing', 'weak', 'not_started'];

/** Answers and right answers. */
export interface AnswerCount {
  attempted: number;
  correct: number;
}

/**
 * The child's answers in a grade, counted straight from the Attempt rows (see
 * loadGradeAnswerCounts in ./nodeCounts.ts): every answer in the grade's
 * database topics (`overall`) and, per topic-tree node, the answers placed
 * there by `nodeIdForQuestion` (`byNode`). An answer counts under one node at
 * most, so the nodes never add up to more than `overall`.
 */
export interface GradeAnswerCounts {
  overall: AnswerCount;
  byNode: Record<string, AnswerCount>;
}

/**
 * Count answers by node. `rows` are answers grouped by question (any grouping
 * works: each row adds its `attempted` and `correct` to one node). Pure.
 */
export function countAnswersByNode(
  rows: ReadonlyArray<{
    question: { topicId: string; subTopic: string | null; nodeId?: string | null };
    attempted: number;
    correct: number;
  }>,
  grade: number,
): GradeAnswerCounts {
  const nodes = getTopicsForGrade(grade);
  const overall: AnswerCount = { attempted: 0, correct: 0 };
  const byNode: Record<string, AnswerCount> = {};
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    overall.attempted += row.attempted;
    overall.correct += row.correct;
    const id = nodeIdForQuestion(row.question, nodes);
    if (!id) continue;
    const c = byNode[id] || (byNode[id] = { attempted: 0, correct: 0 });
    c.attempted += row.attempted;
    c.correct += row.correct;
  }
  return { overall, byNode };
}

/**
 * Per-topic rows for a keyed grade. One row per topic-tree node, in tree order,
 * with the stored per-node mastery (zeros for a node nothing is stored for).
 * Null for a grade with no keyed topic-tree nodes: there the Progress table
 * rows are already one per topic.
 *
 * With `counts` (answers counted from the Attempt rows), each row's answers and
 * right answers come from `counts`, so they are right the moment an answer is
 * stored; the stored engine row then only gives `mastery` and `status`, which
 * are worked out when Home recomputes them.
 */
export function nodeTopicRows(
  storedMastery: unknown,
  grade: number,
  counts?: GradeAnswerCounts | null,
): NodeTopicRow[] | null {
  const nodes = getTopicsForGrade(grade);
  if (!nodes.some((n) => Boolean(n.subTopicKey))) return null;

  let rows: unknown = storedMastery;
  if (typeof rows === 'string') {
    // Older rows may hold the JSON as a string.
    try { rows = JSON.parse(rows); } catch { rows = null; }
  }
  const byId: Record<string, { mastery: number; accuracy: number; attempted: number; status: string }> = {};
  if (Array.isArray(rows)) {
    for (let i = 0; i < rows.length; i++) {
      const row: unknown = rows[i];
      if (!row || typeof row !== 'object') continue;
      const entry = row as { topicId?: unknown; mastery?: unknown; accuracy?: unknown; attemptsCount?: unknown; status?: unknown };
      if (typeof entry.topicId !== 'string') continue;
      const mastery = typeof entry.mastery === 'number' && isFinite(entry.mastery) ? entry.mastery : 0;
      const accuracy = typeof entry.accuracy === 'number' && isFinite(entry.accuracy) ? entry.accuracy : 0;
      const attempted = typeof entry.attemptsCount === 'number' && isFinite(entry.attemptsCount) ? entry.attemptsCount : 0;
      const status = typeof entry.status === 'string' && NODE_STATUSES.indexOf(entry.status) !== -1
        ? entry.status
        : (attempted > 0 ? 'developing' : 'not_started');
      byId[entry.topicId] = { mastery, accuracy, attempted, status };
    }
  }

  return nodes.map((node) => {
    const stored = Object.prototype.hasOwnProperty.call(byId, node.id) ? byId[node.id] : null;
    const counted = counts && Object.prototype.hasOwnProperty.call(counts.byNode, node.id)
      ? counts.byNode[node.id]
      : null;
    let attempted: number;
    let correct: number;
    let accuracy: number;
    if (counts) {
      attempted = counted ? Math.max(0, Math.round(counted.attempted)) : 0;
      correct = counted ? Math.max(0, Math.min(Math.round(counted.correct), attempted)) : 0;
      accuracy = attempted > 0 ? correct / attempted : 0;
    } else {
      attempted = stored ? Math.max(0, Math.round(stored.attempted)) : 0;
      accuracy = stored ? Math.min(1, Math.max(0, stored.accuracy)) : 0;
      correct = Math.round(accuracy * attempted);
    }
    let status = 'not_started';
    if (attempted > 0) {
      // The engine's status once it has seen this topic; until then, "developing".
      status = stored && stored.attempted > 0 ? stored.status : 'developing';
    }
    return {
      id: node.id,
      name: node.name,
      emoji: node.emoji,
      href: practiceUrlForNode(node),
      extra: node.extra === true,
      attempted,
      correct,
      accuracy,
      mastery: stored ? Math.min(1, Math.max(0, stored.mastery)) : 0,
      status,
    };
  });
}
