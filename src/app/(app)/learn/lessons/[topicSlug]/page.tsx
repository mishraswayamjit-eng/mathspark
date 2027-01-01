'use client';

import React, { useEffect, useState, useMemo } from 'react';
import PublishScreen from '@/components/shell/PublishScreen';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import Note from '@/components/ui/Note';
import Panes from '@/components/ui/Panes';
import Stamp from '@/components/ui/Stamp';
import TopicSticker from '@/components/ui/TopicSticker';
import { WidePage } from '@/components/ui/PageColumn';
import LevelMapSkeleton from './LevelMapSkeleton';
import LevelMap, { PASS_SCORE } from '@/components/lesson/LevelMap';
import { lessonTopicLook } from '@/components/lesson/learnLooks';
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
    return <LevelMapSkeleton />;
  }

  if (error || !topic) {
    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        <PageHeader title="Concept lessons" backHref="/learn/lessons" backLabel="Back" />
        <div className="px-4 pt-5 tab:pt-1 max-w-[560px]">
          <EmptyState
            mood="thinking"
            title="Topic not found"
            action={{ label: 'Back to Lessons', href: '/learn/lessons' }}
          />
        </div>
      </WidePage>
    );
  }

  const look = lessonTopicLook(topicSlug);
  const passedCount = topic.levels.filter((l) => levelProgress.some((p) => p.levelId === l.id && p.quizScore >= PASS_SCORE)).length;
  const allPassed = topic.levels.length > 0 && passedCount === topic.levels.length;

  return (
    <WidePage className="min-h-screen max-w-[1240px] pb-24 tab:pb-12">
      <PageHeader title={topic.topic} backHref="/learn/lessons" backLabel="Back" />
      <PublishScreen screen="learn" topicName={topic.topic} />

      <div className="px-4 pt-5 tab:pt-1">
        <Panes
          main={<LevelMap topicSlug={topicSlug} levels={topic.levels} progress={levelProgress} family={look.family} />}
          side={
            <div className="space-y-6 tab:sticky tab:top-6">
              {/* The topic's card: its sticker, what it is about, how far along the child is. */}
              <Card family={look.family} pad="lg" as="section" aria-label="About this topic">
                <div className="flex items-start gap-4 tab:flex-col lap:flex-row">
                  <TopicSticker family={look.family} icon={look.icon} size="lg" />
                  <div className="min-w-0 flex-1">
                    <p className="text-body text-ink">{topic.description}</p>
                    <p className="text-label text-ink-muted mt-1">
                      Grades {topic.gradeRange[0]}–{topic.gradeRange[1]} &middot; 5 levels
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-wrap mt-4 pt-3 border-t-2 border-line">
                  <span className="text-label font-extrabold text-ink">
                    {passedCount} of {topic.levels.length} levels passed
                  </span>
                  {allPassed ? <Stamp family={look.family} icon="check">All done</Stamp> : null}
                </div>
              </Card>
              <div className="hidden lap:block">
                <Note title="Sparky says" sparky="hello" sparkySize={56}>
                  Every level is open. Read the lesson, then try the quiz: 75% ticks the level off.
                </Note>
              </div>
            </div>
          }
          tab="minmax(0,1.5fr) minmax(0,1fr)"
          lap="minmax(0,1fr) 380px"
          phoneOrder={['side', 'main']}
        />
      </div>
    </WidePage>
  );
}
