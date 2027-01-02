/**
 * How many questions each level ("Pick a level") can serve for a topic, and for each of
 * its chapters when the topic offers "Pick a chapter". Server only.
 *
 * The rows are exactly the pool a pinned level draws from (`levelPoolRows` in
 * src/lib/adaptive.ts: the topic's own pool, usable rows, the generated-source
 * switches `AI_QUESTIONS_SERVE` and `AI_TEXTBOOK_SERVE` applied by `aiSourceFilter`),
 * counted by difficulty; a chapter's rows are the ones `chapterFor` puts in it, as the
 * practice route does. The child's seen window is not applied: a level that has
 * questions but has run out for this child is still offered (the practice screen's
 * "run out" offer handles it).
 *
 * Cached in server memory per topic for an hour (as the chapter counts are). A failed
 * read gives null and is not cached: every level is then offered, as before.
 */

import { levelPoolRows } from '@/lib/adaptive';
import { chapterFor, type ChapterQuestion } from '@/lib/chapters';
import { logError } from '@/lib/logger';
import { countLevels, type LevelCounts, type TopicLevelCounts } from './level';

export type { TopicLevelCounts };

const TTL_MS = 60 * 60 * 1000;
const cache = new Map<string, { at: number; counts: TopicLevelCounts }>();

/** Counts a pool's rows, whole and by chapter. Pure: exported for the tests. */
export function topicLevelCountsFrom(
  rows: readonly (ChapterQuestion & { difficulty: string })[],
  withChapters: boolean,
): TopicLevelCounts {
  const byChapter = new Map<string, { difficulty: string }[]>();
  if (withChapters) {
    for (const q of rows) {
      const c = chapterFor(q);
      if (!c) continue;
      const list = byChapter.get(c.id);
      if (list) list.push(q);
      else byChapter.set(c.id, [q]);
    }
  }
  const chapters: Record<string, LevelCounts> = {};
  byChapter.forEach((list, id) => {
    chapters[id] = countLevels(list);
  });
  return { all: countLevels(rows), chapters };
}

/**
 * The level counts for a practice pool: a database topic and its sub-topic key (empty
 * for a whole chapter topic). `withChapters`: also count by chapter (Grade 5 topics).
 */
export async function levelCountsFor(topicId: string, subTopicKey: string, withChapters: boolean): Promise<TopicLevelCounts | null> {
  const key = `${topicId}|${subTopicKey.trim().toLowerCase()}|${withChapters ? 'c' : ''}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.counts;
  try {
    const rows = await levelPoolRows(topicId, subTopicKey);
    const counts = topicLevelCountsFrom(rows, withChapters);
    cache.set(key, { at: Date.now(), counts });
    return counts;
  } catch (err) {
    logError('[levels] counts for ' + key, err);
    return null;
  }
}

/** Tests only: forget every cached count. */
export function clearLevelCountCache(): void {
  cache.clear();
}
