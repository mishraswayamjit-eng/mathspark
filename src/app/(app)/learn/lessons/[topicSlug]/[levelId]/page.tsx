'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Sparky from '@/components/Sparky';
import LessonViewer from '@/components/lesson/LessonViewer';
import LessonQuiz from '@/components/lesson/LessonQuiz';
import LessonComplete from '@/components/lesson/LessonComplete';
import type { LessonLevel } from '@/types/lesson';
import { logError } from '@/lib/logger';
import { logContentView } from '@/lib/contentView';
import LessonLevelSkeleton from './LessonLevelSkeleton';

type Phase = 'lessons' | 'quiz' | 'complete';

interface XPBreakdown {
  total: number;
  base: number;
  scoreBonus: number;
  firstTimeBonus: number;
  perfectBonus: number;
}

export default function LessonSessionPage({
  params,
}: {
  params: { topicSlug: string; levelId: string };
}) {
  const router = useRouter();
  const { topicSlug, levelId: levelIdStr } = params;
  const levelId = parseInt(levelIdStr, 10);

  const [level, setLevel] = useState<LessonLevel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [phase, setPhase] = useState<Phase>('lessons');
  const [quizScore, setQuizScore] = useState(0);
  const [quizTotal, setQuizTotal] = useState(0);
  const [xp, setXP] = useState<XPBreakdown | null>(null);
  const [isFirstTime, setIsFirstTime] = useState(true);
  const [accentColor, setAccentColor] = useState('#4f46e5');
  const startTimeRef = useRef(Date.now());

  useEffect(() => {
    fetch(`/api/lessons/${topicSlug}`)
      .then((r) => {
        if (!r.ok) throw new Error('Not found');
        return r.json();
      })
      .then((data) => {
        const lvl = data.levels?.find((l: LessonLevel) => l.id === levelId);
        if (!lvl) throw new Error('Level not found');
        // The lesson viewer and the quiz both open on their first item: a level
        // missing either would crash the page, so it is shown as not found instead.
        if (!Array.isArray(lvl.lessons) || lvl.lessons.length === 0 || !Array.isArray(lvl.quiz) || lvl.quiz.length === 0) {
          throw new Error('Level has no lessons or quiz');
        }
        setLevel(lvl);
        setAccentColor(lvl.color || data.color || '#4f46e5');
      })
      .catch((err) => { logError('[lessons/level] fetch level data', err); setError(true); })
      .finally(() => setLoading(false));
  }, [topicSlug, levelId]);

  const handleLessonsDone = useCallback(() => {
    setPhase('quiz');
  }, []);

  const handleQuizComplete = useCallback(
    (score: number, total: number) => {
      setQuizScore(score);
      setQuizTotal(total);
      setPhase('complete');
      logContentView('lesson', topicSlug, true);

      const pct = Math.round((score / total) * 100);
      const durationSec = Math.round((Date.now() - startTimeRef.current) / 1000);

      // POST progress
      fetch('/api/lessons/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicSlug,
          levelId,
          quizScore: pct,
          durationSec,
        }),
      })
        .then((r) => {
          if (!r.ok) return null;
          return r.json();
        })
        .then((data) => {
          if (data?.xp) {
            setXP(data.xp);
            setIsFirstTime(data.xp.firstTimeBonus > 0);
          }
        })
        .catch((err) => {
          logError('[lessons] save lesson progress', err);
        });
    },
    [topicSlug, levelId],
  );

  const handleBackToLevels = useCallback(() => {
    router.push(`/learn/lessons/${topicSlug}`);
  }, [router, topicSlug]);

  const handleReview = useCallback(() => {
    setPhase('lessons');
    startTimeRef.current = Date.now();
  }, []);

  // There is no page-wide Space shortcut here: it used to press whichever
  // button came first on the page, which was not always "Continue". The lesson
  // buttons are ordinary buttons, so Tab then Space or Enter still works.

  if (loading) {
    return <LessonLevelSkeleton />;
  }

  if (error || !level) {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center gap-4 pb-24">
        <Sparky mood="thinking" size={64} />
        <p className="text-sm font-bold text-ink-muted">Level not found</p>
        <button
          onClick={() => router.push('/learn/lessons')}
          className="bg-action hover:bg-action-dark text-white font-extrabold px-6 py-2.5 rounded-control border-2 border-ink shadow-hard-sm text-sm active:scale-95 transition-transform"
        >
          Back to Lessons
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper pb-24">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-ink px-4 py-4 flex items-center gap-3">
        <Link
          href={`/learn/lessons/${topicSlug}`}
          className="text-white/70 hover:text-white text-lg font-bold min-h-[48px] min-w-[48px] flex items-center justify-center"
          aria-label="Back"
        >
          &larr;
        </Link>
        <span className="text-lg" aria-hidden="true">{level.emoji}</span>
        <h1 className="text-white text-title truncate">{level.label}</h1>
        {phase !== 'complete' && (
          <span className="ml-auto text-sm font-bold text-white/70 capitalize">
            {phase === 'lessons' ? 'Learning' : 'Quiz'}
          </span>
        )}
      </div>

      <div className="max-w-lg mx-auto px-4 pt-5">
        {phase === 'lessons' && (
          <LessonViewer
            lessons={level.lessons}
            accentColor={accentColor}
            onDone={handleLessonsDone}
            topicSlug={topicSlug}
            levelId={levelId}
          />
        )}

        {phase === 'quiz' && (
          <LessonQuiz
            questions={level.quiz}
            accentColor={accentColor}
            onComplete={handleQuizComplete}
          />
        )}

        {phase === 'complete' && (
          <LessonComplete
            score={quizScore}
            total={quizTotal}
            xp={xp}
            isFirstTime={isFirstTime}
            accentColor={accentColor}
            onBackToLevels={handleBackToLevels}
            onReview={handleReview}
          />
        )}
      </div>
    </div>
  );
}
