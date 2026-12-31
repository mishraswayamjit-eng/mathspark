import { masteryBand, MASTERY_BANDS, type MasteryBandId } from '@/lib/masteryBand';
import { topicFamily, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';

// How well a child knows a topic, as five pencil-shaded dots plus the word
// (home.html topic cards). In Adventure the dots are solid pebbles in the family
// colour with a darker bottom edge (the `.dots` look variables). The band, and so the word, always comes from
// masteryBand() (src/lib/masteryBand.ts): screens never pick thresholds.
// Inside a topic, the dots and the word are in the family colour (deep for the
// word); without one they are ink in Notebook and indigo in Adventure (--dots-on).
//
//   <MasteryDots pct={62} topic="gr5_equations" />          ●●●○○ Getting there
//   <MasteryDots pct={0} attempted={false} />                ○○○○○ Not started
//   <MasteryDots band="mastered" family="shape" label={false} />
//
// Screen readers hear the word (or, with `label={false}`, "<word>: n of 5").

/** Dots shaded per band, as in the mock-up: 0, 2, 3, 4, 5. */
export const MASTERY_DOTS: Readonly<Record<MasteryBandId, number>> = {
  not_started: 0,
  keep_practising: 2,
  getting_there: 3,
  strong: 4,
  mastered: 5,
};

export const DOT_COUNT = 5;

export interface MasteryDotsProps {
  /** 0 to 100. Ignored when `band` is given. */
  pct?: number;
  /**
   * How many answers `pct` comes from (0: not tried yet). Pass the count for a topic,
   * so it is never "Mastered" from a handful of answers (see masteryBand). A boolean
   * still works where the count is not known.
   */
  attempted?: boolean | number;
  /** A band already worked out with masteryBand(). */
  band?: MasteryBandId;
  /** Topic id or family, for the colour. */
  topic?: string;
  family?: TopicFamily;
  /** Show the word after the dots. Default true. */
  label?: boolean;
  className?: string;
}

export default function MasteryDots({
  pct = 0,
  attempted = true,
  band,
  topic,
  family,
  label = true,
  className = '',
}: MasteryDotsProps) {
  const b = band ? MASTERY_BANDS.find((x) => x.id === band) ?? masteryBand(pct, attempted) : masteryBand(pct, attempted);
  const on = MASTERY_DOTS[b.id];
  const fam: TopicFamily | null = family ?? (topic !== undefined ? topicFamily(topic) : null);
  const fc = fam ? topicFamilyClasses(fam) : null;
  const dots = Array.from({ length: DOT_COUNT }, (_, i) => i < on);

  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 ${fc ? fc.scope : ''} ${className}`}>
      <span
        className="dots"
        {...(label ? { 'aria-hidden': true as const } : { role: 'img' as const, 'aria-label': `${b.label}: ${on} of ${DOT_COUNT}` })}
      >
        {dots.map((lit, i) => (
          <i key={i} className={lit ? 'on' : undefined} />
        ))}
      </span>
      {label ? (
        <span className={`text-label font-extrabold ${fc ? fc.textDeep : 'text-[color:var(--dots-on-deep)]'}`}>{b.label}</span>
      ) : null}
    </span>
  );
}
