'use client';

import React, { useEffect, useState, useMemo } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import EmptyState from '@/components/ui/EmptyState';
import { SparkyIntro } from '@/components/lesson/learnParts';
import TopicGrid from '@/components/lesson/TopicGrid';
import { LESSON_TOPICS } from '@/data/lessonTopics';
import { gradeInRange } from '@/lib/sharedUtils';
import { logError } from '@/lib/logger';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';

interface ProgressRow {
  topicSlug: string;
  levelId: number;
  quizScore: number;
}

export default function LessonsPage() {
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [loading, setLoading] = useState(true);
  // The child's grade from the app shell (null for a moment when it is not known yet).
  const grade = useStudentGrade();

  useEffect(() => {
    fetch('/api/lessons/progress')
      .then((r) => {
        if (!r.ok) return { progress: [] };
        return r.json();
      })
      .then((d) => setProgress(d.progress ?? []))
      .catch((err) => { logError('[lessons] fetch progress', err); setProgress([]); })
      .finally(() => setLoading(false));
  }, []);

  const visibleTopics = useMemo(
    () => (grade === null ? [] : LESSON_TOPICS.filter((t) => gradeInRange(t.gradeRange, grade))),
    [grade],
  );

  const topicProgress = useMemo(() => {
    const map = new Map<string, Set<number>>();
    for (const row of progress) {
      if (row.quizScore >= 75) {
        if (!map.has(row.topicSlug)) map.set(row.topicSlug, new Set());
        map.get(row.topicSlug)!.add(row.levelId);
      }
    }
    return visibleTopics.map((t) => ({
      topicSlug: t.id,
      completed: map.get(t.id)?.size ?? 0,
      total: 5,
    }));
  }, [progress, visibleTopics]);

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Concept Lessons" backHref="/learn" backLabel="Back" />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        <SparkyIntro
          title="Learn new concepts step by step!"
          line="Each topic has 5 levels with lessons and quizzes."
        />

        {loading || grade === null ? (
          <LoadingState rows={5} label="Getting your lessons ready" />
        ) : visibleTopics.length === 0 ? (
          <EmptyState
            mood="thinking"
            title="No lessons for your grade yet"
            line="Your topics are ready for you!"
            action={{ label: 'Go to my topics', href: '/learn' }}
          />
        ) : (
          <TopicGrid topics={visibleTopics} progress={topicProgress} />
        )}
      </div>
    </div>
  );
}
