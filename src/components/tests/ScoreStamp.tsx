import type { ReactNode } from 'react';
import Stamp, { type StampTone } from '@/components/ui/Stamp';
import type { MasteryBandId } from '@/lib/masteryBand';

// A score as a rubber stamp in the notebook (test results, test history, skill
// drill results). Its colour comes from the mastery band the score is in
// (masteryBand() picks the band; this file never picks thresholds). The lowest
// bands stamp in plain ink: a low score is never shown in the "not quite" red.
//
//   <ScoreStamp band={masteryBand(pct).id} label="7 out of 10">7/10</ScoreStamp>
//   <ScoreStamp band="strong" size="sm">80%</ScoreStamp>

const BAND_TONE: Record<MasteryBandId, StampTone> = {
  mastered: 'success',
  strong: 'strong',
  getting_there: 'star',
  keep_practising: 'ink',
  not_started: 'ink',
};

const SIZE_CLS = {
  lg: 'font-display text-display px-5 pt-2.5 pb-2 border-[3px] tracking-normal',
  sm: 'font-display text-title px-2.5 pt-1.5 pb-1 tracking-normal',
} as const;

export interface ScoreStampProps {
  children: ReactNode;
  band: MasteryBandId;
  size?: keyof typeof SIZE_CLS;
  /** Spoken name ("7 out of 10"). When given, screen readers hear it instead of the stamped text. */
  label?: string;
}

export default function ScoreStamp({ children, band, size = 'lg', label }: ScoreStampProps) {
  const stamp = (
    <Stamp tone={BAND_TONE[band]} className={`${SIZE_CLS[size]} tabular-nums whitespace-nowrap`}>
      {children}
    </Stamp>
  );
  if (!label) return stamp;
  return (
    <span role="img" aria-label={label} className="inline-flex">
      <span aria-hidden="true" className="inline-flex">{stamp}</span>
    </span>
  );
}
