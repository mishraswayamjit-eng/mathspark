'use client';

import HandsOnPlayer from '@/components/handsOn/HandsOnPlayer';
import PageHeader from '@/components/ui/PageHeader';
import EmptyState from '@/components/ui/EmptyState';
import { WidePage } from '@/components/ui/PageColumn';
import { getLesson } from '@/lib/handsOn/partition';

export default function HandsOnLessonPage({ params }: { params: { lessonId: string } }) {
  const lesson = getLesson(params.lessonId);

  if (!lesson) {
    return (
      <WidePage className="min-h-screen pb-24 tab:pb-12">
        <PageHeader title="Hands-on lessons" backHref="/learn/hands-on" backLabel="Back" />
        <div className="px-4 pt-5 tab:pt-1 max-w-[560px]">
          <EmptyState
            mood="thinking"
            title="We could not find that lesson."
            action={{ label: 'All hands-on lessons', href: '/learn/hands-on' }}
          />
        </div>
      </WidePage>
    );
  }

  // The key gives each lesson a fresh player when moving on to the next one.
  return <HandsOnPlayer key={lesson.id} lesson={lesson} />;
}
