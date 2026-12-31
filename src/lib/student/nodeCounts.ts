// SERVER ONLY: talks to the database. Never import this from a client component.
//
// The child's answers in a grade, counted straight from the Attempt rows (reads
// only), per topic-tree node. The parent's report and the child's Progress page
// read their per-topic numbers from here, so they are right the moment an answer
// is stored, not only after Home has recomputed the Brain Engine's analytics.

import { prisma } from '@/lib/db';
import { getTopicsForGrade } from '@/data/topicTree';
import { countAnswersByNode, type GradeAnswerCounts } from './nodeTopics';

/**
 * Every answer in the grade's database topics, and per node (each answer under
 * one node: `nodeIdForQuestion`). Answers are grouped by question in the
 * database, so the rows read grow with the questions answered, not the answers.
 * Null for a grade with no topic tree.
 */
export async function loadGradeAnswerCounts(studentId: string, grade: number): Promise<GradeAnswerCounts | null> {
  const dbTopicIds: string[] = [];
  getTopicsForGrade(grade).forEach((node) => {
    if (dbTopicIds.indexOf(node.dbTopicId) === -1) dbTopicIds.push(node.dbTopicId);
  });
  if (dbTopicIds.length === 0) return null;

  const groups = await prisma.attempt.groupBy({
    by: ['questionId', 'isCorrect'],
    where: { studentId, question: { topicId: { in: dbTopicIds } } },
    _count: { _all: true },
  });
  const ids: string[] = [];
  const seen: Record<string, boolean> = Object.create(null);
  groups.forEach((g) => {
    if (!seen[g.questionId]) { seen[g.questionId] = true; ids.push(g.questionId); }
  });
  const questions = ids.length === 0 ? [] : await prisma.question.findMany({
    where: { id: { in: ids } },
    select: { id: true, topicId: true, subTopic: true, nodeId: true },
  });
  const byId: Record<string, (typeof questions)[number]> = Object.create(null);
  questions.forEach((q) => { byId[q.id] = q; });

  const rows: Array<Parameters<typeof countAnswersByNode>[0][number]> = [];
  groups.forEach((g) => {
    const question = byId[g.questionId];
    if (!question) return;
    const n = g._count._all;
    rows.push({ question, attempted: n, correct: g.isCorrect ? n : 0 });
  });
  return countAnswersByNode(rows, grade);
}
