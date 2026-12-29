/**
 * Where "Pick a chapter" is offered, and the check that a practice link's `chapter`
 * parameter may be honoured.
 *
 * The chapter map covers Grades 4 and 5, but children are offered chapters only in the
 * grades listed in CHAPTER_GRADES (Grade 5 in this release). Everywhere else the topic
 * page shows no chapter list and practice ignores `chapter`, exactly as for a grade with
 * no chapters. Widen the list to offer another mapped grade; nothing else changes.
 *
 * Pure: no database. Safe for server and client code.
 */

import { TOPIC_TREE, type TopicNode } from '@/data/topicTree';
import { chapterById, chaptersForNode, type Chapter } from './index';

/** The grades whose children may pick a chapter. */
export const CHAPTER_GRADES: readonly number[] = [5];

/** A chapter id is `<nodeId>.<slug>`: short. Anything longer is not one. */
const MAX_CHAPTER_ID_LENGTH = 80;

function nodeById(nodeId: string): TopicNode | null {
  for (let i = 0; i < TOPIC_TREE.length; i++) {
    if (TOPIC_TREE[i].id === nodeId) return TOPIC_TREE[i];
  }
  return null;
}

/**
 * The chapters a child may pick for a topic-tree node, in teaching order. Empty for a
 * grade not in CHAPTER_GRADES, an unknown node, or a node with fewer than two chapters
 * (one chapter is the whole topic: nothing to pick).
 */
export function chaptersOfferedFor(nodeId: string): readonly Chapter[] {
  const node = nodeById(nodeId);
  if (!node || CHAPTER_GRADES.indexOf(node.grade) === -1) return [];
  const list = chaptersForNode(node.id);
  return list.length >= 2 ? list : [];
}

/**
 * The chapter to limit practice to, or null to practise as usual.
 *
 * `topicId` and `subTopic` are the practice request's own parameters. The chapter is
 * honoured only when it is a known chapter id AND it belongs to the very topic being
 * practised (the node whose database topic is `topicId` and whose key is `subTopic`)
 * AND that topic offers chapters (chaptersOfferedFor). Anything else (empty, too long,
 * unknown, another topic's chapter, another grade) gives null: ignored, never an error.
 */
export function chapterForPractice(
  topicId: string,
  subTopic: string,
  chapterParam: string | null | undefined,
): Chapter | null {
  const raw = (chapterParam ?? '').trim();
  if (raw === '' || raw.length > MAX_CHAPTER_ID_LENGTH) return null;
  const chapter = chapterById(raw);
  if (!chapter) return null;
  const node = nodeById(chapter.nodeId);
  if (!node || node.dbTopicId !== topicId) return null;
  if ((node.subTopicKey ?? '').toLowerCase() !== subTopic.trim().toLowerCase()) return null;
  if (chaptersOfferedFor(node.id).length === 0) return null;
  return chapter;
}

/** A practice link limited to one chapter: the same link with `chapter=<id>` added. */
export function practiceHrefWithChapter(practiceHref: string, chapterId: string): string {
  const sep = practiceHref.indexOf('?') === -1 ? '?' : '&';
  return `${practiceHref}${sep}chapter=${encodeURIComponent(chapterId)}`;
}

/** One row of a topic page's chapter list: what the child reads, and how many questions it has. */
export interface ChapterChoice {
  id: string;
  name: string;
  blurb: string;
  /** Teaching order, 1, 2, 3 … */
  order: number;
  /** Questions that practice can serve in this chapter (more than 0). */
  count: number;
}

/**
 * The rows to show for a node, from per-chapter counts (`chapterCounts`). A chapter with
 * no servable questions is left out (it could not be practised). Null when the node does
 * not offer chapters, or fewer than two chapters are left: then the section is absent.
 */
export function chapterChoicesFrom(
  nodeId: string,
  counts: ReadonlyArray<{ chapter: Chapter; count: number }>,
): ChapterChoice[] | null {
  const offered = chaptersOfferedFor(nodeId);
  if (offered.length === 0) return null;
  const byId = new Map<string, number>();
  for (const row of counts) byId.set(row.chapter.id, row.count);
  const rows: ChapterChoice[] = [];
  for (const c of offered) {
    const count = byId.get(c.id) ?? 0;
    if (count > 0) rows.push({ id: c.id, name: c.name, blurb: c.blurb, order: c.order, count });
  }
  return rows.length >= 2 ? rows : null;
}
