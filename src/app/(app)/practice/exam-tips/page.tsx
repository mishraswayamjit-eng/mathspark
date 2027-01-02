'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';
import { WidePage } from '@/components/ui/PageColumn';
import type { IconName } from '@/components/ui/Icon';
import { usePastPapersEnabled } from '@/components/pastPapers/PastPapersSetting';

// Practise → Exam tips: one index for the exam-preparation pages that already
// exist. It only links to them. One column on a phone, the three side by side
// from `tab` (two, then one) and in a row on a laptop.

// The predictor is built from past papers: it is listed only while the "Past papers"
// switch is on (src/lib/pastPapers.ts).
const PREDICTOR_HREF = '/exam-prep/predictor';

const TIPS: Array<{ href: string; icon: IconName; label: string; sub: string }> = [
  {
    href: '/learn/strategies',
    icon: 'lightbulb',
    label: 'Strategy Bank',
    sub: 'Smart ways to solve exam questions',
  },
  {
    href: '/learn/mistakes',
    icon: 'search',
    label: 'Mistake Patterns',
    sub: 'Common traps and how to avoid them',
  },
  {
    href: PREDICTOR_HREF,
    icon: 'data',
    label: 'IPM Predictor',
    sub: 'Which topics come up most in the IPM exam',
  },
];

export default function ExamTipsIndexPage() {
  const router = useRouter();
  const pastPapersOn = usePastPapersEnabled();
  const tips = pastPapersOn ? TIPS : TIPS.filter((t) => t.href !== PREDICTOR_HREF);

  useEffect(() => {
    if (!localStorage.getItem('mathspark_student_id')) router.replace('/start');
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Exam tips" subtitle="Tricks and traps" backHref="/practice" backLabel="Back" />

      <div className="px-4 pt-5 tab:px-0 tab:pt-2">
        <div className="max-w-[1240px]">
          <ul className="grid gap-3 tab:grid-cols-2 tab:gap-4 lap:grid-cols-3">
            {tips.map((t) => (
              <li key={t.href} className="min-w-0 flex [&>*]:flex-1">
                <ListRow href={t.href} icon={t.icon} title={t.label} sub={t.sub} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </WidePage>
  );
}
