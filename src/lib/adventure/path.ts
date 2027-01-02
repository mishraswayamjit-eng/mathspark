// Adventure's story words for the practice levels and question difficulty
// (design/adventure/ADVENTURE-2-PLAN.md 2.3; owner decision 2, 1 Jan 2027): a story
// word may be used only with the plain exam term beside it ("Steady path · Medium").
// What a level IS never changes: the same `level=` link and levelForPractice().
//
// Pure: no React, no browser, no look. Unit tested (src/lib/adventure/__tests__).

import type { Difficulty } from '@/types';
import { LEVEL_LABEL, MIXED_LABEL, type LevelOffer, type PracticeLevel } from '@/lib/practice/level';

/** The story word for each level (and Mixed), owner decision 2. */
export const PATH_WORD: Readonly<Record<PracticeLevel | 'mixed', string>> = {
  mixed: 'Surprise me',
  easy: 'Gentle path',
  medium: 'Steady path',
  hard: 'Steep path',
};

/** Between the story word and the plain term. */
export const STORY_JOIN = ' · ';

/** "Steady path · Medium"; "Surprise me · Mixed" for no pinned level. */
export function pathLabel(level: PracticeLevel | null): string {
  if (!level) return `${PATH_WORD.mixed}${STORY_JOIN}${MIXED_LABEL}`;
  return `${PATH_WORD[level]}${STORY_JOIN}${LEVEL_LABEL[level]}`;
}

const LEVEL_OF: Readonly<Record<Difficulty, PracticeLevel>> = { Easy: 'easy', Medium: 'medium', Hard: 'hard' };

/** The path a question is on, by its own difficulty: "Gentle path · Easy" and so on. */
export function difficultyPathLabel(difficulty: Difficulty | string | null | undefined): string {
  const level = difficulty && Object.prototype.hasOwnProperty.call(LEVEL_OF, difficulty) ? LEVEL_OF[difficulty as Difficulty] : 'medium';
  return pathLabel(level);
}

/** The crest on a Hard question. Same grading, same XP, same help: a label only. */
export const CHALLENGE_LABEL = `Challenge stone${STORY_JOIN}Hard`;

/**
 * A Challenge stone: any question served as Hard (in a Mixed quest, and every question
 * on the Steep path). A label only (plan 2.9).
 */
export function isChallenge(question: { difficulty?: string | null } | null | undefined): boolean {
  return !!question && question.difficulty === 'Hard';
}

/**
 * A level offer at camp in story words with the plain term kept: "Try the Steep path
 * next · Hard", "Back to Surprise me · Mixed". The offer itself (its level) is unchanged.
 */
export function storyOfferLabel(offer: LevelOffer): string {
  if (!offer.level) return `Back to ${PATH_WORD.mixed}${STORY_JOIN}${MIXED_LABEL}`;
  return `Try the ${PATH_WORD[offer.level]} next${STORY_JOIN}${LEVEL_LABEL[offer.level]}`;
}
