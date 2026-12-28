'use client';

import { useEffect, useState } from 'react';
import Sparky from '@/components/Sparky';
import KatexRenderer from '@/components/KatexRenderer';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import { useStudent } from '@/components/shell/StudentProvider';
import { LIVING_GROUPS, labelAsLatex, livingLessonHref, type LivingLessonCard } from '@/lib/living/showcase';
import { readWatched } from './watched';

/**
 * The Living Maths home: every board, grouped by kind of maths, a few lessons
 * each. A lesson opens on its own page (/learn/living/<question id>). The ticks
 * ("Watched") are kept on this device only. Nothing here is scored or saved.
 */

/** A row's maths, drawn the way the rest of the app draws maths (KaTeX). */
export function MathsLabel({ label }: { label: string }) {
  return (
    <span className="inline-block min-h-[1.5em]">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true"><KatexRenderer latex={labelAsLatex(label)} /></span>
    </span>
  );
}

function lessonSub(lesson: LivingLessonCard): string {
  return lesson.paper ? `${lesson.title} · ${lesson.paper}` : lesson.title;
}

export default function LivingHome() {
  const { student } = useStudent();
  const [watched, setWatched] = useState<string[]>([]);
  const studentId = student ? student.id : null;

  // Read on arrival (and when the child is known): coming back from a lesson
  // mounts this screen again, so a new tick shows straight away.
  useEffect(() => {
    setWatched(readWatched(studentId));
  }, [studentId]);

  // The lessons are Grade 5 questions; other grades get theirs later.
  if (student && student.grade !== 5) {
    return (
      <EmptyState
        title="Living Maths is for Grade 5 just now"
        line="Lessons for your grade are on the way. Your topics are ready for you!"
        action={{ label: 'Go to my topics', href: '/learn' }}
      />
    );
  }

  let total = 0;
  let seen = 0;
  for (let g = 0; g < LIVING_GROUPS.length; g++) {
    for (let i = 0; i < LIVING_GROUPS[g].lessons.length; i++) {
      total += 1;
      if (watched.indexOf(LIVING_GROUPS[g].lessons[i].questionId) !== -1) seen += 1;
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <div className="flex items-start gap-3">
          <div className="shrink-0"><Sparky mood="happy" size={48} /></div>
          <div className="min-w-0">
            <p className="font-display text-title text-ink">Watch the maths move</p>
            <p className="text-label text-ink-muted mt-1">
              Pick one. Sparky solves it one step at a time, then you try one yourself.
            </p>
            <p className="text-label text-ink mt-2">
              <span aria-hidden="true">🔊 </span>Sparky talks, so turn your sound on. The speaker button in a lesson switches the voice off.
            </p>
          </div>
        </div>
      </Card>

      <p className="text-label text-ink-muted" data-testid="living-watched-count">
        {seen === 0 ? `${total} lessons to watch` : `${seen} of ${total} watched`}
      </p>

      {LIVING_GROUPS.map((group) => (
        <section key={group.board} id={group.board} className="scroll-mt-20" data-testid={`living-group-${group.board}`}>
          <SectionTitle><span aria-hidden="true">{group.emoji} </span>{group.name}</SectionTitle>
          <p className="text-label text-ink-muted mt-1">{group.blurb}</p>
          <ul className="space-y-3 mt-3">
            {group.lessons.map((lesson) => (
              <li key={lesson.questionId}>
                <ListRow
                  href={livingLessonHref(lesson.questionId)}
                  title={lesson.maths ? <MathsLabel label={lesson.label} /> : lesson.label}
                  sub={lessonSub(lesson)}
                  status={watched.indexOf(lesson.questionId) !== -1 ? { label: 'Watched', tone: 'success' } : undefined}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
