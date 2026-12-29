import React from 'react';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import Icon from '@/components/ui/Icon';
import Stamp from '@/components/ui/Stamp';
import { topicFamilyClasses, type TopicFamily } from '@/data/topicColors';
import type { LessonLevel } from '@/types/lesson';

interface LevelProgress {
  levelId: number;
  quizScore: number;
}

interface LevelMapProps {
  topicSlug: string;
  levels: LessonLevel[];
  progress: LevelProgress[];
  /** The topic's family, for the colour of the done stops. */
  family?: TopicFamily;
}

/** A level whose best quiz score is 75% or more is passed (the same rule as the lessons list). */
export const PASS_SCORE = 75;

type LevelState = 'done' | 'next' | 'later';

const STATE_WORD: Record<LevelState, string> = { done: 'Done', next: 'Next', later: 'Later' };

function StopNode({ state, number, family }: { state: LevelState; number: number; family: TopicFamily }) {
  if (state === 'done') {
    return (
      <span
        className={`w-12 h-12 shrink-0 rounded-full grid place-items-center border-[3px] border-card text-ink shadow-[0_0_0_2px_var(--color-ink),3px_4px_0_2px_var(--color-ink)] [--icon-fill:transparent] ${topicFamilyClasses(family).bg}`}
        aria-hidden="true"
      >
        <Icon name="check" size={24} />
      </span>
    );
  }
  if (state === 'next') {
    return (
      <span
        className="w-12 h-12 shrink-0 rounded-full grid place-items-center border-[3px] border-card bg-action text-white shadow-[0_0_0_2px_var(--color-ink),3px_4px_0_2px_var(--color-ink),0_0_0_8px_var(--color-action-soft)] [--icon-fill:transparent]"
        aria-hidden="true"
      >
        <Icon name="play" size={22} />
      </span>
    );
  }
  return (
    <span
      className="w-12 h-12 shrink-0 rounded-full grid place-items-center bg-card border-2 border-dashed border-ink-muted font-display text-title text-ink-muted"
      aria-hidden="true"
    >
      {number}
    </span>
  );
}

/**
 * The levels of one lesson topic as stops along a route (the same language as
 * a topic page's stops): done (a passed quiz), next (the first level not passed
 * yet) and later. Every level is open and is a link, whatever its state: the
 * map only says where the child is. Each row keeps its meter (best quiz score)
 * and its score pill.
 */
export default function LevelMap({ topicSlug, levels, progress, family = 'number' }: LevelMapProps) {
  const progressMap = new Map(progress.map((p) => [p.levelId, p.quizScore]));
  const nextIndex = levels.findIndex((l) => {
    const s = progressMap.get(l.id);
    return s === undefined || s < PASS_SCORE;
  });

  return (
    <ol className={topicFamilyClasses(family).scope}>
      {levels.map((level, i) => {
        const score = progressMap.get(level.id);
        const hasScore = score !== undefined;
        const passed = hasScore && score >= PASS_SCORE;
        const state: LevelState = passed ? 'done' : i === nextIndex ? 'next' : 'later';
        const last = i === levels.length - 1;

        return (
          <li key={level.id} className={`relative ${last ? '' : 'pb-6'}`}>
            {/* The route down the margin to the next stop: pencil after a done stop, dotted otherwise. */}
            {!last ? (
              <span
                aria-hidden="true"
                className={`absolute left-[23px] top-14 bottom-1 border-l-2 ${
                  state === 'done' ? 'border-ink' : 'border-dotted border-ink-muted/50'
                }`}
              />
            ) : null}
            <div className="flex items-start gap-3">
              <div className="pt-2"><StopNode state={state} number={i + 1} family={family} /></div>
              <div className="flex-1 min-w-0">
                <p className="flex items-center gap-2 min-h-[28px] mb-1.5">
                  <span className="text-caption font-extrabold text-ink-muted">Level {i + 1}</span>
                  {state === 'done' ? (
                    <Stamp family={family}>{STATE_WORD.done}</Stamp>
                  ) : state === 'next' ? (
                    <StatusPill label={STATE_WORD.next} tone="action" />
                  ) : (
                    <span className="sr-only">{STATE_WORD.later}</span>
                  )}
                </p>
                <ListRow
                  href={`/learn/lessons/${topicSlug}/${level.id}`}
                  title={level.label}
                  sub={level.subtitle}
                  status={hasScore ? { label: `${score}%`, tone: passed ? 'success' : 'hint' } : undefined}
                  progress={hasScore ? score : 0}
                  pop={state === 'next'}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
