'use client';

import { useEffect, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { CardGrid, ExpandCard, FilterChip, FilterRow, IconTile, InfoBox, LearnSubPage, SparkyIntro, TryNext } from '@/components/lesson/learnParts';
import Note from '@/components/ui/Note';
import Icon, { type IconName } from '@/components/ui/Icon';
import { logError } from '@/lib/logger';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';

// ── Types ─────────────────────────────────────────────────────────────────────

interface MistakePattern {
  id: string;
  name: string;
  emoji: string;
  category: string;
  description: string;
  whyItHappens: string;
  howToFix: string;
  example: {
    question: string;
    wrongAnswer: string;
    rightAnswer: string;
    wrongThinking: string;
    rightThinking: string;
  } | null;
  frequency: string;
  affectedTopics: string[];
  affectedGrades: number[];
  sparkyMessage: string;
  difficulty: number;
}

// ── Category metadata ─────────────────────────────────────────────────────────

const CATEGORY_META: Record<string, { icon: IconName; label: string }> = {
  wrong_formula:      { icon: 'paper',          label: 'Formula mix-up' },
  procedural_error:   { icon: 'replay',         label: 'Procedure slip' },
  order_of_operations:{ icon: 'bodmas',         label: 'Order of ops' },
  sign_error:         { icon: 'integers',       label: 'Sign slip' },
  wrong_operation:    { icon: 'multiply-divide', label: 'Operation mix-up' },
  wrong_base:         { icon: 'percentage',     label: 'Base mix-up' },
  conceptual_error:   { icon: 'lightbulb',      label: 'Concept mix-up' },
  missing_step:       { icon: 'next-step',      label: 'Missing step' },
  notation_error:     { icon: 'pencil-pad',     label: 'Notation slip' },
  reading_error:      { icon: 'search',         label: 'Reading slip' },
  missing_knowledge:  { icon: 'book',           label: 'Missing knowledge' },
  unit_error:         { icon: 'measure',        label: 'Unit slip' },
};

function getCatMeta(cat: string): { icon: IconName; label: string } {
  return CATEGORY_META[cat] ?? { icon: 'hint', label: cat.replace(/_/g, ' ') };
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function MistakePatternsPage() {
  // Every pattern for the child's grade; the category chips filter this list.
  const [gradePatterns, setGradePatterns] = useState<MistakePattern[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showRight, setShowRight] = useState<Set<string>>(new Set());
  // The child's grade from the app shell (null for a moment when it is not known yet).
  const grade = useStudentGrade();

  useEffect(() => {
    if (grade === null) return;
    let live = true;
    setLoading(true);
    setLoadFailed(false);
    fetch(`/api/mistake-patterns?grade=${grade}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => { if (live) setGradePatterns(data.patterns ?? []); })
      .catch((err) => { if (!live) return; logError('[mistake-patterns] fetch', err); setLoadFailed(true); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [grade]);

  const patterns = selectedCategory
    ? gradePatterns.filter((p) => p.category === selectedCategory)
    : gradePatterns;

  function toggleRight(id: string) {
    setShowRight((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  // Only the categories that have a pattern for this grade.
  const categories = Object.keys(CATEGORY_META).filter((cat) =>
    gradePatterns.some((p) => p.category === cat),
  );

  return (
    <LearnSubPage
      title="Mistake patterns"
      subtitle={loading ? 'Learn from common mistakes!' : <>{gradePatterns.length} traps &middot; Learn from common mistakes!</>}
      backHref="/practice/exam-tips"
      backLabel="Back"
      intro={
        <SparkyIntro
          mood="thinking"
          title="Everyone makes mistakes — toppers learn from them!"
          line="These patterns are the most common traps in maths exams. Know them = avoid them!"
        />
      }
      side={
        <TryNext
          items={[
            { href: '/learn/strategies', icon: 'target', title: 'Strategy bank', sub: 'Exam strategies toppers use' },
            { href: '/learn/examples', icon: 'play', title: 'Sparky explains', sub: 'Worked examples' },
          ]}
        />
      }
    >
      {/* Category filter */}
      <FilterRow label="Kind of mistake">
        <FilterChip selected={selectedCategory === null} onClick={() => setSelectedCategory(null)}>
          All ({gradePatterns.length})
        </FilterChip>
        {categories.map((cat) => {
          const meta = getCatMeta(cat);
          return (
            <FilterChip key={cat} selected={selectedCategory === cat} onClick={() => setSelectedCategory(cat)} icon={meta.icon}>
              {meta.label}
            </FilterChip>
          );
        })}
      </FilterRow>

      {/* Loading */}
      {loading && <LoadingState rows={4} shape="card" label="Getting the mistake patterns ready" />}

      {/* Pattern cards */}
      {!loading && patterns.length > 0 && (
        <CardGrid>
          {patterns.map((pattern) => {
            const catMeta = getCatMeta(pattern.category);
            const isExpanded = expandedId === pattern.id;
            const rightShown = showRight.has(pattern.id);

            return (
              <ExpandCard
                key={pattern.id}
                open={isExpanded}
                onToggle={() => setExpandedId(isExpanded ? null : pattern.id)}
                lead={<IconTile icon={catMeta.icon} className="bg-retry-soft" />}
                meta={
                  <>
                    <span className="ui-chip">{catMeta.label}</span>
                    <span className="text-caption text-ink-muted">{pattern.frequency}</span>
                  </>
                }
                title={pattern.name}
                sub={pattern.description}
              >
                {/* Description */}
                <p className="text-body text-ink">{pattern.description}</p>

                <InfoBox label="Why this happens" tone="retry" icon="hint">{pattern.whyItHappens}</InfoBox>
                <InfoBox label="How to fix it" tone="success" icon="check">{pattern.howToFix}</InfoBox>

                {/* Example */}
                {pattern.example && (
                  <div className="bg-card rounded-control border-2 border-line overflow-hidden">
                    <div className="px-3 pt-3 pb-2">
                      <p className="text-caption text-ink-muted mb-1">Example</p>
                      <p className="text-label text-ink">{pattern.example.question}</p>
                    </div>

                    {/* The slip */}
                    <div className="bg-retry-soft px-3 py-2.5 border-t-2 border-line">
                      <div className="flex items-start gap-2">
                        <Icon name="close" size={20} tone="retry" className="shrink-0 mt-0.5" />
                        <div>
                          <p className="text-label font-extrabold text-retry">{pattern.example.wrongAnswer}</p>
                          <p className="text-label text-ink mt-0.5">{pattern.example.wrongThinking}</p>
                        </div>
                      </div>
                    </div>

                    {/* Right answer toggle */}
                    {!rightShown ? (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); toggleRight(pattern.id); }}
                        className="w-full min-h-[48px] bg-card px-3 py-2.5 border-t-2 border-line inline-flex items-center justify-center gap-1.5 text-label font-extrabold text-action hover:bg-soft transition-colors"
                      >
                        Tap to see the right way <Icon name="arrow-right" size={18} />
                      </button>
                    ) : (
                      <div className="bg-success-soft px-3 py-2.5 border-t-2 border-line animate-fade-in">
                        <div className="flex items-start gap-2">
                          <Icon name="check" size={20} tone="success" className="shrink-0 mt-0.5" />
                          <div>
                            <p className="text-label font-extrabold text-success">{pattern.example.rightAnswer}</p>
                            <p className="text-label text-ink mt-0.5">{pattern.example.rightThinking}</p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Sparky's message */}
                {pattern.sparkyMessage && (
                  <Note title="Sparky says" sparky="thinking" sparkySize={48} under="var(--color-card)">{pattern.sparkyMessage}</Note>
                )}

                {/* Footer: topics + grades */}
                <div className="space-y-2 pt-1">
                  {pattern.affectedTopics.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-caption text-ink-muted shrink-0">Topics:</span>
                      {pattern.affectedTopics.map((t) => (
                        <span key={t} className="ui-chip">{t}</span>
                      ))}
                    </div>
                  )}
                  <p className="text-caption text-ink-muted inline-flex items-center gap-1 flex-wrap">
                    Grades {pattern.affectedGrades[0]}–{pattern.affectedGrades[pattern.affectedGrades.length - 1]}
                    {' · '}
                    <span role="img" aria-label={`Difficulty ${pattern.difficulty}`} className="inline-flex items-center gap-0.5">
                      <span aria-hidden="true">Difficulty:</span>
                      {Array.from({ length: pattern.difficulty }, (_, i) => (
                        <Icon key={i} name="star" size={16} tone="star" />
                      ))}
                    </span>
                  </p>
                </div>
              </ExpandCard>
            );
          })}
        </CardGrid>
      )}

      {/* Empty state */}
      {!loading && patterns.length === 0 && (
        loadFailed ? (
          <EmptyState
            mood="thinking"
            title="Sparky could not load the mistake patterns."
            line="Please try again."
            action={{ label: 'Try again', onClick: () => window.location.reload() }}
          />
        ) : selectedCategory ? (
          <EmptyState
            mood="thinking"
            title="No patterns found for this category."
            action={{ label: 'Show all', onClick: () => setSelectedCategory(null) }}
          />
        ) : (
          <EmptyState mood="thinking" title="No patterns for your grade yet." />
        )
      )}
    </LearnSubPage>
  );
}
