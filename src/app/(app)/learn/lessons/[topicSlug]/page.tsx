'use client';

import React, { useEffect, useState, useMemo } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import TopicLoading from './loading';
import LevelMap from '@/components/lesson/LevelMap';
import type { LessonTopic } from '@/types/lesson';
import { logError } from '@/lib/logger';

interface ProgressRow {
  topicSlug: string;
  levelId: number;
  quizScore: number;
}

export default function TopicPage({
  params,
}: {
  params: { topicSlug: string };
}) {
  const { topicSlug } = params;
  const [topic, setTopic] = useState<LessonTopic | null>(null);
  const [progress, setProgress] = useState<ProgressRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`/api/lessons/${topicSlug}`).then((r) => {
        if (!r.ok) throw new Error('Not found');
        return r.json();
      }),
      fetch('/api/lessons/progress')
        .then((r) => (r.ok ? r.json() : { progress: [] }))
        .catch((err) => { logError('[lessons/topic] fetch progress', err); return { progress: [] }; }),
    ])
      .then(([topicData, progressData]) => {
        setTopic(topicData);
        setProgress(progressData.progress ?? []);
      })
      .catch((err) => { logError('[lessons/topic] fetch topic data', err); setError(true); })
      .finally(() => setLoading(false));
  }, [topicSlug]);

  const levelProgress = useMemo(() => {
    return progress
      .filter((p) => p.topicSlug === topicSlug)
      .map((p) => ({ levelId: p.levelId, quizScore: p.quizScore }));
  }, [progress, topicSlug]);

  if (loading) {
    return <TopicLoading />;
  }

  if (error || !topic) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Concept lessons" backHref="/learn/lessons" backLabel="Back" />
        <div className="max-w-lg mx-auto px-4 pt-5">
          <EmptyState
            mood="thinking"
            title="Topic not found"
            action={{ label: 'Back to Lessons', href: '/learn/lessons' }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title={<><span aria-hidden="true">{topic.emoji} </span>{topic.topic}</>}
        backHref="/learn/lessons"
        backLabel="Back"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        {/* Topic description */}
        <Card>
          <p className="text-body text-ink">{topic.description}</p>
          <p className="text-label text-ink-muted mt-1">
            Grades {topic.gradeRange[0]}–{topic.gradeRange[1]} &middot; 5 levels
          </p>
        </Card>

        <LevelMap topicSlug={topicSlug} levels={topic.levels} progress={levelProgress} />
      </div>
    </div>
  );
}
