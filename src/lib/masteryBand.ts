// One place for how "how well do I know this" is shown: the band, its words and
// its colours. Screens must not pick their own thresholds or hex values.
//
// The words are for a child: nothing here says a topic is bad, only where it is.

import { enoughForMastered } from './masteryRule';

export type MasteryBandId = 'not_started' | 'keep_practising' | 'getting_there' | 'strong' | 'mastered';

export interface MasteryBand {
  id: MasteryBandId;
  label: string;
  emoji: string;
  /** Tailwind classes, all from the design tokens. */
  text: string;
  bar: string;
  soft: string;
  border: string;
}

const BANDS: Record<MasteryBandId, MasteryBand> = {
  not_started: {
    id: 'not_started', label: 'Not started', emoji: '➖',
    text: 'text-ink-muted', bar: 'bg-line', soft: 'bg-card', border: 'border-line',
  },
  keep_practising: {
    id: 'keep_practising', label: 'Keep practising', emoji: '🎯',
    text: 'text-retry', bar: 'bg-retry', soft: 'bg-retry-soft', border: 'border-retry',
  },
  getting_there: {
    id: 'getting_there', label: 'Getting there', emoji: '🔄',
    text: 'text-hint-ink', bar: 'bg-star', soft: 'bg-hint', border: 'border-hint-ink',
  },
  strong: {
    id: 'strong', label: 'Strong', emoji: '💪',
    text: 'text-strong', bar: 'bg-strong', soft: 'bg-strong-soft', border: 'border-strong',
  },
  mastered: {
    id: 'mastered', label: 'Mastered', emoji: '⭐',
    text: 'text-success', bar: 'bg-success', soft: 'bg-success-soft', border: 'border-success',
  },
};

/**
 * The band for a percentage (0 to 100).
 *
 * `attempted`: how many answers the percentage comes from (0: not tried, which is
 * different from trying and scoring low). With fewer than MASTERED_MIN_TRIES
 * answers a topic is never "Mastered" (src/lib/masteryRule.ts): a score that would
 * be is shown as "Strong" instead. Every label for a topic or a group of answers
 * passes the count. `true`/`false` (count not known) is only for a whole score,
 * such as a finished test's, where no topic is being called mastered.
 */
export function masteryBand(pct: number, attempted: boolean | number = true): MasteryBand {
  const tried = typeof attempted === 'number' ? attempted > 0 : attempted;
  if (!tried || !Number.isFinite(pct)) return BANDS.not_started;
  if (pct >= 90) {
    return typeof attempted === 'number' && !enoughForMastered(attempted) ? BANDS.strong : BANDS.mastered;
  }
  if (pct >= 75) return BANDS.strong;
  if (pct >= 50) return BANDS.getting_there;
  return BANDS.keep_practising;
}

/** All bands, lowest first, for a legend. */
export const MASTERY_BANDS: MasteryBand[] = [
  BANDS.not_started, BANDS.keep_practising, BANDS.getting_there, BANDS.strong, BANDS.mastered,
];
