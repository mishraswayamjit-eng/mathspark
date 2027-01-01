'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { usePastPapersEnabled } from '@/components/pastPapers/PastPapersSetting';
import { testsRowLine } from '@/lib/pastPapers';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import PageHeader from '@/components/ui/PageHeader';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';
import type { IconName } from '@/components/ui/Icon';

// The Practise tab: three clear choices (Smart Practice, By topic, Tests), then
// one quieter group for the rest. Notebook look: one column on a phone; from
// `tab` the choices and "More" sit side by side.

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
  /** The topic picked, when the dashboard named one: its sticker starts the row. */
  topicId: string | null;
}

const MORE: Array<{ href: string; icon: IconName; title: string; sub: string }> = [
  { href: '/practice/daily',       icon: 'calendar',  title: 'Daily challenge', sub: 'A few questions, new every day' },
  { href: '/flashcards',           icon: 'cards',     title: 'Flashcards',      sub: 'Quick cards to remember' },
  { href: '/practice/skill-drill', icon: 'target',    title: 'Skill drills',    sub: 'One skill at a time' },
  { href: '/practice/exam-tips',   icon: 'lightbulb', title: 'Exam tips',       sub: 'Tricks and traps' },
];

export default function PracticeHubPage() {
  const router = useRouter();
  const { student } = useStudent();
  const pastPapersOn = usePastPapersEnabled();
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
            setSmart({
              href,
              label: data.weakestTopicLabel || data.weakestTopicName || null,
              topicId: data.weakestTopicId || null,
            });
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
    <WidePage className="min-h-screen pb-24 tab:pb-12">
      <PageHeader title="Practise" subtitle="Pick how you want to practise" avatar />

      <Panes
        className="px-4 pt-5 tab:px-0 tab:pt-2"
        lap="minmax(0,1.2fr) minmax(0,1fr)"
        main={
          <section aria-label="Ways to practise">
            <ul className="space-y-3" data-testid="practice-choices">
              <li>
                {/* The topic picked for the child carries its sticker; with no pick yet, a sparkle. */}
                <ListRow
                  href={smartHref}
                  {...(smart && smart.topicId ? { topic: smart.topicId } : { icon: 'sparkle' as const, tileClass: 'bg-star' })}
                  title="Smart Practice"
                  sub={<span className="block truncate">{smartSub}</span>}
                  pop
                />
              </li>
              <li>
                <ListRow href="/chapters" icon="book" title="By topic" sub="Choose the topic yourself" />
              </li>
              <li>
                <ListRow href="/test" icon="paper" title="Tests" sub={testsRowLine(pastPapersOn)} />
              </li>
            </ul>
          </section>
        }
        side={
          <section>
            <SectionTitle>More</SectionTitle>
            <ul className="space-y-3 mt-3" data-testid="practice-more">
              {MORE.map((c) => (
                <li key={c.href}>
                  <ListRow href={c.href} icon={c.icon} title={c.title} sub={c.sub} />
                </li>
              ))}
            </ul>
          </section>
        }
      />
    </WidePage>
  );
}
