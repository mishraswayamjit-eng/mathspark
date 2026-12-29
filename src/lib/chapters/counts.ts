/**
 * Per-chapter question counts for a topic page ("Pick a chapter"). Server only.
 *
 * The counts are of the questions chapter practice can actually serve: the topic's own
 * database topic and node, usable rows only, generated sources switched off by their
 * kill-switches left out (the same `where` that `/api/questions/next` reads on its
 * chapter path, so a row's "24 questions" is what practice draws from). One light read
 * per topic (four short columns, about 300 rows for the biggest Grade 5 topic), then
 * classified in code by `chapterCounts`.
 *
 * Cached in server memory per topic for an hour (the topic-list cache uses the same
 * window). A deploy starts with an empty cache, and the bank only changes on a deploy.
 * A failed read is not cached: the section is simply absent that time.
 */

import { prisma, USABLE_QUESTION_FILTER, aiSourceFilter } from '@/lib/db';
import { TOPIC_TREE } from '@/data/topicTree';
import { logError } from '@/lib/logger';
import { chapterCounts } from './index';
import { chapterChoicesFrom, chaptersOfferedFor, type ChapterChoice } from './offer';

const TTL_MS = 60 * 60 * 1000;
const cache = new Map<string, { at: number; rows: ChapterChoice[] | null }>();

/** The chapter rows for a topic-tree node, or null when the topic shows no chapter list. */
export async function chapterChoicesForNode(nodeId: string): Promise<ChapterChoice[] | null> {
  if (chaptersOfferedFor(nodeId).length === 0) return null;
  const node = TOPIC_TREE.find((n) => n.id === nodeId);
  if (!node) return null;

  const hit = cache.get(nodeId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.rows;

  try {
    const rows = await prisma.question.findMany({
      where: { topicId: node.dbTopicId, nodeId: node.id, ...USABLE_QUESTION_FILTER, ...aiSourceFilter() },
      select: { nodeId: true, subTopic: true, questionText: true, questionLatex: true },
    });
    const choices = chapterChoicesFrom(nodeId, chapterCounts(nodeId, rows));
    cache.set(nodeId, { at: Date.now(), rows: choices });
    return choices;
  } catch (err) {
    logError('[chapters] counts for ' + nodeId, err);
    return null;
  }
}

/** Tests only: forget every cached count. */
export function clearChapterCountCache(): void {
  cache.clear();
}
