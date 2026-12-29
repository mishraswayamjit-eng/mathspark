import React from 'react';
import ListRow from '@/components/ui/ListRow';
import type { LessonTopicMeta } from '@/types/lesson';

interface TopicProgress {
  topicSlug: string;
  completed: number; // levels with ≥75%
  total: number;     // always 5
}

interface TopicGridProps {
  topics: LessonTopicMeta[];
  progress: TopicProgress[];
}

/** The lesson topics, one row each, with how many of its levels are passed. */
export default function TopicGrid({ topics, progress }: TopicGridProps) {
  const progressMap = new Map(progress.map((p) => [p.topicSlug, p]));

  return (
    <ul className="space-y-3">
      {topics.map((topic) => {
        const prog = progressMap.get(topic.id);
        const completed = prog?.completed ?? 0;
        const total = prog?.total ?? 5;

        return (
          <li key={topic.id}>
            <ListRow
              href={`/learn/lessons/${topic.id}`}
              emoji={topic.emoji}
              title={topic.topic}
              sub={`Grades ${topic.gradeRange[0]}–${topic.gradeRange[1]} · ${topic.description}`}
              status={
                completed > 0
                  ? { label: `${completed}/${total}`, tone: completed >= total ? 'success' : 'neutral' }
                  : undefined
              }
              progress={completed > 0 ? (completed / total) * 100 : undefined}
            />
          </li>
        );
      })}
    </ul>
  );
}
