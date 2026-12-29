'use client';

import { useEffect, useState } from 'react';
import KatexRenderer from '@/components/KatexRenderer';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import Note from '@/components/ui/Note';
import Icon from '@/components/ui/Icon';
import Panes from '@/components/ui/Panes';
import { useStudent } from '@/components/shell/StudentProvider';
import { LIVING_GROUPS, labelAsLatex, livingLessonHref, type LivingGroup, type LivingLessonCard } from '@/lib/living/showcase';
import { readWatched } from './watched';

/**
 * The Living Maths home: every board, grouped by kind of maths, a few lessons
 * each. A lesson opens on its own page (/learn/living/<question id>). The ticks
 * ("Watched") are kept on this device only. Nothing here is scored or saved.
 *
 * Phone: Sparky's note, then the groups in one column. From `tab`: the groups in
 * two columns (Panes), in the same reading order (the first half on the left).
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

/** The groups split into two columns of about the same height, keeping their order. */
function splitGroups(groups: LivingGroup[]): [LivingGroup[], LivingGroup[]] {
  let total = 0;
  for (let g = 0; g < groups.length; g++) total += 2 + groups[g].lessons.length;
  let run = 0;
  for (let g = 0; g < groups.length; g++) {
    run += 2 + groups[g].lessons.length;
    if (run * 2 >= total) return [groups.slice(0, g + 1), groups.slice(g + 1)];
  }
  return [groups, []];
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

  const group = (g: LivingGroup) => (
    <section key={g.board} id={g.board} className="scroll-mt-20" data-testid={`living-group-${g.board}`}>
      <SectionTitle>{g.name}</SectionTitle>
      <p className="text-label text-ink-muted mt-1">{g.blurb}</p>
      <ul className="space-y-3 mt-3">
        {g.lessons.map((lesson) => (
          <li key={lesson.questionId}>
            <ListRow
              href={livingLessonHref(lesson.questionId)}
              topic={lesson.node}
              title={lesson.maths ? <MathsLabel label={lesson.label} /> : lesson.label}
              sub={lessonSub(lesson)}
              status={watched.indexOf(lesson.questionId) !== -1 ? { label: 'Watched', tone: 'success' } : undefined}
            />
          </li>
        ))}
      </ul>
    </section>
  );

  const [left, right] = splitGroups(LIVING_GROUPS);

  return (
    <div className="space-y-6 tab:space-y-8">
      <div className="space-y-3 lap:max-w-[860px]">
        <Note sparky="hello" title="Watch the maths move">
          <p>Pick one. Sparky solves it one step at a time, then you try one yourself.</p>
          <p className="mt-2 flex items-start gap-2 font-semibold">
            <Icon name="sound-on" size={22} className="shrink-0 mt-0.5" />
            <span>Sparky talks, so turn your sound on. The speaker button in a lesson switches the voice off.</span>
          </p>
        </Note>
        <p className="text-label font-bold text-ink-muted" data-testid="living-watched-count">
          {seen === 0 ? `${total} lessons to watch` : `${seen} of ${total} watched`}
        </p>
      </div>

      <Panes
        main={<div className="space-y-8">{left.map(group)}</div>}
        side={right.length > 0 ? <div className="space-y-8">{right.map(group)}</div> : undefined}
      />
    </div>
  );
}
