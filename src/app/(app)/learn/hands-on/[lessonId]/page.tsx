'use client';

import HandsOnPlayer from '@/components/handsOn/HandsOnPlayer';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import { getLesson } from '@/lib/handsOn/partition';

export default function HandsOnLessonPage({ params }: { params: { lessonId: string } }) {
  const lesson = getLesson(params.lessonId);

  if (!lesson) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="Hands-on lessons" backHref="/learn/hands-on" backLabel="Back" />
        <div className="max-w-lg mx-auto px-4 pt-5">
          <EmptyState
            mood="thinking"
            title="We could not find that lesson."
            action={{ label: 'All hands-on lessons', href: '/learn/hands-on' }}
          />
        </div>
      </div>
    );
  }

  // The key gives each lesson a fresh player when moving on to the next one.
  return <HandsOnPlayer key={lesson.id} lesson={lesson} />;
}
