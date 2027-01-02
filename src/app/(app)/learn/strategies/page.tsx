'use client';

import { useEffect, useRef, useState } from 'react';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { CardGrid, ExpandCard, FilterChip, FilterRow, IconTile, InfoBox, LearnSubPage, SparkyIntro, TryNext } from '@/components/lesson/learnParts';
import Note from '@/components/ui/Note';
import Icon, { type IconName } from '@/components/ui/Icon';
import { logError } from '@/lib/logger';
import { logContentView } from '@/lib/contentView';
import { useRouter } from 'next/navigation';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';
import LoadFailed from '@/components/ui/LoadFailed';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Strategy {
  id: string;
  category: string;
  name: string;
  emoji: string;
  description: string;
  whenToUse: string;
  howItWorks: string;
  example: {
    scenario: string;
    action: string;
    result: string;
  };
  sparkyTip: string;
  difficulty: number;
  gradeRange: number[];
  tags: string[];
  estimatedTimeSaved: string;
}

// ── Category metadata ─────────────────────────────────────────────────────────

const CATEGORY_META: Record<string, { icon: IconName; label: string; description: string }> = {
  time_management:    { icon: 'clock',      label: 'Time management',    description: 'Use your exam time wisely' },
  elimination:        { icon: 'close',      label: 'Elimination',         description: 'Narrow down the options' },
  estimation:         { icon: 'target',     label: 'Estimation',          description: 'Quick approximate answers' },
  pattern_recognition:{ icon: 'search',     label: 'Pattern recognition', description: 'Spot the question type fast' },
  negative_marking:   { icon: 'flag',       label: 'Negative marking',    description: 'Protect your score' },
  speed_tricks:       { icon: 'speed-dial', label: 'Speed tricks',        description: 'Calculate faster' },
  trap_avoidance:     { icon: 'lightbulb',  label: 'Trap avoidance',      description: 'Avoid common mistakes' },
  stress_management:  { icon: 'sparkle',    label: 'Stress management',   description: 'Stay calm and focused' },
};

