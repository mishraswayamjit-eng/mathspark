'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/ui/PageHeader';
import SectionTitle from '@/components/ui/SectionTitle';
import { cardClass } from '@/components/ui/Card';
import { StatusPill } from '@/components/ui/ListRow';
import { SparkyIntro, GoChevron } from '@/components/lesson/learnParts';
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
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Hands-on lessons" backHref="/learn" backLabel="Back" />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        <SparkyIntro
          title="Learn by doing."
          line="Short lessons where you colour and build the answer yourself. Each one takes about two minutes and ends with a skill check."
        />

        <section>
          <SectionTitle>{HANDS_ON_TOPIC}</SectionTitle>
          <p className="text-label text-ink-muted mt-1">Grades 4–5</p>

          <ol className="space-y-3 mt-3">
            {HANDS_ON_LESSONS.map((lesson, i) => {
              const result = done[lesson.id];
              // A small picture from the lesson itself.
              const first = lesson.screens[lesson.screens.length - 1];
              const fig = first.kind !== 'see' ? getFigure(first.figure) : null;
              const marks: boolean[] = [];
              if (fig) for (let k = 0; k < fig.pieces.length; k++) marks.push(k % 2 === 0);
              return (
                <li key={lesson.id}>
                  {/* A ListRow with a drawing from the lesson where the emoji tile would be. */}
                  <Link
                    href={`/learn/hands-on/${lesson.id}`}
                    className={`flex items-center gap-3 min-h-[96px] hover:border-ink transition-[border-color,transform] active:scale-[0.98] ${cardClass({
                      className: !result && i === startIndex ? 'border-ink shadow-hard-sm' : '',
                    })}`}
                  >
                    <span className="w-16 shrink-0 flex items-center justify-center" aria-hidden="true">
                      {fig && <PartitionShape figure={fig} shaded={marks} size={56} label="" />}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-caption text-ink-muted">Lesson {i + 1}</span>
                      <span className="block font-display text-title text-ink">{lesson.title}</span>
                      <span className="block text-label text-ink-muted">{lesson.blurb}</span>
                    </span>
                    {result ? (
                      <StatusPill label={`Done · ${result.score}/${result.outOf}`} tone="success" />
                    ) : i === startIndex ? (
                      <StatusPill label="Start here" tone="action" />
                    ) : null}
                    <GoChevron />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>

        <p className="text-caption text-ink-muted">
          More lessons and topics are on the way. These lessons are for learning; they do not change your XP or practice scores.
        </p>
      </div>
    </div>
  );
}
