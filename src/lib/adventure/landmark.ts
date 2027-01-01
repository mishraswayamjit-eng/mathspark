// The landmark at camp (design/adventure/ADVENTURE-2-PLAN.md 2.5 and 2.8): the topic's
// lighthouse has five windows, lit by the topic's mastery band exactly like MasteryDots
// (0, 2, 3, 4, 5). A NEW window is celebrated only when the band the server reports has
// really moved up since the band this device last showed at camp for that topic. The
// band always comes from masteryBand() via the progress the app already reads; nothing
// here decides mastery.
//
// Pure: no React, no browser, no look. Unit tested (src/lib/adventure/__tests__).

import type { MasteryBandId } from '@/lib/masteryBand';

/** Lit windows per band: the same 0, 2, 3, 4, 5 as MASTERY_DOTS (checked in the tests). */
export const LANDMARK_WINDOWS: Readonly<Record<MasteryBandId, number>> = {
  not_started: 0,
  keep_practising: 2,
  getting_there: 3,
  strong: 4,
  mastered: 5,
};

export const WINDOW_COUNT = 5;

const ORDER: readonly MasteryBandId[] = ['not_started', 'keep_practising', 'getting_there', 'strong', 'mastered'];

export function isBandId(v: unknown): v is MasteryBandId {
  return typeof v === 'string' && (ORDER as readonly string[]).indexOf(v) >= 0;
}

/** 0 (Not started) to 4 (Mastered). */
export function bandRank(id: MasteryBandId): number {
  return ORDER.indexOf(id);
}

export interface CampLandmark {
  /** Windows lit now. */
  windows: number;
  /** The band moved up since this device last showed camp for the topic: light the new window(s). */
  movedUp: boolean;
  /** Windows that were lit before (only meaningful when movedUp). */
  windowsBefore: number;
}

/**
 * The landmark for camp. `now`: the band the server's progress gives today (null when it
 * could not be read: no landmark moment, the calm line only). `lastShown`: the band this
 * device showed at camp last time for this topic (null the first time, or when the
 * device's note was lost: no moment either, so a lost note can never invent one).
 */
export function campLandmark(now: MasteryBandId | null, lastShown: MasteryBandId | null): CampLandmark | null {
  if (now === null) return null;
  const windows = LANDMARK_WINDOWS[now];
  const movedUp = lastShown !== null && bandRank(now) > bandRank(lastShown);
  return { windows, movedUp, windowsBefore: lastShown !== null ? LANDMARK_WINDOWS[lastShown] : windows };
}

/** One true line for camp when no window moved: what was practised, and what grows the lighthouse. */
export function calmLandmarkLine(topicName: string, answered: number): string {
  const name = topicName || 'this topic';
  const did = answered === 1 ? 'You practised 1 question' : `You practised ${answered} questions`;
  return `${did} today. The lighthouse grows as ${name} gets stronger.`;
}
