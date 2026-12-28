'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';

// Practise → Exam tips: one index for the exam-preparation pages that already
// exist. It only links to them.

const TIPS = [
  {
    href: '/learn/strategies',
    emoji: '🧠',
    label: 'Strategy Bank',
    sub: 'Smart ways to solve exam questions',
  },
  {
    href: '/learn/mistakes',
    emoji: '🔍',
    label: 'Mistake Patterns',
    sub: 'Common traps and how to avoid them',
  },
  {
    href: '/exam-prep/predictor',
    emoji: '🔮',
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
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Exam tips" subtitle="Tricks and traps" backHref="/practice" backLabel="Back" />

      <div className="max-w-lg mx-auto px-4 pt-5">
        <ul className="space-y-3">
          {TIPS.map((t) => (
            <li key={t.href}>
              <ListRow href={t.href} emoji={t.emoji} title={t.label} sub={t.sub} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
