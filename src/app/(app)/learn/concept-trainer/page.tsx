'use client';

import { useMemo } from 'react';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { LearnSubPage, SparkyIntro, TryNext } from '@/components/lesson/learnParts';
import { trainerLook } from '@/components/lesson/learnLooks';
import { CONCEPT_TRAINERS } from '@/data/conceptTrainers';
import { gradeInRange } from '@/lib/sharedUtils';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';

export default function ConceptTrainerCatalog() {
  // The child's grade from the app shell (null for a moment when it is not known yet,
  // and then nothing is listed, so another grade's trainers never show first).
  const grade = useStudentGrade();

  const visible = useMemo(
    () => (grade === null ? [] : CONCEPT_TRAINERS.filter((t) => gradeInRange(t.gradeRange, grade))),
    [grade],
  );

  return (
    <LearnSubPage
      title="Concept trainer"
      backHref="/learn"
      backLabel="Back"
      intro={
        <SparkyIntro
          title="Train how you think, not just the answer!"
          line="Each item walks you through three thinking steps with pictures."
        />
      }
      side={
        <TryNext
          items={[
            { href: '/learn/lessons', icon: 'book', title: 'Concept lessons', sub: 'Five levels for each topic' },
            { href: '/learn/examples', icon: 'play', title: 'Sparky explains', sub: 'Worked examples' },
          ]}
        />
      }
    >
      {grade === null ? (
        <LoadingState rows={3} label="Getting your trainers ready" />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No concept trainers for your grade yet"
          line="Check back soon!"
          action={{ label: 'Go to my topics', href: '/learn' }}
        />
      ) : (
        <ul className="grid grid-cols-1 gap-3 tab:grid-cols-2 tab:gap-4">
          {visible.map((t) => {
            const look = trainerLook(t.slug);
            return (
              <li key={t.slug} className="min-w-0 flex">
                <ListRow
                  href={`/learn/concept-trainer/${t.slug}`}
                  family={look.family}
                  icon={look.icon}
                  title={t.title}
                  sub={`Grades ${t.gradeRange[0]}–${t.gradeRange[1]} · ${t.description}`}
                />
              </li>
            );
          })}
        </ul>
      )}
    </LearnSubPage>
  );
}
