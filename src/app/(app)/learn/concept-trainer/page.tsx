'use client';

import { useMemo } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { SparkyIntro } from '@/components/lesson/learnParts';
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
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Concept trainer" backHref="/learn" backLabel="Back" />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        <SparkyIntro
          title="Train how you think, not just the answer!"
          line="Each item walks you through three thinking steps with pictures."
        />

        {grade === null ? (
          <LoadingState rows={3} label="Getting your trainers ready" />
        ) : visible.length === 0 ? (
          <EmptyState
            title="No concept trainers for your grade yet"
            line="Check back soon!"
            action={{ label: 'Go to my topics', href: '/learn' }}
          />
        ) : (
          <ul className="space-y-3">
            {visible.map((t) => (
              <li key={t.slug}>
                <ListRow
                  href={`/learn/concept-trainer/${t.slug}`}
                  emoji={t.emoji}
                  title={t.title}
                  sub={`Grades ${t.gradeRange[0]}–${t.gradeRange[1]} · ${t.description}`}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
