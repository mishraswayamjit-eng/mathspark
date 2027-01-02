'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import { WidePage } from '@/components/ui/PageColumn';
import LessonViewer from '@/components/lesson/LessonViewer';
import LessonQuiz from '@/components/lesson/LessonQuiz';
import LessonComplete from '@/components/lesson/LessonComplete';
import type { LessonLevel } from '@/types/lesson';
import { logError } from '@/lib/logger';
import { logContentView } from '@/lib/contentView';
import LessonLevelSkeleton from './LessonLevelSkeleton';
import AskSparkyButton from '@/components/shell/AskSparkyButton';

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
          // A refused save is logged (the child still sees the result; XP just is not shown).
          if (!r.ok) {
            logError('[lessons] save lesson progress', new Error(`status ${r.status}`));
            return null;
          }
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
    return <LessonLevelSkeleton backHref={`/learn/lessons/${topicSlug}`} />;
  }

  if (error || !level) {
    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        <PageHeader title="Concept lessons" backHref="/learn/lessons" backLabel="Back" />
        <div className="px-4 pt-5 tab:pt-1 max-w-[560px]">
          <EmptyState
            mood="thinking"
            title="Level not found"
            action={{ label: 'Back to Lessons', href: '/learn/lessons' }}
          />
        </div>
      </WidePage>
    );
  }

  return (
    <WidePage className="min-h-screen pb-6 tab:pb-10">
      <PageHeader
        title={level.label}
        backHref={`/learn/lessons/${topicSlug}`}
        backLabel="Back"
        right={
          <span className="inline-flex items-center gap-3">
            {phase !== 'complete' ? (
              <span className="shrink-0 text-caption font-extrabold text-white">
                {phase === 'lessons' ? 'Learning' : 'Quiz'}
              </span>
            ) : null}
            <AskSparkyButton compact onInk />
          </span>
        }
      />

      {/* The lesson stage: the slide or question large, Back / Continue / Check under it. */}
      <div className="px-3 pt-5 tab:px-0 tab:pt-1">
        {phase === 'lessons' && (
          <LessonViewer
            lessons={level.lessons}
            onDone={handleLessonsDone}
            topicSlug={topicSlug}
            levelId={levelId}
            title={level.label}
          />
        )}

        {phase === 'quiz' && (
          <LessonQuiz questions={level.quiz} onComplete={handleQuizComplete} title={level.label} lessons={level.lessons} topicSlug={topicSlug} />
        )}

        {phase === 'complete' && (
          <LessonComplete
            score={quizScore}
            total={quizTotal}
            xp={xp}
            isFirstTime={isFirstTime}
            onBackToLevels={handleBackToLevels}
            onReview={handleReview}
          />
        )}
      </div>
    </WidePage>
  );
}
