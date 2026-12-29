'use client';

import { useEffect, useRef, useState } from 'react';
import Confetti from '@/components/Confetti';
import Sparky from '@/components/Sparky';
import Icon, { type IconName } from '@/components/ui/Icon';
import type { StreakMilestone as StreakMilestoneType } from '@/lib/flashcardXP';

/** A drawn picture for each streak milestone (the data keeps its own emoji). */
function milestoneIcon(days: number): IconName {
  if (days >= 30) return 'league';
  if (days >= 21) return 'trophy';
  if (days >= 14) return 'badge';
  if (days >= 7) return 'star';
  return 'streak';
}

// ── Streak Milestone Celebration ─────────────────────────────────────────────
// Full-screen overlay when a student hits a streak milestone (3/7/14/21/30 days).
// Auto-dismisses after 5s or on tap.

interface StreakMilestoneCelebrationProps {
  milestone: StreakMilestoneType;
  streak: number;
  onDismiss: () => void;
}

export function StreakMilestoneCelebration({
  milestone,
  streak,
  onDismiss,
}: StreakMilestoneCelebrationProps) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  // Auto-dismiss after 5s
  useEffect(() => {
    const t = setTimeout(() => onDismissRef.current(), 5000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="fixed inset-0 left-[var(--shell-left,0px)] z-[70] bg-paper flex flex-col items-center justify-center px-6 text-center animate-fade-in"
      onClick={onDismiss}
      role="status"
    >
      <Confetti />

      <div className="flex items-end gap-4">
        <div className="animate-sparky-dance">
          <Sparky mood="cheering" size={96} />
        </div>
        {/* Milestone badge */}
        <span className="mb-2 w-[72px] h-[72px] rounded-[30%] bg-hint border-2 border-ink shadow-hard grid place-items-center animate-pop-in" aria-hidden="true">
          <Icon name={milestoneIcon(milestone.days)} size={44} tone="sparky" />
        </span>
      </div>

      <h1 className="font-display text-display text-ink mt-5 mb-1 animate-pop-in">
        {milestone.title}
      </h1>

      <p className="text-body font-bold text-ink-muted mb-4 max-w-[32ch]">
        {milestone.description}
      </p>

      {/* Streak count */}
      <div className="flex items-center gap-2 bg-card border-2 border-ink rounded-full px-4 py-2 mb-3 shadow-hard-xs">
        <Icon name="streak" size={24} tone="star" />
        <span className="font-display text-title text-ink tabular-nums">{streak}</span>
        <span className="text-label font-bold text-ink">day streak</span>
      </div>

      {/* XP bonus */}
      {milestone.xpBonus > 0 && (
        <div className="animate-xp-float">
          <span className="text-label font-extrabold text-ink bg-star border-2 border-ink rounded-full px-3 py-1">
            +{milestone.xpBonus} XP Bonus!
          </span>
        </div>
      )}

      <p className="text-label font-bold text-ink-muted mt-6">Tap anywhere to continue</p>
    </div>
  );
}

// ── XP Popup (inline, small) ─────────────────────────────────────────────────
// Shows "+N XP" floating from where it's placed.

interface XPPopupProps {
  xp: number;
  triggerKey: number; // change this to re-trigger animation
}

export function XPPopup({ xp, triggerKey }: XPPopupProps) {
  if (xp <= 0) return null;

  return (
    <span
      key={triggerKey}
      aria-hidden="true"
      className="absolute -top-6 left-1/2 -translate-x-1/2 text-caption font-extrabold text-ink bg-star border-2 border-ink rounded-full px-1.5 animate-xp-float whitespace-nowrap pointer-events-none"
    >
      +{xp} XP
    </span>
  );
}

// ── Streak Progress Bar (for deck page) ──────────────────────────────────────
// Shows progress toward next milestone.

interface StreakProgressProps {
  streak: number;
  nextMilestone: StreakMilestoneType | null;
  progress: number; // 0-1
}

export function StreakProgress({ streak, nextMilestone, progress }: StreakProgressProps) {
  if (streak === 0) return null;

  return (
    <div className="flex items-center gap-3 bg-card border-2 border-line rounded-card px-4 py-3">
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <Icon name="streak" size={24} tone="star" />
        <span className="font-display text-title text-ink tabular-nums">{streak}</span>
      </div>

      {nextMilestone ? (
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-label font-bold text-ink-muted truncate">
              Next: {nextMilestone.title.replace('!', '')}
            </span>
            <span className="text-caption font-bold text-ink-muted tabular-nums">
              {streak}/{nextMilestone.days}
            </span>
          </div>
          <div className="ui-meter h-2.5">
            <div
              className="h-full bg-star rounded-full transition-[width] duration-500"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
        </div>
      ) : (
        <span className="text-label font-bold text-ink inline-flex items-center gap-1.5">
          <Icon name="trophy" size={22} tone="star" /> All milestones achieved!
        </span>
      )}
    </div>
  );
}
