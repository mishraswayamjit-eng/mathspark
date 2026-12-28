'use client';

import { useEffect, useRef, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import { cardClass } from '@/components/ui/Card';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { SparkyIntro, FilterChip, FilterRow, Note, OpenChevron } from '@/components/lesson/learnParts';
import { logError } from '@/lib/logger';
import { logContentView } from '@/lib/contentView';
import { useRouter } from 'next/navigation';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';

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

const CATEGORY_META: Record<string, { emoji: string; label: string; description: string }> = {
  time_management:    { emoji: '⏱️', label: 'Time management',    description: 'Use your exam time wisely' },
  elimination:        { emoji: '✂️', label: 'Elimination',         description: 'Narrow down the options' },
  estimation:         { emoji: '🎯', label: 'Estimation',          description: 'Quick approximate answers' },
  pattern_recognition:{ emoji: '🔍', label: 'Pattern recognition', description: 'Spot the question type fast' },
  negative_marking:   { emoji: '⚠️', label: 'Negative marking',    description: 'Protect your score' },
  speed_tricks:       { emoji: '⚡', label: 'Speed tricks',        description: 'Calculate faster' },
  trap_avoidance:     { emoji: '🛡️', label: 'Trap avoidance',      description: 'Avoid common mistakes' },
  stress_management:  { emoji: '🧘', label: 'Stress management',   description: 'Stay calm and focused' },
};

function getCategoryMeta(cat: string) {
  return CATEGORY_META[cat] ?? { emoji: '📘', label: cat.replace(/_/g, ' '), description: '' };
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function StrategyBankPage() {
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [loading, setLoading] = useState(true);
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
    fetch(`/api/strategies?${params.toString()}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        if (live) setStrategies(data.strategies ?? []);
      })
      .catch((err) => logError('[fetch]', err))
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [selectedCategory, grade]);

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
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="Strategy bank"
        subtitle={<>{strategies.length} exam strategies &middot; Solve like a topper!</>}
        onBack={cameByLink ? goBack : undefined}
        backHref={cameByLink ? undefined : '/practice/exam-tips'}
        backLabel="Back"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        <SparkyIntro
          title="These aren't just maths tricks..."
          line="They're exam strategies that toppers use. Each one can save you minutes!"
        />

        {/* Category filter */}
        <FilterRow label="Kind of strategy">
          <FilterChip selected={selectedCategory === null} onClick={() => setSelectedCategory(null)}>
            All{selectedCategory === null && !loading ? ` (${strategies.length})` : ''}
          </FilterChip>
          {categories.map((cat) => {
            const meta = getCategoryMeta(cat);
            return (
              <FilterChip key={cat} selected={selectedCategory === cat} onClick={() => setSelectedCategory(cat)} emoji={meta.emoji}>
                {meta.label}
              </FilterChip>
            );
          })}
        </FilterRow>

        {/* Loading */}
        {loading && <LoadingState rows={4} label="Getting the strategies ready" />}

        {/* Strategy cards grouped by category */}
        {!loading && strategies.length > 0 && (
          <div className="space-y-6">
            {Array.from(grouped.entries()).map(([category, categoryStrategies]) => {
              const meta = getCategoryMeta(category);
              return (
                <section key={category}>
                  {/* Category header */}
                  {!selectedCategory && (
                    <div className="mb-3">
                      <SectionTitle>
                        <span aria-hidden="true">{meta.emoji} </span>{meta.label}
                      </SectionTitle>
                      <p className="text-label text-ink-muted mt-1">
                        {meta.description}{meta.description ? ' · ' : ''}{categoryStrategies.length} {categoryStrategies.length === 1 ? 'strategy' : 'strategies'}
                      </p>
                    </div>
                  )}

                  {/* Strategy cards */}
                  <ul className="space-y-3">
                    {categoryStrategies.map((s) => {
                      const isExpanded = expandedId === s.id;
                      return (
                        <li
                          key={s.id}
                          id={`strategy-${s.id}`}
                          className={cardClass({ pad: 'none', className: 'overflow-hidden scroll-mt-24' })}
                        >
                          {/* Collapsed header */}
                          <button
                            type="button"
                            aria-expanded={isExpanded}
                            onClick={() => {
                              if (!isExpanded) logContentView('strategy', s.id);
                              setExpandedId(isExpanded ? null : s.id);
                            }}
                            className="w-full px-4 py-3 min-h-[64px] flex items-center gap-3 text-left active:bg-soft transition-colors"
                          >
                            <span className="w-12 h-12 rounded-tile border-2 border-line bg-soft flex items-center justify-center text-2xl shrink-0" aria-hidden="true">
                              {s.emoji}
                            </span>
                            <span className="flex-1 min-w-0">
                              <span className="block font-display text-title text-ink">{s.name}</span>
                              <span className="block text-label text-ink-muted line-clamp-1">{s.description}</span>
                            </span>
                            <OpenChevron open={isExpanded} />
                          </button>

                          {/* Expanded detail */}
                          {isExpanded && (
                            <div className="px-4 pb-4 pt-3 space-y-3 border-t-2 border-line animate-fade-in">
                              <Note label="When to use" tone="plain" emoji="🕐">{s.whenToUse}</Note>
                              <Note label="How it works" tone="plain" emoji="⚙️">{s.howItWorks}</Note>

                              {/* Example scenario */}
                              {s.example && (
                                <Note label="Example">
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
                                </Note>
                              )}

                              {/* Sparky tip */}
                              {s.sparkyTip && (
                                <Note label="Sparky says" sparky="happy">{s.sparkyTip}</Note>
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
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        )}

        {/* Empty state */}
        {!loading && strategies.length === 0 && (
          <EmptyState
            mood="thinking"
            title="No strategies found."
            action={selectedCategory ? { label: 'Show all', onClick: () => setSelectedCategory(null) } : undefined}
          />
        )}
      </div>
    </div>
  );
}
