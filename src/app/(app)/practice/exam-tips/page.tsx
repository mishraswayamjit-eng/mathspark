'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';
import { WidePage } from '@/components/ui/PageColumn';
import type { IconName } from '@/components/ui/Icon';

// Practise → Exam tips: one index for the exam-preparation pages that already
// exist. It only links to them. One column on a phone, the three side by side
// from `tab` (two, then one) and in a row on a laptop.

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
    href: '/exam-prep/predictor',
    icon: 'data',
    label: 'IPM Predictor',
    sub: 'Which topics come up most in the IPM exam',
  },
];

export default function ExamTipsIndexPage() {
  const router = useRouter();

  useEffect(() => {
    if (!localStorage.getItem('mathspark_student_id')) router.replace('/start');
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Exam tips" subtitle="Tricks and traps" backHref="/practice" backLabel="Back" />

      <div className="px-4 pt-5 tab:px-0 tab:pt-2">
        <div className="max-w-[1240px]">
          <ul className="grid gap-3 tab:grid-cols-2 tab:gap-4 lap:grid-cols-3">
            {TIPS.map((t) => (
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
