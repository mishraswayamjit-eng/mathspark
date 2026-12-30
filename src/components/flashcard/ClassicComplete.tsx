'use client';

import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import WhatsNextSheet from '@/components/WhatsNextSheet';
import type { WhatsNextSuggestion } from '@/lib/whatsNext';
import { SessionEnd, StatTile, LevelledUpList, XpCapLine, type BoxTransition } from './GameParts';
import { dailyXpCapLine } from '@/lib/xpCapNote';

// The end of a classic flip session (/flashcards/session, mode=classic).
// Layout only: the numbers and the two handlers come from the session.

export default function ClassicComplete({
  cardsReviewed,
  cardsCorrect,
  duration,
  transitions,
  sessionXP,
  onDone,
  onRestart,
  suggestions,
}: {
  cardsReviewed: number;
  cardsCorrect: number;
  duration: number;
  transitions: BoxTransition[];
  sessionXP: { total: number; base: number; streakMultiplier: number; streakBonus: number; milestoneBonus: number; capped?: boolean } | null;
  onDone: () => void;
  onRestart: () => void;
  suggestions?: WhatsNextSuggestion[];
}) {
  const pct = cardsReviewed > 0 ? Math.round((cardsCorrect / cardsReviewed) * 100) : 0;
  const mins = Math.floor(duration / 60);
  const secs = duration % 60;

  const promoted = transitions.filter((t) => t.leveledUp);
  const mastered = transitions.filter((t) => t.reachedMastery);
  const reset = transitions.filter((t) => t.newBox < t.oldBox && t.oldBox > 0);
  const hasMilestone = mastered.length > 0;

  return (
    <SessionEnd
      mood={pct >= 70 ? 'cheering' : pct >= 40 ? 'hello' : 'kind'}
      dance={hasMilestone}
      confetti={hasMilestone}
      title={
        hasMilestone
          ? 'Cards Mastered!'
          : pct >= 80
          ? 'Amazing Review!'
          : pct >= 50
          ? 'Great Practice!'
          : 'Keep Going!'
      }
      line={
        hasMilestone
          ? `${mastered.length} card${mastered.length > 1 ? 's' : ''} reached Master level!`
          : pct >= 80
          ? "You're really mastering these concepts!"
          : pct >= 50
          ? 'Nice progress — keep reviewing!'
          : "Practice makes perfect — you'll get there!"
      }
      big={
        sessionXP && sessionXP.total > 0 ? (
          <div className="w-full bg-hint border-2 border-line-strong rounded-card px-4 py-3 text-center shadow-hard-xs animate-pop-in">
            <p className="font-display text-display text-ink tabular-nums inline-flex items-center gap-2">
              <Icon name="star" size={30} tone="sparky" />+{sessionXP.total} XP
            </p>
            <div className="flex items-center justify-center gap-3 mt-1 flex-wrap text-label font-bold text-hint-ink">
              <span>Base: {sessionXP.base}</span>
              {sessionXP.streakBonus > 0 && (
                <span>Streak {sessionXP.streakMultiplier}x: +{sessionXP.streakBonus}</span>
              )}
              {sessionXP.milestoneBonus > 0 && <span>Milestone: +{sessionXP.milestoneBonus}</span>}
            </div>
            {sessionXP.capped ? (
              <p className="mt-2 text-label font-bold text-hint-ink">{dailyXpCapLine(true, sessionXP.total)}</p>
            ) : null}
          </div>
        ) : sessionXP && sessionXP.capped ? (
          <XpCapLine line={dailyXpCapLine(true, 0)} />
        ) : null
      }
      stats={
        <div className="grid grid-cols-3 gap-2.5">
          <StatTile icon="cards" value={cardsReviewed} label="Cards" />
          <StatTile icon="check" value={`${pct}%`} label="Got It" tone="text-success" />
          <StatTile icon="clock" value={mins > 0 ? `${mins}m` : `${secs}s`} label="Time" />
        </div>
      }
      details={
        promoted.length > 0 || reset.length > 0 ? (
          <div className="grid gap-3">
            <LevelledUpList
              promoted={promoted}
              limit={5}
              heading={`${promoted.length} card${promoted.length > 1 ? 's' : ''} levelled up`}
            />
            {reset.length > 0 && (
              <div className="bg-hint border-2 border-dashed border-hint-ink rounded-tile px-3.5 py-3">
                <p className="text-label font-extrabold text-hint-ink mb-1 flex items-center gap-2">
                  <Icon name="replay" size={22} tone="none" />
                  {reset.length} card{reset.length > 1 ? 's' : ''} need more practice
                </p>
                <p className="text-label text-hint-ink">These reset to Rookie — you&apos;ll see them again soon!</p>
              </div>
            )}
          </div>
        ) : null
      }
      actions={
        <>
          <Button full icon="replay" onClick={onRestart}>Review Again</Button>
          {suggestions && suggestions.length > 0 ? (
            <WhatsNextSheet suggestions={suggestions} />
          ) : (
            <Button full variant="secondary" onClick={onDone}>Done</Button>
          )}
        </>
      }
    />
  );
}