function getCategoryMeta(cat: string): { icon: IconName; label: string; description: string } {
  return CATEGORY_META[cat] ?? { icon: 'book', label: cat.replace(/_/g, ' '), description: '' };
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function StrategyBankPage() {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
  // A request that did not come back: a kind "try again", never "no strategies".
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // True when this page was opened by a link to one strategy (from a topic
  // page): the back arrow then goes back to where the child came from.
  const [cameByLink, setCameByLink] = useState(false);
  const router = useRouter();
  // The child's grade from the app shell (null for a moment when it is not known yet).
  const grade = useStudentGrade();

  useEffect(() => {
    setCameByLink(new URLSearchParams(window.location.search).get('open') !== null);
  }, []);

  useEffect(() => {
    if (grade === null) return;
    let live = true;
    const params = new URLSearchParams();
    if (selectedCategory) params.set('category', selectedCategory);
    params.set('grade', String(grade));
    setLoading(true);
    setFailed(false);
    fetch(`/api/strategies?${params.toString()}`)
      .then((r) => { if (!r.ok) throw new Error(`strategies ${r.status}`); return r.json(); })
      .then((data) => {
        if (live) setStrategies(data.strategies ?? []);
      })
      .catch((err) => {
        logError('[strategies] fetch', err);
        if (live) setFailed(true);
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [selectedCategory, grade, attempt]);

  // A link to one strategy: /learn/strategies?open=STR_009 opens that card and
  // scrolls to it, once, when the list first arrives. It counts as opening the
  // strategy, so it is recorded the same way as a tap on the card.
  const openHandledRef = useRef(false);
  useEffect(() => {
    if (openHandledRef.current || loading || strategies.length === 0) return;
    openHandledRef.current = true;
    const wanted = new URLSearchParams(window.location.search).get('open');
    if (!wanted || !/^STR_\d{1,4}$/.test(wanted)) return;
    let found = false;
    for (let i = 0; i < strategies.length; i++) {
      if (strategies[i].id === wanted) { found = true; break; }
    }
    if (!found) return;
    logContentView('strategy', wanted);
    setExpandedId(wanted);
    const card = document.getElementById(`strategy-${wanted}`);
    if (card) card.scrollIntoView({ block: 'start' });
  }, [loading, strategies]);

  // Group strategies by category
  const grouped = new Map<string, Strategy[]>();
  for (const s of strategies) {
    const list = grouped.get(s.category);
    if (list) list.push(s);
    else grouped.set(s.category, [s]);
  }

  const categories = Object.keys(CATEGORY_META);

  // Opened by a link to one strategy: back goes to where the child came from.
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push('/learn');
  };

  return (
    <LearnSubPage
      title="Strategy bank"
      subtitle={<>{strategies.length} exam strategies &middot; Solve like a topper!</>}
      onBack={cameByLink ? goBack : undefined}
      backHref={cameByLink ? undefined : '/practice/exam-tips'}
      backLabel="Back"
      intro={
        <SparkyIntro
          title="These aren't just maths tricks..."
          line="They're exam strategies that toppers use. Each one can save you minutes!"
        />
      }
      side={
        <TryNext
          items={[
            { href: '/learn/mistakes', icon: 'search', title: 'Mistake patterns', sub: 'Spot the common traps' },
            { href: '/learn/examples', icon: 'play', title: 'Sparky explains', sub: 'Worked examples' },
          ]}
        />
      }
    >
      {/* Category filter */}
      <FilterRow label="Kind of strategy">
        <FilterChip selected={selectedCategory === null} onClick={() => setSelectedCategory(null)}>
          All{selectedCategory === null && !loading ? ` (${strategies.length})` : ''}
        </FilterChip>
        {categories.map((cat) => {
          const meta = getCategoryMeta(cat);
          return (
            <FilterChip key={cat} selected={selectedCategory === cat} onClick={() => setSelectedCategory(cat)} icon={meta.icon}>
              {meta.label}
            </FilterChip>
          );
        })}
      </FilterRow>

      {/* Loading */}
      {loading && <LoadingState rows={4} label="Getting the strategies ready" />}

      {/* The request did not come back */}
      {!loading && failed && <LoadFailed onRetry={() => setAttempt((n) => n + 1)} />}

      {/* Strategy cards grouped by category */}
      {!loading && !failed && strategies.length > 0 && (
        <div className="space-y-8">
          {Array.from(grouped.entries()).map(([category, categoryStrategies]) => {
            const meta = getCategoryMeta(category);
            return (
              <section key={category}>
                {/* Category header */}
                {!selectedCategory && (
                  <div className="mb-3">
                    <SectionTitle>
                      <span className="inline-flex items-center gap-2">
                        <Icon name={meta.icon} size={26} tone="action" />
                        {meta.label}
                      </span>
                    </SectionTitle>
                    <p className="text-label text-ink-muted mt-1">
                      {meta.description}{meta.description ? ' · ' : ''}{categoryStrategies.length} {categoryStrategies.length === 1 ? 'strategy' : 'strategies'}
                    </p>
                  </div>
                )}

                {/* Strategy cards */}
                <CardGrid>
                  {categoryStrategies.map((s) => {
                    const isExpanded = expandedId === s.id;
                    return (
                      <ExpandCard
                        key={s.id}
                        id={`strategy-${s.id}`}
                        className="scroll-mt-24"
                        open={isExpanded}
                        onToggle={() => {
                          if (!isExpanded) logContentView('strategy', s.id);
                          setExpandedId(isExpanded ? null : s.id);
                        }}
                        lead={<IconTile icon={getCategoryMeta(s.category).icon} className="bg-action-soft" />}
                        title={s.name}
                        sub={s.description}
                      >
                        <p className="text-body text-ink">{s.description}</p>
                        <InfoBox label="When to use" tone="plain" icon="clock">{s.whenToUse}</InfoBox>
                        <InfoBox label="How it works" tone="plain" icon="settings">{s.howItWorks}</InfoBox>

                        {/* Example scenario */}
                        {s.example && (
                          <InfoBox label="Example">
                            <dl className="space-y-1.5 mt-1">
                              <div className="flex items-start gap-2">
                                <dt className="text-ink-muted shrink-0">Scenario:</dt>
                                <dd>{s.example.scenario}</dd>
                              </div>
                              <div className="flex items-start gap-2">
                                <dt className="text-ink-muted shrink-0">Action:</dt>
                                <dd>{s.example.action}</dd>
                              </div>
                              <div className="flex items-start gap-2">
                                <dt className="text-ink-muted shrink-0">Result:</dt>
                                <dd className="font-extrabold">{s.example.result}</dd>
                              </div>
                            </dl>
                          </InfoBox>
                        )}

                        {/* Sparky tip */}
                        {s.sparkyTip && (
                          <Note title="Sparky says" sparky="happy" sparkySize={48} under="var(--color-card)">{s.sparkyTip}</Note>
                        )}

                        {/* Footer: time saved + difficulty + grade range */}
                        <div className="flex items-center gap-2 flex-wrap pt-1">
                          {s.estimatedTimeSaved && (
                            <span className="ui-chip">Saves {s.estimatedTimeSaved}</span>
                          )}
                          <span className="ui-chip">{s.difficulty === 1 ? 'Beginner' : 'Advanced'}</span>
                          <span className="text-caption text-ink-muted">
                            Grades {s.gradeRange[0]}–{s.gradeRange[1]}
                          </span>
                        </div>
                      </ExpandCard>
                    );
                  })}
                </CardGrid>
              </section>
            );
          })}
        </div>
      )}

      {/* Empty state */}
      {!loading && !failed && strategies.length === 0 && (
        <EmptyState
          mood="thinking"
          title="No strategies found."
          action={selectedCategory ? { label: 'Show all', onClick: () => setSelectedCategory(null) } : undefined}
        />
      )}
    </LearnSubPage>
  );
}
