'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import { cardClass } from '@/components/ui/Card';
import TopicList from '@/components/topics/TopicList';
import { useTopicProgress } from '@/components/topics/useTopicProgress';

// The Learn tab is the child's topics, each showing where they are and with the
// one to do next picked out. It is the very same list as Practise → By topic
// (src/components/topics/TopicList.tsx). Tapping a topic opens its page, which
// holds everything to watch and to do for that topic.
//
// Above the list, Grade 5 gets the way in to Living Maths (/learn/living), where
// the lessons that move are. The older browse-by-kind pages (/learn/lessons,
// /learn/hands-on, /learn/concept-trainer, /learn/examples, /learn/stories,
// /learn/concept-map) are still there by address and from each topic's page.

function validGrade(grade: number | null | undefined): number | null {
  return typeof grade === 'number' && grade >= 2 && grade <= 9 ? grade : null;
}

export default function LearnIndexPage() {
  const router = useRouter();
  // The child's grade comes from the student the app shell loaded on the
  // server, so the list is in the very first paint. The stored grade is only a
  // fallback for the moment after sign-in, before the shell has caught up.
  const { student } = useStudent();
  const [storedGrade, setStoredGrade] = useState<number | null>(null);
  const { progress } = useTopicProgress();

  useEffect(() => {
    let cancelled = false;
    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first (this also writes the child back), and only send a truly
    // signed-out visitor to /start. When the server cannot be asked, stay.
    resolveStudentId(student).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }
      try {
        setStoredGrade(validGrade(Number(localStorage.getItem('mathspark_student_grade'))));
      } catch { /* storage unavailable */ }
    });
    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const grade = validGrade(student ? student.grade : null) || storedGrade;

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Learn" subtitle="Pick a topic and see how far you are" avatar />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-6">
        {/* Living Maths lessons exist for Grade 5 only, for now. */}
        {grade === 5 && (
          <Link
            href="/learn/living"
            data-testid="learn-living"
            className={`block active:scale-[0.98] transition-transform ${cardClass({ accent: 'action' })}`}
          >
            <span className="flex items-center gap-3 min-h-[48px]">
              <span className="text-2xl shrink-0" aria-hidden="true">✨</span>
              <span className="flex-1 min-w-0">
                <span className="block font-display text-title text-ink">Living Maths</span>
                <span className="block text-label text-ink-muted">Watch the maths move, one step at a time</span>
              </span>
              <span className="text-label font-extrabold text-action shrink-0">Watch <span aria-hidden="true">→</span></span>
            </span>
          </Link>
        )}

        {/* The shared topic list. Until the grade is known (rare: just after
            sign-in) the same space is held by plain placeholder rows. */}
        {grade !== null ? (
          <TopicList grade={grade} from="learn" progress={progress} />
        ) : (
          <LoadingState rows={6} label="Getting your topics ready" />
        )}
      </div>
    </div>
  );
}
