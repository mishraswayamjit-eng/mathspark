// One place for how "how well do I know this" is shown: the band, its words and
// its colours. Screens must not pick their own thresholds or hex values.
//
// The words are for a child: nothing here says a topic is bad, only where it is.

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
 * The band for a percentage (0 to 100). `attempted` false means the child has
 * not tried the topic, which is different from trying it and scoring low.
 */
export function masteryBand(pct: number, attempted: boolean = true): MasteryBand {
  if (!attempted || !Number.isFinite(pct)) return BANDS.not_started;
  if (pct >= 90) return BANDS.mastered;
  if (pct >= 75) return BANDS.strong;
  if (pct >= 50) return BANDS.getting_there;
  return BANDS.keep_practising;
}

/** All bands, lowest first, for a legend. */
export const MASTERY_BANDS: MasteryBand[] = [
  BANDS.not_started, BANDS.keep_practising, BANDS.getting_there, BANDS.strong, BANDS.mastered,
];
