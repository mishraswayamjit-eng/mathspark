// SERVER ONLY: talks to the database. Never import this from a client component.
//
// Which topics of a grade have questions a child can practise, so the
// exam-readiness view never recommends (or counts) an empty topic. The rows
// counted are the ones practice can serve: the grade's database topics, usable
// rows only, generated sources left out while their kill-switches are off (the
// same `where` parts as /api/questions/next). One grouped read per grade, placed
// under topic-tree nodes in code (nodeIdForQuestion, as the Progress counts are).
//
// Cached in server memory per grade for an hour (the chapter counts use the same
// window; the bank only changes on a deploy). A failed read is logged, not
// cached, and returns null: the screens then show a kind "try again later" line.

import { prisma, USABLE_QUESTION_FILTER, aiSourceFilter } from '@/lib/db';
import { getTopicsForGrade } from '@/data/topicTree';
import { nodeIdForQuestion } from '@/lib/sharedUtils';
import { logError } from '@/lib/logger';

const TTL_MS = 60 * 60 * 1000;
const cache = new Map<number, { at: number; ids: ReadonlySet<string> }>();

/** The node ids of a grade with at least one question to practise, or null when the read failed. */
export async function loadNodesWithQuestions(grade: number): Promise<ReadonlySet<string> | null> {
  const hit = cache.get(grade);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.ids;

  const nodes = getTopicsForGrade(grade);
  const dbTopicIds: string[] = [];
  nodes.forEach((n) => { if (dbTopicIds.indexOf(n.dbTopicId) === -1) dbTopicIds.push(n.dbTopicId); });
  if (dbTopicIds.length === 0) return new Set<string>();

  try {
    const groups = await prisma.question.groupBy({
      by: ['topicId', 'subTopic', 'nodeId'],
      where: { topicId: { in: dbTopicIds }, ...USABLE_QUESTION_FILTER, ...aiSourceFilter() },
      _count: { _all: true },
    });
    const ids = new Set<string>();
    groups.forEach((g) => {
      if (g._count._all <= 0) return;
      const id = nodeIdForQuestion({ topicId: g.topicId, subTopic: g.subTopic, nodeId: g.nodeId }, nodes);
      if (id) ids.add(id);
    });
    cache.set(grade, { at: Date.now(), ids });
    return ids;
  } catch (err) {
    logError('[examReady] topics with questions, grade ' + grade, err);
    return null;
  }
}

/** Tests only: forget every cached set. */
export function clearNodesWithQuestionsCache(): void {
  cache.clear();
}
