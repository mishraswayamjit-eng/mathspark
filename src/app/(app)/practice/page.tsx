'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';

// The Practise tab: three clear choices (Smart Practice, By topic, Tests), then
// one quieter group for the rest.

/** The part of the /api/dashboard response this page reads. */
interface DashboardSlice {
  weakestTopicId?: string | null;
  weakestTopicName?: string | null;
  /** Optional: where "Smart Practice" should go. Falls back to /practice/<weakestTopicId>. */
  weakestTopicHref?: string;
  /** Optional: the topic name to show. Falls back to weakestTopicName. */
  weakestTopicLabel?: string;
}

interface SmartPick {
  href: string;
  label: string | null;
}

const MORE = [
  { href: '/practice/daily',       emoji: '📅', title: 'Daily challenge', sub: 'A few questions, new every day' },
  { href: '/flashcards',           emoji: '🃏', title: 'Flashcards',      sub: 'Quick cards to remember' },
  { href: '/practice/skill-drill', emoji: '🎯', title: 'Skill drills',    sub: 'One skill at a time' },
  { href: '/practice/exam-tips',   emoji: '🧠', title: 'Exam tips',       sub: 'Tricks and traps' },
];

export default function PracticeHubPage() {
  const router = useRouter();
  const { student } = useStudent();
  const [smart, setSmart] = useState<SmartPick | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first, and only send a truly signed-out visitor to /start.
    resolveStudentId(student).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }

      fetch('/api/dashboard')
        .then((r) => { if (!r.ok) throw new Error('Fetch failed'); return r.json(); })
        .then((data: DashboardSlice) => {
          if (cancelled) return;
          const href = data.weakestTopicHref
            || (data.weakestTopicId ? `/practice/${data.weakestTopicId}` : null);
          if (href) {
            setSmart({ href, label: data.weakestTopicLabel || data.weakestTopicName || null });
          }
        })
        // If this does not load, Smart Practice simply offers "pick a topic".
        .catch((err) => { logError('[practice] fetch dashboard', err); })
        .finally(() => { if (!cancelled) setLoading(false); });
    });
    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  // Smart Practice opens the topic picked for the child, or the topic list
  // when there is no pick yet. Its help line is one line tall before and after
  // the answer arrives, so nothing below it moves.
  const smartHref = smart ? smart.href : '/chapters';
  const smartSub = loading
    ? 'Finding the best topic for you…'
    : smart
      ? `Carry on with ${smart.label ?? 'a topic picked for you'}`
      : 'Pick a topic to begin';

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Practise" subtitle="Pick how you want to practise" avatar />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-6">
        <ul className="space-y-3" data-testid="practice-choices">
          <li>
            <ListRow
              href={smartHref}
              emoji="⚡"
              tileClass="bg-star"
              title="Smart Practice"
              sub={<span className="block truncate">{smartSub}</span>}
              pop
            />
          </li>
          <li>
            <ListRow href="/chapters" emoji="📚" title="By topic" sub="Choose the topic yourself" />
          </li>
          <li>
            <ListRow href="/test" emoji="📝" title="Tests" sub="Quick test, full mock and past papers" />
          </li>
        </ul>

        <section>
          <SectionTitle>More</SectionTitle>
          <ul className="space-y-3 mt-3" data-testid="practice-more">
            {MORE.map((c) => (
              <li key={c.href}>
                <ListRow href={c.href} emoji={c.emoji} title={c.title} sub={c.sub} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
