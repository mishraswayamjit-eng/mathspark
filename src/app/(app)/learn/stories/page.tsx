'use client';

import { useEffect, useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { SparkyIntro, FilterChip, FilterRow, Note, OpenChevron } from '@/components/lesson/learnParts';
import Sparky from '@/components/Sparky';
import { logError } from '@/lib/logger';
import { logContentView } from '@/lib/contentView';
import { useStudentGrade } from '@/components/lesson/useStudentGrade';

// ── Types ─────────────────────────────────────────────────────────────────────

interface Story {
  id: string;
  title: string;
  emoji: string;
  topicId: string;
  contextCategory: string;
  gradeRange: number[];
  storyText: string;
  mathConnection: string;
  sparkyQuestion: string;
  funFactor: number;
  linkedConcepts: string[];
}

// ── Category metadata ─────────────────────────────────────────────────────────

const CATEGORY_META: Record<string, { emoji: string; label: string }> = {
  sports:     { emoji: '🏏', label: 'Sports' },
  space:      { emoji: '🚀', label: 'Space' },
  nature:     { emoji: '🌿', label: 'Nature' },
  food:       { emoji: '🍕', label: 'Food' },
  money:      { emoji: '💰', label: 'Money' },
  games:      { emoji: '🎮', label: 'Games' },
  geography:  { emoji: '🌍', label: 'Geography' },
  technology: { emoji: '💻', label: 'Technology' },
  history:    { emoji: '📜', label: 'History' },
  culture:    { emoji: '🎭', label: 'Culture' },
  education:  { emoji: '📚', label: 'Education' },
};

function getCatMeta(cat: string) {
  return CATEGORY_META[cat] ?? { emoji: '📘', label: cat };
}

// ── Fun factor stars ──────────────────────────────────────────────────────────

function FunStars({ level }: { level: number }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`Fun: ${level} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden="true" className={`text-caption ${i <= level ? 'text-star' : 'text-line'}`}>★</span>
      ))}
    </span>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function MathStoriesPage() {
  // Every story for the child's grade. The category chips filter this list on
  // the page, so only categories that have a story for this grade are offered.
  const [allStories, setAllStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAnswer, setShowAnswer] = useState<Set<string>>(new Set());
  // The child's grade from the app shell (null for a moment when it is not known yet).
  const grade = useStudentGrade();

  useEffect(() => {
    if (grade === null) return;
    let live = true;
    const params = new URLSearchParams();
    params.set('grade', String(grade));
    setLoading(true);
    fetch(`/api/stories?${params.toString()}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => { if (live) setAllStories(data.stories ?? []); })
      .catch((err) => logError('[fetch]', err))
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [grade]);

  const stories = selectedCategory
    ? allStories.filter((s) => s.contextCategory === selectedCategory)
    : allStories;

  function toggleAnswer(id: string) {
    setShowAnswer((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  // Only the categories that have at least one story for this grade.
  const categories = Object.keys(CATEGORY_META).filter((cat) => {
    for (let i = 0; i < allStories.length; i++) {
      if (allStories[i].contextCategory === cat) return true;
    }
    return false;
  });

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="Maths stories"
        subtitle={<>{stories.length} stories &middot; Maths in the real world!</>}
        backHref="/learn"
        backLabel="Back"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-5">
        <SparkyIntro
          title="Did you know maths is everywhere?"
          line="Cricket, rockets, pizza, money — every story ends with a Sparky challenge!"
        />

        {/* Category filter */}
        <FilterRow label="Kind of story">
          <FilterChip selected={selectedCategory === null} onClick={() => setSelectedCategory(null)}>
            All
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
        {loading && <LoadingState rows={4} shape="card" label="Getting the stories ready" />}

        {/* Story cards */}
        {!loading && stories.length > 0 && (
          <ul className="space-y-3">
            {stories.map((story) => {
              const catMeta = getCatMeta(story.contextCategory);
              const isExpanded = expandedId === story.id;
              const answerShown = showAnswer.has(story.id);

              return (
                <Card key={story.id} as="li" pad="none" className="overflow-hidden">
                  {/* Card header — always visible */}
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => {
                      if (!isExpanded) logContentView('story', story.id);
                      setExpandedId(isExpanded ? null : story.id);
                    }}
                    className="w-full p-4 text-left active:bg-soft transition-colors flex items-start gap-3"
                  >
                    <span className="w-12 h-12 rounded-tile border-2 border-line bg-soft flex items-center justify-center text-2xl shrink-0" aria-hidden="true">
                      {story.emoji}
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="ui-chip">{catMeta.label}</span>
                        <span className="text-caption text-ink-muted capitalize">
                          {story.topicId.replace(/_/g, ' ')}
                        </span>
                        <FunStars level={story.funFactor} />
                      </span>
                      <span className="block font-display text-title text-ink">{story.title}</span>
                      {!isExpanded && (
                        <span className="block text-label text-ink-muted mt-1 line-clamp-2">{story.storyText}</span>
                      )}
                    </span>
                    <span className="mt-1"><OpenChevron open={isExpanded} /></span>
                  </button>

                  {/* Expanded content */}
                  {isExpanded && (
                    <div className="px-4 pb-4 space-y-3 animate-fade-in">
                      {/* Story text */}
                      <div className="bg-soft rounded-control p-4 border-2 border-line">
                        <p className="text-body text-ink">{story.storyText}</p>
                      </div>

                      <Note label="Maths connection" tone="plain" emoji="🔗">{story.mathConnection}</Note>

                      {/* Sparky's question */}
                      <div className="bg-soft rounded-control p-3 border-2 border-line">
                        <div className="flex items-start gap-2.5">
                          <div className="shrink-0"><Sparky mood="thinking" size={32} /></div>
                          <div className="flex-1 min-w-0">
                            <p className="text-caption text-ink-muted">Sparky&apos;s challenge</p>
                            <p className="text-label text-ink mt-0.5">{story.sparkyQuestion}</p>
                          </div>
                        </div>

                        {/* Think about it / show hint */}
                        <div className="mt-2 flex justify-end">
                          <button
                            type="button"
                            aria-expanded={answerShown}
                            onClick={(e) => { e.stopPropagation(); toggleAnswer(story.id); }}
                            className="min-h-[48px] text-label font-extrabold text-action bg-card border-2 border-line px-4 rounded-full hover:border-ink transition-colors"
                          >
                            {answerShown ? 'Hide hint' : <>Think about it... <span aria-hidden="true">🤔</span></>}
                          </button>
                        </div>

                        {answerShown && (
                          <div className="ui-hint mt-2 animate-fade-in" role="note">
                            <p className="text-label">
                              Try working it out! Re-read the story for the numbers you need.
                              {story.linkedConcepts.length > 0 && (
                                <span className="block mt-1">
                                  Related: {story.linkedConcepts.join(', ')}
                                </span>
                              )}
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Footer */}
                      <p className="text-caption text-ink-muted pt-1">
                        Grades {story.gradeRange[0]}–{story.gradeRange[story.gradeRange.length - 1]}
                      </p>
                    </div>
                  )}
                </Card>
              );
            })}
          </ul>
        )}

        {/* Empty state */}
        {!loading && stories.length === 0 && (
          selectedCategory ? (
            <EmptyState
              mood="thinking"
              title="No stories found for this category."
              action={{ label: 'Show all', onClick: () => setSelectedCategory(null) }}
            />
          ) : (
            <EmptyState
              mood="thinking"
              title="No stories for your grade yet"
              line="Your topics are ready for you!"
              action={{ label: 'Go to my topics', href: '/learn' }}
            />
          )
        )}
      </div>
    </div>
  );
}
