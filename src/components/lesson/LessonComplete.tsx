'use client';

import React, { useState, useEffect, useRef } from 'react';
import Sparky from '@/components/Sparky';
import Confetti from '@/components/Confetti';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Stamp from '@/components/ui/Stamp';

interface XPBreakdown {
  total: number;
  base: number;
  scoreBonus: number;
  firstTimeBonus: number;
  perfectBonus: number;
}

interface LessonCompleteProps {
  score: number;
  total: number;
  xp: XPBreakdown | null;
  isFirstTime: boolean;
  onBackToLevels: () => void;
  onReview: () => void;
}

export default function LessonComplete({
  score,
  total,
  xp,
  isFirstTime,
  onBackToLevels,
  onReview,
}: LessonCompleteProps) {
  const pct = Math.round((score / total) * 100);
  const passed = pct >= 75;
  const isPerfect = pct === 100;
  const [showConfetti, setShowConfetti] = useState(passed && (isFirstTime || isPerfect));
  const [animatedPct, setAnimatedPct] = useState(0);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  // Animate percentage bar
  useEffect(() => {
    timerRef.current = setTimeout(() => setAnimatedPct(pct), 200);
    return () => clearTimeout(timerRef.current);
  }, [pct]);

  // The end of a level: one pop card, centred. Phone: everything in one column.
  // From `tab`: the result on the left, the XP and what to do next on the right.
  return (
    <div className="animate-fade-in py-2 tab:py-4">
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

      <Card pop tape pad="lg" className="mx-auto max-w-[860px] tab:px-10 tab:py-9">
        <div className="grid grid-cols-1 gap-6 tab:grid-cols-2 tab:gap-10 tab:items-center">
          <div className="flex flex-col items-center gap-4 text-center">
            {/* Sparky */}
            <div className="motion-safe:animate-sparky-bounce">
              <Sparky mood={passed ? 'celebrating' : 'encouraging'} size={112} />
            </div>

            {/* Message */}
            <div>
              <h2 className="font-display text-heading tab:text-display text-ink mb-1">
                {isPerfect ? 'Perfect score!' : passed ? 'Great job!' : 'Keep practising!'}
              </h2>
              <p className="text-body text-ink-muted">
                {passed
                  ? 'You can move on to the next level!'
                  : 'Review the lessons and try again.'}
              </p>
            </div>

            {passed ? <Stamp tone="success" icon="check">Level passed</Stamp> : null}
          </div>

          <div className="space-y-5">
            {/* Score display */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-label text-ink-muted">Score</span>
                <span className="text-body font-extrabold text-ink">
                  {score}/{total} ({pct}%)
                </span>
              </div>
              <div className="w-full h-4 ui-meter">
                <div
                  className={`h-full rounded-full transition-[width] duration-1000 ease-out ${passed ? 'bg-success' : 'bg-action'}`}
                  style={{ width: `${animatedPct}%` }}
                />
              </div>
              {pct < 75 && (
                <p className="text-caption text-ink-muted mt-1.5 text-center">
                  75% needed to pass
                </p>
              )}
            </div>

            {/* XP breakdown */}
            {xp && xp.total > 0 && (
              <Card accent="star">
                <p className="flex items-center justify-center gap-1.5 text-body font-extrabold text-ink mb-2 text-center">
                  <Icon name="star" tone="star" size={24} />+{xp.total} XP earned!
                </p>
                <div className="space-y-1">
                  {xp.base > 0 && (
                    <div className="flex justify-between text-label text-ink-muted">
                      <span>Completion</span>
                      <span className="font-extrabold text-ink">+{xp.base}</span>
                    </div>
                  )}
                  {xp.scoreBonus > 0 && (
                    <div className="flex justify-between text-label text-ink-muted">
                      <span>Score bonus</span>
                      <span className="font-extrabold text-ink">+{xp.scoreBonus}</span>
                    </div>
                  )}
                  {xp.firstTimeBonus > 0 && (
                    <div className="flex justify-between text-label text-ink-muted">
                      <span>First time!</span>
                      <span className="font-extrabold text-ink">+{xp.firstTimeBonus}</span>
                    </div>
                  )}
                  {xp.perfectBonus > 0 && (
                    <div className="flex justify-between text-label text-ink-muted">
                      <span>Perfect score!</span>
                      <span className="font-extrabold text-ink">+{xp.perfectBonus}</span>
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* Action buttons */}
            <div className="flex flex-col gap-3 min-[400px]:flex-row tab:flex-col lap:flex-row">
              <Button variant="secondary" onClick={onReview} icon="replay" className="flex-1">
                Review lessons
              </Button>
              <Button onClick={onBackToLevels} className="flex-1">
                Back to levels
              </Button>
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
