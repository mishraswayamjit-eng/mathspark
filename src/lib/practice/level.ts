/**
 * "Pick a level": the check that a practice link's `level` parameter may be honoured,
 * and the small helpers the topic page and the practice screen share.
 *
 * A child practising a topic may keep the session to one difficulty (Easy, Medium or
 * Hard) instead of the adaptive mix. The choice travels in the practice link as
 * `level=easy|medium|hard` and is resolved on the server by `levelForPractice()` (the
 * practice page and `/api/questions/next` and `/api/questions/similar` all use it).
 * Anything else is ignored: the session is "Mixed", exactly as before. The level is
 * never stored in the database; the topic page may remember the last choice on the
 * device (`levelStorageKey`).
 *
 * Pure: no database, no browser. Safe for server and client code.
 */

import type { Difficulty } from '@/types';

/** A pinned level, as it appears in a link. */
export type PracticeLevel = 'easy' | 'medium' | 'hard';

/** The three levels, easiest first. */
export const PRACTICE_LEVELS: readonly PracticeLevel[] = ['easy', 'medium', 'hard'];

/** What the child reads for each level. */
export const LEVEL_LABEL: Record<PracticeLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/** What the child reads for no pinned level (today's adaptive practice). */
export const MIXED_LABEL = 'Mixed';

const DIFFICULTY_OF: Record<PracticeLevel, Difficulty> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/**
 * The level to keep practice to, or null for Mixed (the adaptive mix). Only the exact
 * words `easy`, `medium` and `hard` count (any case, spaces around ignored); anything
 * else (empty, unknown, too long) gives null: ignored, never an error.
 */
export function levelForPractice(levelParam: string | null | undefined): PracticeLevel | null {
  const raw = (levelParam ?? '').trim().toLowerCase();
  if (raw.length > 10) return null;
  return raw === 'easy' || raw === 'medium' || raw === 'hard' ? raw : null;
}

/** The question difficulty (as stored on a question) for a level. */
export function difficultyForLevel(level: PracticeLevel): Difficulty {
  return DIFFICULTY_OF[level];
}

/** The level one up, or null from Hard (nothing higher). */
export function nextLevelUp(level: PracticeLevel): PracticeLevel | null {
  const i = PRACTICE_LEVELS.indexOf(level);
  return i >= 0 && i < PRACTICE_LEVELS.length - 1 ? PRACTICE_LEVELS[i + 1] : null;
}

/**
 * A practice link with the level set: `level=<level>` added, or any `level` taken out
 * for Mixed (null). Every other parameter (the topic key, a chapter, sample mode) is kept.
 */
export function practiceHrefWithLevel(practiceHref: string, level: PracticeLevel | null): string {
  const q = practiceHref.indexOf('?');
  const path = q === -1 ? practiceHref : practiceHref.slice(0, q);
  const kept = (q === -1 ? '' : practiceHref.slice(q + 1))
    .split('&')
    .filter((part) => part !== '' && part.split('=')[0] !== 'level');
  if (level) kept.push(`level=${level}`);
  return kept.length > 0 ? `${path}?${kept.join('&')}` : path;
}

/**
 * Where the topic page remembers a child's last choice on this device: one key per
 * child, so two children sharing a tablet keep their own.
 */
export function levelStorageKey(studentId: string | null | undefined): string {
  return `mathspark_practice_level_${studentId && studentId.length <= 64 ? studentId : 'anon'}`;
}

/** A remembered value read back: a level, or null for Mixed (also for anything unreadable). */
export function parseStoredLevel(stored: string | null | undefined): PracticeLevel | null {
  return levelForPractice(stored);
}

/** One way on from the end of a session (or from a level that has run out). */
export interface LevelOffer {
  /** The level to practise next; null is Mixed. */
  level: PracticeLevel | null;
  /** The button's words, e.g. "Try Hard next" or "Back to Mixed". */
  label: string;
}

/**
 * The level changes a session-end screen offers. From Mixed: "Try Hard next". From a
 * pinned level: the next level up (if any), then Mixed. The same list serves a level
 * that has run out of new questions (the next level up or Mixed, never the same level).
 */
export function levelOffers(level: PracticeLevel | null, counts?: LevelCounts | null): LevelOffer[] {
  if (!level) return levelIsEmpty(counts, 'hard') ? [] : [{ level: 'hard', label: `Try ${LEVEL_LABEL.hard} next` }];
  const offers: LevelOffer[] = [];
  // The next level up that has questions (from Easy, Hard when Medium has none).
  let up = nextLevelUp(level);
  while (up && levelIsEmpty(counts, up)) up = nextLevelUp(up);
  if (up) offers.push({ level: up, label: `Try ${LEVEL_LABEL[up]} next` });
  offers.push({ level: null, label: `Back to ${MIXED_LABEL}` });
  return offers;
}

// ── Which levels have questions ("level availability") ───────────────────────
//
// A level with no question to serve is not offered as if it had some: the topic page's
// picker and the practice top bar show it disabled with a kind line. The counts come
// from the server (src/lib/practice/levelCounts.ts: the same pool a pinned level draws
// from, with the generated-source switches applied exactly as serving applies them).
// Unknown counts (null: a failed read) change nothing: every level is offered, as before.

/** How many questions each level can serve, for a topic or one chapter. */
export type LevelCounts = Record<PracticeLevel, number>;

/** Counts by stored difficulty ("Easy", "Medium", "Hard"); anything else is not counted. */
export function countLevels(rows: Iterable<{ difficulty: string }>): LevelCounts {
  const out: LevelCounts = { easy: 0, medium: 0, hard: 0 };
  for (const r of Array.from(rows)) {
    for (const l of PRACTICE_LEVELS) {
      if (r.difficulty === DIFFICULTY_OF[l]) out[l] += 1;
    }
  }
  return out;
}

/** True only when the counts are known and the level has no question (Mixed is never empty here). */
export function levelIsEmpty(counts: LevelCounts | null | undefined, level: PracticeLevel | null): boolean {
  return !!counts && level !== null && !(counts[level] > 0);
}

/** The level to use: the chosen one, or Mixed (null) when it is known to have no question. */
export function usableLevel(choice: PracticeLevel | null, counts: LevelCounts | null | undefined): PracticeLevel | null {
  return levelIsEmpty(counts, choice) ? null : choice;
}

/** A topic's level counts: the whole topic, and each chapter by id (a chapter with no row is absent). */
export interface TopicLevelCounts {
  all: LevelCounts;
  chapters: Record<string, LevelCounts>;
}

/** One chapter's counts (none when it has no row). */
export function chapterLevelCounts(levels: TopicLevelCounts, chapterId: string): LevelCounts {
  return levels.chapters[chapterId] ?? { easy: 0, medium: 0, hard: 0 };
}

/** The kind line for a level with no question yet. */
export function emptyLevelLine(level: PracticeLevel, where: 'topic' | 'chapter' = 'topic'): string {
  return `No ${LEVEL_LABEL[level]} questions in this ${where} yet. Try another level.`;
}
