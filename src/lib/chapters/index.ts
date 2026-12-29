/**
 * Chapters: the finer pieces a child could pick inside a topic (Grades 4 and 5).
 *
 * Used by "Pick a chapter" (design/next-level/pick-a-chapter.md): which grades offer
 * chapters and the check on practice's `chapter` parameter are in ./offer.ts, the topic
 * page's counts in ./counts.ts, and the pool filter in src/lib/adaptive.ts.
 *
 * Everything here is pure and deterministic: no database, no model, no network.
 * The question bank (data/bank) is not bundled with the app's routes, so question
 * counts are not built in. `chapterCounts` counts whatever questions the caller passes
 * (for example the light pool `/api/questions/next` already reads). Bank-wide counts
 * are in design/next-level/chapter-map-audit.md (`node scripts/chapters/audit.mjs`).
 */

import { CHAPTERS, CHAPTER_NODES, type Chapter } from './chapters';
import { classifyInNode, ownNode, type ChapterPick, type ChapterQuestion } from './classify';

export type { Chapter, ChapterPick, ChapterQuestion };
export { CHAPTERS, CHAPTER_NODES };

const BY_ID = new Map<string, Chapter>(CHAPTERS.map((c) => [c.id, c]));
const BY_NODE = new Map<string, Chapter[]>();
for (const c of CHAPTERS) {
  const list = BY_NODE.get(c.nodeId) ?? [];
  list.push(c);
  BY_NODE.set(c.nodeId, list);
}
for (const list of Array.from(BY_NODE.values())) list.sort((a, b) => a.order - b.order);

/** A node's chapters in teaching order; empty for a node the map does not cover. */
export function chaptersForNode(nodeId: string): readonly Chapter[] {
  return BY_NODE.get(nodeId) ?? [];
}

/** A chapter by its id (`<nodeId>.<slug>`), or null. */
export function chapterById(id: string): Chapter | null {
  return BY_ID.get(id) ?? null;
}

/**
 * The chapter, with the rule that placed it, for a question of a mapped node. Null when
 * the question has no node (`nodeId`, or the bank's `node`) or its node has no chapters.
 */
export function chapterPickFor(question: ChapterQuestion): ChapterPick | null {
  const nodeId = ownNode(question);
  return nodeId === null ? null : classifyInNode(nodeId, question);
}

/** The chapter a question belongs to, always one of its own node's chapters; or null. */
export function chapterFor(question: ChapterQuestion): Chapter | null {
  const pick = chapterPickFor(question);
  return pick === null ? null : BY_ID.get(pick.chapterId) ?? null;
}

/**
 * How many of the given questions fall in each chapter of `nodeId`, every chapter listed
 * (0 when empty), in teaching order. Questions of other nodes are ignored.
 */
export function chapterCounts(
  nodeId: string,
  questions: Iterable<ChapterQuestion>,
): Array<{ chapter: Chapter; count: number }> {
  const counts = new Map<string, number>();
  for (const q of Array.from(questions)) {
    if (ownNode(q) !== nodeId) continue;
    const pick = classifyInNode(nodeId, q);
    if (pick) counts.set(pick.chapterId, (counts.get(pick.chapterId) ?? 0) + 1);
  }
  return chaptersForNode(nodeId).map((chapter) => ({ chapter, count: counts.get(chapter.id) ?? 0 }));
}
