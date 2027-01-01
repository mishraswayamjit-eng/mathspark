'use client';

import { useTopicProgress } from '@/components/topics/useTopicProgress';
import TopicRouteView, { type TopicRouteViewProps } from '@/components/topics/TopicRouteView';
import PublishScreen from '@/components/shell/PublishScreen';

// The part of a topic page that needs the child's own progress. It asks for it
// once (/api/dashboard, as the standing card always did) and hands the same
// numbers to the standing card and to the stops, so the two always agree.

export type TopicPageBodyProps = Omit<TopicRouteViewProps, 'progress' | 'settled'>;

export default function TopicPageBody(props: TopicPageBodyProps) {
  const { progress, settled } = useTopicProgress();
  return (
    <>
      {/* Sparky knows which topic this page is about. */}
      <PublishScreen screen="learn" topicName={props.topicName} />
      <TopicRouteView {...props} progress={progress} settled={settled} />
    </>
  );
}
