'use client';

import IconButton from '@/components/ui/IconButton';
import PlaceScene from '@/components/places/PlaceScene';
import { placeVars } from '@/components/places/palette';
import { topicFamily } from '@/data/topicColors';
import { PRACTICE_LEVELS, levelForPractice, levelIsEmpty } from '@/lib/practice/level';
import { pathLabel } from '@/lib/adventure/path';
import { trailSummary } from '@/lib/adventure/trail';
import type { SessionTopSlotProps } from '@/components/practice/dressSlots';
import QuestTrail from './QuestTrail';
import { SparkMark } from './QuestArt';
import s from './adventure.module.css';

// The top of an Adventure quest (design/adventure/mockups/practice.html): back, where
// the child is, the XP satchel and voice; under it the topic's place with the trail of
// stones across the water (one per question, the real results so far); then the level
// control in story words with the plain term ("Steady path · Medium") and Ask Sparky.
//
// Same props as the Notebook top bar (SessionTopSlotProps). The trail is a picture
// (aria-hidden); the sentence under it says the same for a screen reader. The topic
// ladder and the review count still show, as text, when the session has them.

export default function QuestTop({ bar, xp, voice, quest }: SessionTopSlotProps) {
  const family = topicFamily(bar.topic);
  const summary = trailSummary({
    results: quest.results,
    index: quest.index,
    total: quest.total,
    settled: quest.settled,
    reviewing: quest.reviewing,
    review: quest.review,
  });
  const showStrip = quest.onLadder || quest.reviewing;

  return (
    <header className="grid gap-2 mb-4 tab:gap-3 tab:mb-5" data-quest-top="">
      {/* Row 1: back, the screen's heading, the satchel and voice. */}
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3">
        <IconButton label={bar.backLabel ?? 'Back to practice'} icon="back" onClick={bar.onBack} />
        <div className="min-w-0">
          <div className="min-w-0 flex items-center gap-2">
            <h1 className="min-w-0 font-display text-title text-ink leading-tight truncate" title={bar.title}>{bar.title}</h1>
            {bar.levelName && !bar.onPickLevel ? (
              <span
                className="flex-shrink-0 rounded-full border-2 border-line-strong bg-soft px-2 text-caption font-extrabold text-ink whitespace-nowrap"
                data-testid="practice-level"
              >
                {pathLabel(bar.level ?? null)}
              </span>
            ) : null}
          </div>
          {bar.chapterName ? (
            <p className="text-caption font-bold text-ink-muted truncate" title={bar.chapterName} data-testid="practice-chapter">
              {bar.chapterName}
            </p>
          ) : bar.subtitle ? (
            <p className="hidden tab:block text-caption font-bold text-ink-muted truncate">{bar.subtitle}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {/* The satchel: XP the server has credited in this session (sparks fly into it). */}
          <span
            key={xp}
            data-quest-xp=""
            className={`inline-flex items-center gap-1.5 min-h-[48px] px-2.5 tab:px-3 rounded-full border-outline border-sparky-edge bg-star-soft text-label font-extrabold text-star-ink whitespace-nowrap ${xp > 0 ? s.bump : ''}`}
          >
            <SparkMark size={22} />
            {xp} XP
          </span>
          {voice}
        </div>
      </div>

      {/* Row 2: the place and the trail. A picture: the sentence below says the same. */}
      <div
        className="relative overflow-hidden rounded-card border-outline border-line-strong h-[104px] tab:h-[132px] lap:h-[148px] bg-[color:var(--p-sky)]"
        style={placeVars(family)}
        aria-hidden="true"
      >
        <PlaceScene topic={bar.topic} variant="band" align="end" className="absolute inset-0 w-full h-full" />
        <div className="absolute inset-x-3 top-[18%] bottom-[6%] tab:inset-x-6">
          <QuestTrail quest={quest} />
        </div>
      </div>
      <p className="sr-only" data-quest-summary="">{summary}</p>

      {/* Row 3: the ladder or review count (when there is one), the path, Ask Sparky.
          On a phone the strip takes the whole row and the path wraps under it: beside the
          story-word select there is no room for the step name ("Warm-up · 0 of 2"). */}
      <div className="min-w-0 flex items-center gap-3 flex-wrap">
        {showStrip ? (
          <div className="min-w-0 w-full tab:w-auto tab:flex-1" data-quest-strip="">{bar.progress}</div>
        ) : (
          <div className="flex-1" />
        )}
        {bar.onPickLevel ? (
          <select
            aria-label="Level"
            data-testid="practice-level-pick"
            value={bar.level ?? 'mixed'}
            onChange={(e) => bar.onPickLevel?.(levelForPractice(e.target.value))}
            className="flex-shrink-0 min-h-[48px] max-w-full rounded-full border-outline border-line-strong bg-card pl-3 pr-2 text-label font-extrabold text-ink"
          >
            <option value="mixed">{pathLabel(null)}</option>
            {PRACTICE_LEVELS.map((l) => {
              // As in Notebook: a level with no question here stays in the list, disabled, with a kind word.
              const empty = levelIsEmpty(bar.levelCounts, l) && l !== bar.level;
              return (
                <option key={l} value={l} disabled={empty}>
                  {empty ? `${pathLabel(l)} (none yet)` : pathLabel(l)}
                </option>
              );
            })}
          </select>
        ) : null}
        {/* Ask Sparky sits in the answer bar on a phone; here from `tab`. */}
        {bar.help ? <span className="hidden tab:inline-flex">{bar.help}</span> : null}
      </div>
    </header>
  );
}
