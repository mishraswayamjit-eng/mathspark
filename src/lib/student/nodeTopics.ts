// The per-topic rows of a keyed grade (grade2/3/5/6/7/8/9), as the child's
// Progress page and the parent's report both show them.
//
// A keyed grade keeps every question under ONE database topic ("grade5"), so the
// Progress table holds a single row for the whole grade. Its real topics are the
// topic-tree nodes (src/data/topicTree.ts), and their numbers are the ones the
// Brain Engine already worked out and stored in StudentAnalytics.topicMastery
// (src/lib/brain/engine.ts, computeTopicMastery). This file only reads them:
// it never recomputes mastery.
//
// Pure: no database. Safe for server and client code.

import { getTopicsForGrade } from '@/data/topicTree';
import { practiceUrlForNode } from '@/lib/brain/practiceUrl';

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

/**
 * Per-topic rows for a keyed grade. One row per topic-tree node, in tree order,
 * with the stored per-node mastery (zeros for a node nothing is stored for).
 * Null for a grade whose topics each have their own database topic (Grade 4):
 * there the Progress table rows are already one per topic.
 */
export function nodeTopicRows(storedMastery: unknown, grade: number): NodeTopicRow[] | null {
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
    const attempted = stored ? Math.max(0, Math.round(stored.attempted)) : 0;
    const accuracy = stored ? Math.min(1, Math.max(0, stored.accuracy)) : 0;
    return {
      id: node.id,
      name: node.name,
      emoji: node.emoji,
      href: practiceUrlForNode(node),
      extra: node.extra === true,
      attempted,
      correct: Math.round(accuracy * attempted),
      accuracy,
      mastery: stored ? Math.min(1, Math.max(0, stored.mastery)) : 0,
      status: stored && attempted > 0 ? stored.status : 'not_started',
    };
  });
}
