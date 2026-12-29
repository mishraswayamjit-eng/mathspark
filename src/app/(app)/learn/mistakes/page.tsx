'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { SparkyIntro, FilterChip, FilterRow, Note, OpenChevron } from '@/components/lesson/learnParts';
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

const CATEGORY_META: Record<string, { emoji: string; label: string }> = {
  wrong_formula:      { emoji: '📝', label: 'Formula mix-up' },
  procedural_error:   { emoji: '🔄', label: 'Procedure slip' },
  order_of_operations:{ emoji: '🔢', label: 'Order of ops' },
  sign_error:         { emoji: '➖', label: 'Sign slip' },
  wrong_operation:    { emoji: '✖️', label: 'Operation mix-up' },
  wrong_base:         { emoji: '🎯', label: 'Base mix-up' },
  conceptual_error:   { emoji: '💭', label: 'Concept mix-up' },
  missing_step:       { emoji: '⏭️', label: 'Missing step' },
  notation_error:     { emoji: '✏️', label: 'Notation slip' },
  reading_error:      { emoji: '👀', label: 'Reading slip' },
  missing_knowledge:  { emoji: '❓', label: 'Missing knowledge' },
  unit_error:         { emoji: '📏', label: 'Unit slip' },
};

function getCatMeta(cat: string) {
  return CATEGORY_META[cat] ?? { emoji: '⚠️', label: cat.replace(/_/g, ' ') };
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
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="Mistake patterns"
        subtitle={loading ? 'Learn from common mistakes!' : <>{gradePatterns.length} traps &middot; Learn from common mistakes!</>}
        backHref="/practice/exam-tips"
        backLabel="Back"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        <SparkyIntro
          mood="thinking"
          title="Everyone makes mistakes — toppers learn from them!"
          line="These patterns are the most common traps in maths exams. Know them = avoid them!"
        />

        {/* Category filter */}
        <FilterRow label="Kind of mistake">
          <FilterChip selected={selectedCategory === null} onClick={() => setSelectedCategory(null)}>
            All ({gradePatterns.length})
          </FilterChip>
          {categories.map((cat) => {
            const meta = getCatMeta(cat);
            return (
              <FilterChip key={cat} selected={selectedCategory === cat} onClick={() => setSelectedCategory(cat)} emoji={meta.emoji}>
                {meta.label}
              </FilterChip>
            );
          })}
        </FilterRow>

        {/* Loading */}
        {loading && <LoadingState rows={4} shape="card" label="Getting the mistake patterns ready" />}

        {/* Pattern cards */}
        {!loading && patterns.length > 0 && (
          <ul className="space-y-3">
            {patterns.map((pattern) => {
              const catMeta = getCatMeta(pattern.category);
              const isExpanded = expandedId === pattern.id;
              const rightShown = showRight.has(pattern.id);

              return (
                <Card key={pattern.id} as="li" pad="none" className="overflow-hidden">
                  {/* Card header */}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? null : pattern.id)}
                    className="w-full px-4 py-3 min-h-[64px] flex items-center gap-3 text-left active:bg-soft transition-colors"
                  >
                    <span className="w-12 h-12 rounded-tile border-2 border-line bg-soft flex items-center justify-center text-2xl shrink-0" aria-hidden="true">
                      {pattern.emoji}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="ui-chip">{catMeta.label}</span>
                        <span className="text-caption text-ink-muted">{pattern.frequency}</span>
                      </span>
                      <span className="block font-display text-title text-ink">{pattern.name}</span>
                      {!isExpanded && (
                        <span className="block text-label text-ink-muted line-clamp-1">{pattern.description}</span>
                      )}
                    </span>
                    <OpenChevron open={isExpanded} />
                  </button>

                  {/* Expanded content */}
                  {isExpanded && (
                    <div className="px-4 pb-4 pt-3 space-y-3 border-t-2 border-line animate-fade-in">
                      {/* Description */}
                      <p className="text-body text-ink">{pattern.description}</p>

                      <Note label="Why this happens" tone="retry" emoji="🤔">{pattern.whyItHappens}</Note>
                      <Note label="How to fix it" tone="success" emoji="✅">{pattern.howToFix}</Note>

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
                              <span className="shrink-0" aria-hidden="true">❌</span>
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
                              className="w-full min-h-[48px] bg-card px-3 py-2.5 border-t-2 border-line text-center text-label font-extrabold text-action hover:bg-soft transition-colors"
                            >
                              Tap to see the right way <span aria-hidden="true">→</span>
                            </button>
                          ) : (
                            <div className="bg-success-soft px-3 py-2.5 border-t-2 border-line animate-fade-in">
                              <div className="flex items-start gap-2">
                                <span className="shrink-0" aria-hidden="true">✅</span>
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
                        <Note label="Sparky says" sparky="thinking">{pattern.sparkyMessage}</Note>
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
                        <p className="text-caption text-ink-muted">
                          Grades {pattern.affectedGrades[0]}–{pattern.affectedGrades[pattern.affectedGrades.length - 1]}
                          {' · '}
                          <span role="img" aria-label={`Difficulty ${pattern.difficulty}`}>
                            <span aria-hidden="true">Difficulty: {'⭐'.repeat(pattern.difficulty)}</span>
                          </span>
                        </p>
                      </div>
                    </div>
                  )}
                </Card>
              );
            })}
          </ul>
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
      </div>
    </div>
  );
}
