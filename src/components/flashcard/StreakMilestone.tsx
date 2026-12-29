'use client';

import { useEffect, useRef, useState } from 'react';
import Confetti from '@/components/Confetti';
import Sparky from '@/components/Sparky';
import type { StreakMilestone as StreakMilestoneType } from '@/lib/flashcardXP';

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
      className="fixed inset-0 z-[70] bg-paper flex flex-col items-center justify-center px-6 animate-fade-in"
      onClick={onDismiss}
    >
      <Confetti />

      <div className="animate-sparky-dance">
        <Sparky mood="celebrating" size={90} />
      </div>

      {/* Milestone badge */}
      <div className="mt-4 mb-2 animate-pop-in">
        <span className="text-6xl" aria-hidden="true">{milestone.emoji}</span>
      </div>

      <h1 className="text-display text-ink mb-1 animate-pop-in">
        {milestone.title}
      </h1>

      <p className="text-label text-ink-muted mb-4 text-center max-w-xs">
        {milestone.description}
      </p>

      {/* Streak count */}
      <div className="flex items-center gap-2 bg-star border-2 border-ink rounded-full px-4 py-2 mb-3">
        <span className="text-title" aria-hidden="true">🔥</span>
        <span className="font-display text-title text-ink tabular-nums">{streak}</span>
        <span className="text-caption text-ink">day streak</span>
      </div>

      {/* XP bonus */}
      {milestone.xpBonus > 0 && (
        <div className="animate-xp-float">
          <span className="text-label font-extrabold text-ink bg-star border-2 border-ink rounded-full px-3 py-1">
            +{milestone.xpBonus} XP Bonus!
          </span>
        </div>
      )}

      <p className="text-caption text-ink-muted mt-6">Tap anywhere to continue</p>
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
      className="absolute -top-6 left-1/2 -translate-x-1/2 text-caption font-extrabold text-star animate-xp-float whitespace-nowrap pointer-events-none"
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
    <div className="flex items-center gap-3 bg-card border-2 border-line rounded-control px-3 py-2">
      <div className="flex items-center gap-1.5 flex-shrink-0">
        <span className="text-label" aria-hidden="true">🔥</span>
        <span className="text-label font-extrabold text-ink tabular-nums">{streak}</span>
      </div>

      {nextMilestone ? (
        <div className="flex-1">
          <div className="flex items-center justify-between mb-0.5">
            <span className="text-caption text-ink-muted">
              Next: {nextMilestone.emoji} {nextMilestone.title.replace('!', '')}
            </span>
            <span className="text-caption text-ink-muted tabular-nums">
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
        <span className="text-caption text-ink">
          👑 All milestones achieved!
        </span>
      )}
    </div>
  );
}
