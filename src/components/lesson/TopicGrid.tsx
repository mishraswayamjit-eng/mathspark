import React from 'react';
import ListRow from '@/components/ui/ListRow';
import { topicFamilyClasses, type TopicFamily } from '@/data/topicColors';
import type { LessonTopicMeta } from '@/types/lesson';
import { lessonTopicLook } from './learnLooks';
import { FAMILY_TITLE } from '@/data/topicColors';

interface TopicProgress {
  topicSlug: string;
  completed: number; // levels with ≥75%
  total: number;     // always 5
}

interface TopicGridProps {
  topics: LessonTopicMeta[];
  progress: TopicProgress[];
}

/**
 * The lesson topics, grouped by topic family (as on Learn), one row each with
 * its sticker and how many of its five levels are passed. One column on a
 * phone, two from `tab`. Every row keeps its meter, even at 0% done.
 */
export default function TopicGrid({ topics, progress }: TopicGridProps) {
  const progressMap = new Map(progress.map((p) => [p.topicSlug, p]));

  // Families in the order their first topic appears.
  const groups: { family: TopicFamily; topics: LessonTopicMeta[] }[] = [];
  for (const topic of topics) {
    const family = lessonTopicLook(topic.id).family;
    let group = groups.find((g) => g.family === family);
    if (!group) {
      group = { family, topics: [] };
      groups.push(group);
    }
    group.topics.push(topic);
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.family} className={topicFamilyClasses(group.family).scope} aria-labelledby={`lesson-family-${group.family}`}>
          <h2 id={`lesson-family-${group.family}`} className="flex items-center gap-2 font-display text-title text-ink">
            <span className={`w-3 h-3 rounded-full border-2 border-[color:var(--color-sticker-edge)] ${topicFamilyClasses(group.family).bg}`} aria-hidden="true" />
            {FAMILY_TITLE[group.family]}
          </h2>
          <ul className="grid grid-cols-1 gap-3 mt-3 tab:grid-cols-2 tab:gap-4">
            {group.topics.map((topic) => {
              const prog = progressMap.get(topic.id);
              const completed = prog?.completed ?? 0;
              const total = prog?.total ?? 5;
              const look = lessonTopicLook(topic.id);

              return (
                <li key={topic.id} className="min-w-0 flex">
                  <ListRow
                    href={`/learn/lessons/${topic.id}`}
                    family={look.family}
                    icon={look.icon}
                    title={topic.topic}
                    sub={`Grades ${topic.gradeRange[0]}–${topic.gradeRange[1]} · ${topic.description}`}
                    status={
                      completed > 0
                        ? { label: `${completed}/${total}`, tone: completed >= total ? 'success' : 'neutral' }
                        : undefined
                    }
                    progress={total > 0 ? (completed / total) * 100 : 0}
                  />
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
