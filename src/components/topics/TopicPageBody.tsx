'use client';

import { useTopicProgress } from '@/components/topics/useTopicProgress';
import TopicPageView, { type TopicPageViewProps } from '@/components/topics/TopicPageView';

// The part of a topic page that needs the child's own progress. It asks for it
// once (/api/dashboard, as the standing card always did) and hands the same
// numbers to the standing card and to the stops, so the two always agree.

export type TopicPageBodyProps = Omit<TopicPageViewProps, 'progress' | 'settled'>;

export default function TopicPageBody(props: TopicPageBodyProps) {
  const { progress, settled } = useTopicProgress();
  return <TopicPageView {...props} progress={progress} settled={settled} />;
}
