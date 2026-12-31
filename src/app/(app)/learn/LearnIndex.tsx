'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import LearnHubView from '@/components/learn/LearnHubView';
import { useTopicProgress } from '@/components/topics/useTopicProgress';
import { livingServedFor, type LivingByGrade } from '@/lib/living/grades';

// The Learn tab is the child's topics, each showing where they are and with the
// one to do next picked out. The layout (phone, tablet, laptop) is LearnHubView
// (src/components/learn/LearnHubView.tsx); this page only works out the grade and
// loads the child's progress. It is the very same list as Practise → By topic
// (src/components/topics/TopicList.tsx). Tapping a topic opens its page, which
// holds everything to watch and to do for that topic.
//
// Above the list, a grade Living Maths is open to (LIVING_GRADES, default Grade 5) gets
// the way in to Living Maths (/learn/living), where the lessons that move are. Which
// grades it is open to, and how many questions each has with an animated explanation,
// comes from the server (./page.tsx): `living` is null when it is switched off, and a
// child whose grade is not open gets no card. The older browse-by-kind pages (/learn/lessons,
// /learn/hands-on, /learn/concept-trainer, /learn/examples, /learn/stories,
// /learn/concept-map) are still there by address and from each topic's page.

function validGrade(grade: number | null | undefined): number | null {
  return typeof grade === 'number' && grade >= 2 && grade <= 9 ? grade : null;
}

export default function LearnIndex({ living }: { living: LivingByGrade | null }) {
  const router = useRouter();
  // The child's grade comes from the student the app shell loaded on the
  // server, so the list is in the very first paint. The stored grade is only a
  // fallback for the moment after sign-in, before the shell has caught up.
  const { student } = useStudent();
  const [storedGrade, setStoredGrade] = useState<number | null>(null);
  const { progress, settled, unavailable } = useTopicProgress();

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

  // While the progress is on its way the rows pulse; if it could not be loaded even
  // after the retries they show the topics without numbers (never empty bars).
  const progressStatus = progress ? undefined : !settled ? 'loading' : unavailable ? 'unavailable' : undefined;

  return (
    <LearnHubView
      grade={grade}
      progress={progress}
      progressStatus={progressStatus}
      livingServed={livingServedFor(living, grade)}
      livingGrades={living ? living.grades : []}
    />
  );
}
