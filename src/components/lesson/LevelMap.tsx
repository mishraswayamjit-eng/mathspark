import React from 'react';
import ListRow from '@/components/ui/ListRow';
import type { LessonLevel } from '@/types/lesson';

interface LevelProgress {
  levelId: number;
  quizScore: number;
}

interface LevelMapProps {
  topicSlug: string;
  levels: LessonLevel[];
  progress: LevelProgress[];
}

/** The levels of one lesson topic, in order, each with the child's best quiz score. */
export default function LevelMap({ topicSlug, levels, progress }: LevelMapProps) {
  const progressMap = new Map(progress.map((p) => [p.levelId, p.quizScore]));

  return (
    <ol className="space-y-3">
      {levels.map((level) => {
        const score = progressMap.get(level.id);
        const hasScore = score !== undefined;
        const passed = hasScore && score >= 75;

        return (
          <li key={level.id}>
            <ListRow
              href={`/learn/lessons/${topicSlug}/${level.id}`}
              emoji={passed ? '⭐' : level.emoji}
              tileClass={passed ? 'bg-success-soft' : 'bg-soft'}
              title={level.label}
              sub={level.subtitle}
              status={hasScore ? { label: `${score}%`, tone: passed ? 'success' : 'hint' } : undefined}
              progress={hasScore ? score : undefined}
            />
          </li>
        );
      })}
    </ol>
  );
}
