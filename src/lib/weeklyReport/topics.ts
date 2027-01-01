// Which topic line of the weekly email an answer belongs to, the same way the
// parent's report places it (src/lib/parentReport/, src/lib/student/nodeTopics.ts).
//
// A keyed grade (one whose topic-tree nodes carry a `subTopicKey`: today every
// grade in the tree, 2 to 9) keeps some or all of its questions under one
// database topic ("grade5" holds all of Grade 5), so grouping by database topic
// gives one line for the whole week. The report's rows are the topic-tree nodes
// (the chapters) instead, and so are the email's: each answer goes to the node
// `nodeIdForQuestion` finds from the question's own node, exactly as
// countAnswersByNode does for the report. An answer no chapter takes still
// counts in the week's totals, as in the report. A grade with no keyed nodes
// keeps one line per database topic.
//
// Pure: no database.

import { getTopicsForGrade } from '@/data/topicTree';
import { nodeIdForQuestion } from '@/lib/sharedUtils';

export interface WeekQuestion {
  topicId: string;
  subTopic: string | null;
  nodeId?: string | null;
}

export interface WeekTopicLines {
  /** True when the lines are topic-tree chapters (a keyed grade). */
  byChapter: boolean;
  /** The line this question's answers count under; null for none (totals only). */
  lineFor(question: WeekQuestion): string | null;
  /** The chapter's name for a chapter line; undefined for anything else. */
  chapterName(lineId: string): string | undefined;
}

export function weekTopicLines(grade: number): WeekTopicLines {
  const nodes = getTopicsForGrade(grade);
  const byChapter = nodes.some((n) => Boolean(n.subTopicKey));
  const names: Record<string, string> = Object.create(null);
  if (byChapter) nodes.forEach((n) => { names[n.id] = n.name; });
  return {
    byChapter,
    lineFor: (question) => (byChapter ? nodeIdForQuestion(question, nodes) : question.topicId),
    chapterName: (lineId) => (byChapter ? names[lineId] : undefined),
  };
}

/**
 * All-time answers per chapter as the "progress" rows bandMoves() reads, from
 * the report's own counts (loadGradeAnswerCounts in src/lib/student/nodeCounts.ts).
 */
export function chapterProgressRows(
  byNode: Record<string, { attempted: number; correct: number }> | null | undefined,
): Array<{ topicId: string; attempted: number; correct: number }> {
  if (!byNode) return [];
  return Object.keys(byNode).map((id) => ({
    topicId: id, attempted: byNode[id].attempted, correct: byNode[id].correct,
  }));
}
