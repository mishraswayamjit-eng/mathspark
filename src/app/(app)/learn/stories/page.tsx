'use client';

import { useEffect, useState } from 'react';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { CardGrid, ExpandCard, FilterChip, FilterRow, InfoBox, LearnSubPage, SparkyIntro, TryNext } from '@/components/lesson/learnParts';
import { subjectLook } from '@/components/lesson/learnLooks';
import Highlight from '@/components/ui/Highlight';
import Note from '@/components/ui/Note';
import TopicSticker from '@/components/ui/TopicSticker';
import Icon, { type IconName } from '@/components/ui/Icon';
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

const CATEGORY_META: Record<string, { icon: IconName; label: string }> = {
  sports:     { icon: 'trophy', label: 'Sports' },
  space:      { icon: 'rocket', label: 'Space' },
  nature:     { icon: 'sparkle', label: 'Nature' },
  food:       { icon: 'fractions', label: 'Food' },
  money:      { icon: 'percentage', label: 'Money' },
  games:      { icon: 'puzzle', label: 'Games' },
  geography:  { icon: 'measure', label: 'Geography' },
  technology: { icon: 'settings', label: 'Technology' },
  history:    { icon: 'book', label: 'History' },
  culture:    { icon: 'star', label: 'Culture' },
  education:  { icon: 'learn', label: 'Education' },
};

function getCatMeta(cat: string): { icon: IconName; label: string } {
  return CATEGORY_META[cat] ?? { icon: 'book', label: cat };
}

// ── Fun factor stars ──────────────────────────────────────────────────────────

function FunStars({ level }: { level: number }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`Fun: ${level} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden="true" className={`text-label leading-none ${i <= level ? 'text-star' : 'text-ink-muted/40'}`}>★</span>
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
    <LearnSubPage
      title="Maths stories"
      subtitle={<>{stories.length} stories &middot; Maths in the real world!</>}
      backHref="/learn"
      backLabel="Back"
      intro={
        <SparkyIntro
          title="Did you know maths is everywhere?"
          line="Cricket, rockets, pizza, money — every story ends with a Sparky challenge!"
        />
      }
      side={
        <TryNext
          items={[
            { href: '/learn/concept-map', icon: 'search', title: 'Concept map', sub: 'How the ideas join up' },
            { href: '/learn/examples', icon: 'play', title: 'Sparky explains', sub: 'Worked examples' },
          ]}
        />
      }
    >
      {/* Category filter */}
      <FilterRow label="Kind of story">
        <FilterChip selected={selectedCategory === null} onClick={() => setSelectedCategory(null)}>
          All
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
      {loading && <LoadingState rows={4} shape="card" label="Getting the stories ready" />}

      {/* Story cards */}
      {!loading && stories.length > 0 && (
        <CardGrid>
          {stories.map((story) => {
            const catMeta = getCatMeta(story.contextCategory);
            const isExpanded = expandedId === story.id;
            const answerShown = showAnswer.has(story.id);
            const look = subjectLook(story.topicId);

            return (
              <ExpandCard
                key={story.id}
                open={isExpanded}
                onToggle={() => {
                  if (!isExpanded) logContentView('story', story.id);
                  setExpandedId(isExpanded ? null : story.id);
                }}
                lead={<TopicSticker family={look.family} icon={look.icon} size="sm" />}
                meta={
                  <>
                    <span className="ui-chip">{catMeta.label}</span>
                    <span className="text-caption text-ink-muted capitalize">
                      {story.topicId.replace(/_/g, ' ')}
                    </span>
                    <FunStars level={story.funFactor} />
                  </>
                }
                title={story.title}
                sub={story.storyText}
              >
                {/* Story text: a reading measure on the page */}
                <p className="text-body text-ink leading-relaxed">{story.storyText}</p>

                <InfoBox label="Maths connection" tone="plain" icon="lightbulb">
                  <Highlight wrap>{story.mathConnection}</Highlight>
                </InfoBox>

                {/* Sparky's question */}
                <div className="space-y-2">
                  <Note sparky="thinking" sparkySize={48} title="Sparky's challenge" under="var(--color-card)">
                    {story.sparkyQuestion}
                  </Note>

                  {/* Think about it / show hint */}
                  <div className="flex justify-end">
                    <button
                      type="button"
                      aria-expanded={answerShown}
                      onClick={(e) => { e.stopPropagation(); toggleAnswer(story.id); }}
                      className="min-h-[48px] inline-flex items-center gap-1.5 text-label font-extrabold text-action bg-[color:var(--pill-surface)] border-2 border-[color:var(--card-line)] px-4 rounded-full hover:border-[color:var(--card-line-strong)] transition-colors [--icon-fill:transparent]"
                    >
                      {answerShown ? 'Hide hint' : <>Think about it... <Icon name="hint" size={20} /></>}
                    </button>
                  </div>

                  {answerShown && (
                    <div className="ui-hint animate-fade-in" role="note">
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
              </ExpandCard>
            );
          })}
        </CardGrid>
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
    </LearnSubPage>
  );
}
