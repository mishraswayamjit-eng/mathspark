'use client';

import { useParams } from 'next/navigation';
import LessonLevelSkeleton from './LessonLevelSkeleton';

// The same placeholder page.tsx shows while the level loads, with the same back
// arrow (to this topic's level map). A client part, to read the topic from the path.
export default function Loading() {
  const params = useParams<{ topicSlug?: string }>();
  const slug = params?.topicSlug;
  return <LessonLevelSkeleton backHref={slug ? `/learn/lessons/${slug}` : '/learn/lessons'} />;
}
