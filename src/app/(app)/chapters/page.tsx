'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isGradeAccessible } from '@/lib/gradeAccess';
import { MONETIZATION_ENABLED, UNLIMITED_TIER } from '@/lib/monetization';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import TopicList from '@/components/topics/TopicList';
import { useTopicProgress } from '@/components/topics/useTopicProgress';
import ChaptersSkeleton from './ChaptersSkeleton';

// Practise → By topic: "Pick a topic to practise". It is the same topic list as
// the Learn tab (src/components/topics/TopicList.tsx) and nothing else: Today is
// the home screen, tests live under Practise → Tests, and the streak, XP and
// "what next" cards are on Today and Progress.
//
// Notebook look: the same grid as Learn (one column on a phone, two from `tab`,
// grouped by topic family), under the grade picker.
//
// The one extra is the grade picker: a child may practise the grades their plan
// opens (src/lib/gradeAccess.ts). A locked grade offers the plans page.

const GRADES = [2, 3, 4, 5, 6, 7, 8, 9];

function validGrade(grade: number | null | undefined): number | null {
  return typeof grade === 'number' && grade >= 2 && grade <= 9 ? grade : null;
}

export default function ChaptersPage() {
  const router = useRouter();
  // The child's grade comes from the student the app shell loaded on the server,
  // so the list is in the very first paint (no flash of another grade).
  const { student } = useStudent();
  const [storedGrade, setStoredGrade] = useState<number | null>(null);
  const [pickedGrade, setPickedGrade] = useState<number | null>(null);
  const [lockedGrade, setLockedGrade] = useState<number | null>(null);
  const { progress, subscriptionTier: reportedTier } = useTopicProgress();

  useEffect(() => {
    let cancelled = false;
    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first, and only send a truly signed-out visitor to /start.
    resolveStudentId(student).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }
      try {
        setStoredGrade(validGrade(Number(localStorage.getItem('mathspark_student_grade'))));
      } catch { /* storage unavailable */ }
    });
    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  // The practice screen reads the plan from this device, so keep it up to date.
  useEffect(() => {
    if (reportedTier === null) return;
    try { localStorage.setItem('mathspark_subscription_tier', String(reportedTier)); } catch { /* storage unavailable */ }
  }, [reportedTier]);

  const studentGrade = validGrade(student ? student.grade : null) || storedGrade;
  if (studentGrade === null) return <ChaptersSkeleton />;

  const tier = MONETIZATION_ENABLED ? (reportedTier === null ? 0 : reportedTier) : UNLIMITED_TIER;
  const grade = pickedGrade === null ? studentGrade : pickedGrade;

  function chooseGrade(g: number): void {
    if (isGradeAccessible(g, studentGrade as number, tier).locked) {
      setLockedGrade(g);
      return;
    }
    setPickedGrade(g);
  }

  return (
    <WidePage className="max-w-[1240px] min-h-screen pb-24 tab:pb-12">
      <PageHeader
        title="Pick a topic to practise"
        subtitle={`Grade ${grade}`}
        backHref="/practice"
        backLabel="Back to Practise"
      />

      <div className="px-4 pt-5 tab:pt-1 space-y-6">
        <Card pad="sm" className="tab:max-w-[480px]">
          <label className="flex items-center justify-between gap-3 pl-1">
            <span className="flex items-center gap-2 text-label font-bold text-ink-muted">
              <Icon name="paper" size={24} className="text-ink" />
              Practise another grade
            </span>
            <select
              value={grade}
              onChange={(e) => chooseGrade(Number(e.target.value))}
              data-testid="chapters-grade"
              className="min-h-[48px] rounded-control border-2 border-line-strong bg-card px-3 text-label font-extrabold text-ink shadow-hard-xs"
            >
              {GRADES.map((g) => {
                const access = isGradeAccessible(g, studentGrade, tier);
                const note = g === studentGrade ? ' (my grade)' : access.locked ? ' (locked)' : access.sample ? ' (sample)' : '';
                return <option key={g} value={g}>{`Grade ${g}${note}`}</option>;
              })}
            </select>
          </label>
        </Card>

        {/* The same list as the Learn tab. The dashboard reports the child's
            own grade only, so another grade shows no bands. */}
        <TopicList
          grade={grade}
          from="practice"
          progress={grade === studentGrade ? progress : null}
          sample={isGradeAccessible(grade, studentGrade, tier).sample}
        />
      </div>

      {/* A grade the child's plan does not open. */}
      {lockedGrade !== null && (
        <LockedGradeDialog
          grade={lockedGrade}
          onSeePlans={() => { setLockedGrade(null); router.push('/pricing'); }}
          onClose={() => setLockedGrade(null)}
        />
      )}
    </WidePage>
  );
}

/** A grade the child's plan does not open. Escape is "Not now"; focus goes back to the grade picker. */
function LockedGradeDialog({ grade, onSeePlans, onClose }: { grade: number; onSeePlans: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onClose);
  return (
    <div className="fixed inset-0 z-[100] flex items-end tab:items-center justify-center bg-ink/50 p-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chapters-locked-title"
        className="ui-card ui-card-pop p-6 w-full max-w-sm space-y-4 focus:outline-none animate-slide-up tab:animate-card-pop"
      >
        <div className="text-center">
          <span
            className="mx-auto w-[72px] h-[72px] rounded-full bg-soft border-2 border-line-strong grid place-items-center text-ink [--icon-fill:var(--color-sparky)]"
            aria-hidden="true"
          >
            <Icon name="lock" size={40} />
          </span>
          <h2 id="chapters-locked-title" className="font-display text-heading text-ink mt-2">
            Grade {grade} is locked
          </h2>
          <p className="text-label text-ink-muted mt-1">
            Ask a grown-up to change your plan to open Grade {grade}.
          </p>
        </div>
        <Button full onClick={onSeePlans}>
          See the plans
        </Button>
        <Button full variant="secondary" onClick={onClose}>
          Not now
        </Button>
      </div>
    </div>
  );
}
