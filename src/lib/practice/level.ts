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
export function levelOffers(level: PracticeLevel | null): LevelOffer[] {
  if (!level) return [{ level: 'hard', label: `Try ${LEVEL_LABEL.hard} next` }];
  const offers: LevelOffer[] = [];
  const up = nextLevelUp(level);
  if (up) offers.push({ level: up, label: `Try ${LEVEL_LABEL[up]} next` });
  offers.push({ level: null, label: `Back to ${MIXED_LABEL}` });
  return offers;
}
