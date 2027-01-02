'use client';

import { stonePositions, trailPathD, trailState, type StoneState } from '@/lib/adventure/trail';
import type { QuestInfo } from '@/components/practice/dressSlots';
import { CampFlag, Pennant } from './QuestArt';
import s from './adventure.module.css';

// The trail of stepping stones across the water (design/adventure/mockups/practice.html):
// one stone per question in the session, coloured by the real results so far, camp after
// the last, and the child's pennant on the stone they are at. Decorative: aria-hidden;
// the top bar carries the same facts as text for screen readers (trailSummary).
//
// Laid out in percentages of its box, so it fits any width; the pennant moves with a
// transform on a box the trail's own size (a translate in % of itself = % of the trail),
// and hops once per stone. Under reduced motion it simply stands on its stone.

const STONE_STYLE: Record<StoneState, { background: string; borderColor: string }> = {
  gold: { background: 'var(--color-sparky)', borderColor: 'var(--color-sparky-gold-edge)' },
  learned: { background: 'var(--color-strong)', borderColor: 'color-mix(in srgb, var(--color-strong) 62%, var(--color-ink))' },
  here: { background: 'var(--color-card)', borderColor: 'var(--color-ink)' },
  ahead: { background: 'var(--color-card)', borderColor: 'var(--color-line-strong)' },
};

export default function QuestTrail({ quest }: { quest: QuestInfo }) {
  const trail = trailState({
    results: quest.results,
    index: quest.index,
    total: quest.total,
    settled: quest.settled,
    reviewing: quest.reviewing,
  });
  const points = stonePositions(trail.stones.length + 1);
  const camp = points[points.length - 1];
  const at = points[Math.min(trail.pennant, points.length - 1)];

  return (
    <div className="absolute inset-0" aria-hidden="true" data-quest-trail="">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
        <path
          d={trailPathD(points)}
          fill="none"
          vectorEffect="non-scaling-stroke"
          style={{ stroke: 'var(--color-card)', strokeWidth: 3.2, strokeDasharray: '1 9', strokeLinecap: 'round', opacity: 0.95 }}
        />
      </svg>
      {trail.stones.map((state, i) => {
        const p = points[i];
        const here = state === 'here';
        const challenge = here && quest.challenge;
        return (
          <span
            key={i}
            data-stone={state}
            className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-2 border-b-[5px] ${
              here ? 'w-[34px] h-[22px] tab:w-[40px] tab:h-[26px]' : 'w-[26px] h-[17px] tab:w-[32px] tab:h-[21px]'
            }`}
            style={{ left: `${p.x}%`, top: `${p.y}%`, ...STONE_STYLE[state] }}
          >
            {challenge ? (
              <span className="absolute left-1/2 -top-3 -translate-x-1/2 block w-3 h-3 rotate-45 rounded-[3px] bg-sparky border-2 border-[color:var(--color-star-ink)]" />
            ) : null}
          </span>
        );
      })}
      <span className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${camp.x}%`, top: `${camp.y}%` }}>
        <CampFlag size={30} />
      </span>
      {/* The pennant: the track is the trail's size, so translate(x%, y%) puts its corner on the stone. */}
      <span className={s.pennantTrack} style={{ transform: `translate(${at.x}%, ${at.y}%)` }}>
        <span key={trail.pennant} className={`absolute left-0 top-0 -ml-[6px] -mt-[40px] ${s.hop}`}>
          <Pennant initial={quest.childInitial} size={44} />
        </span>
      </span>
    </div>
  );
}
