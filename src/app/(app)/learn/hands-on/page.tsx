'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import SectionTitle from '@/components/ui/SectionTitle';
import { cardClass } from '@/components/ui/Card';
import { StatusPill } from '@/components/ui/ListRow';
import { LearnSubPage, SparkyIntro, TryNext, GoChevron } from '@/components/lesson/learnParts';
import { DONE_KEY } from '@/components/handsOn/HandsOnPlayer';
import PartitionShape from '@/components/handsOn/PartitionShape';
import { HANDS_ON_LESSONS, HANDS_ON_TOPIC, getFigure } from '@/lib/handsOn/partition';

type Done = Record<string, { score: number; outOf: number }>;

export default function HandsOnLessonsPage() {
  const [done, setDone] = useState<Done>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DONE_KEY);
      if (raw) setDone(JSON.parse(raw) as Done);
    } catch {
      // Nothing remembered: every lesson simply shows as not started.
    }
  }, []);

  // The first lesson not yet finished is the one to start.
  let startIndex = 0;
  while (startIndex < HANDS_ON_LESSONS.length && done[HANDS_ON_LESSONS[startIndex].id]) startIndex += 1;

  return (
    <LearnSubPage
      title="Hands-on lessons"
      backHref="/learn"
      backLabel="Back"
      intro={
        <SparkyIntro
          title="Learn by doing."
          line="Short lessons where you colour and build the answer yourself. Each one takes about two minutes and ends with a skill check."
        />
      }
      side={
        <TryNext
          items={[
            { href: '/learn/lessons', icon: 'book', title: 'Concept lessons', sub: 'Five levels for each topic' },
            { href: '/learn/concept-trainer', icon: 'lightbulb', title: 'Concept trainer', sub: 'Three thinking steps' },
          ]}
        />
      }
    >
      <section className="t-parts">
        <SectionTitle>{HANDS_ON_TOPIC}</SectionTitle>
        <p className="text-label text-ink-muted mt-1">Grades 4–5</p>

        <ol className="grid grid-cols-1 gap-3 mt-3 tab:grid-cols-2 tab:gap-4">
          {HANDS_ON_LESSONS.map((lesson, i) => {
            const result = done[lesson.id];
            const isStart = !result && i === startIndex;
            // A small picture from the lesson itself.
            const first = lesson.screens[lesson.screens.length - 1];
            const fig = first.kind !== 'see' ? getFigure(first.figure) : null;
            const marks: boolean[] = [];
            if (fig) for (let k = 0; k < fig.pieces.length; k++) marks.push(k % 2 === 0);
            return (
              <li key={lesson.id} className="min-w-0 flex">
                {/* A row with a drawing from the lesson where the sticker would be. */}
                <Link
                  href={`/learn/hands-on/${lesson.id}`}
                  className={`w-full flex items-center gap-3 min-h-[104px] hover:border-line-strong transition-[border-color,transform] duration-150 active:scale-[0.98] ${cardClass({
                    className: isStart ? 'border-line-strong ui-row-pop' : '',
                  })}`}
                >
                  <span
                    className="w-[72px] h-[72px] shrink-0 rounded-tile border-2 border-[color:var(--card-line)] bg-topic-parts-wash grid place-items-center"
                    aria-hidden="true"
                  >
                    {fig && <PartitionShape figure={fig} shaded={marks} size={52} label="" />}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-caption font-extrabold text-ink-muted">Lesson {i + 1}</span>
                    <span className="block font-display text-title text-ink">{lesson.title}</span>
                    <span className="block text-label text-ink-muted">{lesson.blurb}</span>
                    {result ? (
                      <span className="block mt-1.5"><StatusPill label={`Done · ${result.score}/${result.outOf}`} tone="success" /></span>
                    ) : isStart ? (
                      <span className="block mt-1.5"><StatusPill label="Start here" tone="action" /></span>
                    ) : null}
                  </span>
                  <GoChevron />
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      <p className="text-label text-ink-muted max-w-[65ch]">
        More lessons and topics are on the way. These lessons are for learning; they do not change your XP or practice scores.
      </p>
    </LearnSubPage>
  );
}
