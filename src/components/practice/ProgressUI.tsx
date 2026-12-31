'use client';

import React from 'react';
import Icon from '@/components/ui/Icon';
import type { QuestionResult } from './constants';

export const LessonJourney = React.memo(function LessonJourney({
  total,
  currentIdx,
  results,
}: {
  total: number;
  currentIdx: number;
  results: QuestionResult[];
}) {
  return (
    <div className="flex items-center px-4 py-3 gap-0">
      {Array.from({ length: total }, (_, i) => {
        const result    = results[i];
        const isDone    = result !== undefined;
        const isCurrent = i === currentIdx;
        const isCorrect = result?.wasCorrect;

        const circleCls = isDone
          ? isCorrect
            ? 'bg-success-soft border-success text-success'
            : 'bg-retry-soft border-retry text-retry'
          : isCurrent
          ? 'bg-card border-line-strong text-ink shadow-hard-xs'
          : 'bg-card border-line text-ink-muted';

        const lineCls = i < currentIdx || isDone ? 'bg-action' : 'bg-line';

        return (
          <div key={i} className="flex items-center flex-1 min-w-0">
            {i > 0 && (
              <div className={`h-1 flex-1 rounded-full transition-colors duration-500 ${lineCls}`} />
            )}
            <div
              className={`w-7 h-7 rounded-[9px] border-2 flex items-center justify-center text-caption font-extrabold flex-shrink-0 transition-colors duration-300 ${circleCls}`}
            >
              {isDone ? (isCorrect ? '✓' : '✗') : i + 1}
            </div>
          </div>
        );
      })}
    </div>
  );
});

/**
 * The session's progress (practice.html "track"): one segment per question.
 * Questions already answered are inked in indigo, the one on screen is a taller
 * highlighter (Adventure: gold) segment, the rest are blank. Done is never coloured right or
 * wrong here: the track only says how far through the lesson the child is.
 */
export const LessonProgressBar = React.memo(function LessonProgressBar({
  total,
  currentIdx,
  results,
  compact,
}: {
  total: number;
  currentIdx: number;
  results: QuestionResult[];
  /** No padding of its own, to sit inside a strip. */
  compact?: boolean;
}) {
  return (
    <div
      className={compact ? 'w-full' : 'px-4 py-3'}
      role="progressbar"
      aria-label="Session progress"
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(total, currentIdx)}
    >
      <div className="grid items-center gap-1" style={{ gridTemplateColumns: `repeat(${Math.max(1, total)}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) => {
          const done = i < currentIdx || results[i] !== undefined;
          const current = i === currentIdx && !done;
          // Notebook: outlined segments, the current one on the highlighter.
          // Adventure: plain stones with a bottom edge, the current one gold
          // (the --practice-track-* tokens).
          const cls = current
            ? 'h-[18px] border-[length:var(--practice-track-now-outline)] border-line-strong bg-hl [box-shadow:var(--practice-track-now-edge)]'
            : done
              ? 'h-3 border-2 border-[color:var(--fill-outline)] bg-action [box-shadow:var(--practice-track-done-edge)]'
              : 'h-3 border-[length:var(--practice-track-outline)] border-line bg-[color:var(--practice-track-rest)]';
          return <span key={i} aria-hidden="true" className={`block rounded-full transition-colors duration-300 ${cls}`} />;
        })}
      </div>
    </div>
  );
});

export function XpFloat({ amount }: { amount: number }) {
  return (
    <div className="fixed top-1/2 left-[calc(50%_+_var(--shell-left,0px)_/_2)] -translate-x-1/2 -translate-y-1/2 z-[70] pointer-events-none">
      <span className="animate-xp-float inline-flex items-center gap-1.5 font-display text-heading text-ink bg-star border-2 border-[color:var(--fill-outline)] shadow-hard-sm rounded-full px-4 py-1 whitespace-nowrap">
        +{amount} XP <Icon name="star" size={26} tone="none" />
      </span>
    </div>
  );
}
