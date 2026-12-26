import type { FlashCard } from '@/types';

// ── Types ────────────────────────────────────────────────────────────────────

export interface QuizOption {
  id: string;       // 'A' | 'B' | 'C' | 'D'
  text: string;
  isCorrect: boolean;
}

export interface QuizQuestion {
  cardId: string;
  cardFront: string;
  cardFormula?: string;
  topicName: string;
  difficulty: number;
  options: QuizOption[];
  timeLimitMs: number;
}

/** A deck card with its four answer choices, as /api/flashcards/deck?options=1 sends it. */
export interface FlashCardWithOptions extends FlashCard {
  options?: QuizOption[];
}

// ── Questions ────────────────────────────────────────────────────────────────

/**
 * Turn a deck (fetched with `options=1`, so the server has already built each
 * card's four choices) into quiz questions. This module no longer reads the
 * card bank, so it adds nothing big to the page that uses it. A card that came
 * without choices (should not happen) is left out rather than shown broken.
 */
export function generateQuizQuestions(cards: FlashCardWithOptions[]): QuizQuestion[] {
  return cards
    .filter((card) => Array.isArray(card.options) && card.options.length > 0)
    .map((card) => ({
      cardId: card.id,
      cardFront: card.front,
      cardFormula: card.formula,
      topicName: card.topicName,
      difficulty: card.difficulty,
      options: card.options as QuizOption[],
      timeLimitMs: 12000, // 12 seconds per question
    }));
}

// ── Scoring ──────────────────────────────────────────────────────────────────

const BASE_POINTS = 10;

/** Speed multiplier based on how fast the answer was given */
export function getSpeedMultiplier(timeTakenMs: number): number {
  if (timeTakenMs < 3000) return 2.0;
  if (timeTakenMs < 7000) return 1.5;
  if (timeTakenMs < 10000) return 1.0;
  return 0.5;
}

/** Combo multiplier based on consecutive correct streak */
export function getComboMultiplier(combo: number): number {
  if (combo >= 7) return 2.0;
  if (combo >= 5) return 1.5;
  if (combo >= 3) return 1.2;
  return 1.0;
}

/** Calculate points for a single correct answer */
export function calculatePoints(timeTakenMs: number, combo: number): number {
  return Math.round(BASE_POINTS * getSpeedMultiplier(timeTakenMs) * getComboMultiplier(combo));
}
