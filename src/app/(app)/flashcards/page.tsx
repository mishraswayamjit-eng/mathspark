'use client';

import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { useRouter } from 'next/navigation';
import { StreakProgress } from '@/components/flashcard/StreakMilestone';
import type { FlashcardDeck, FlashcardStats } from '@/types';
import { FlashcardsBodySkeleton } from './FlashcardsSkeleton';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';

// ── Mastery ring SVG ─────────────────────────────────────────────────────────

function MasteryRing({ mastered, total, size = 40 }: { mastered: number; total: number; size?: number }) {
  const pct = total > 0 ? mastered / total : 0;
  const r = (size - 6) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - pct);
  const ringClass = pct >= 0.7 ? 'text-success' : pct >= 0.3 ? 'text-star' : 'text-ink-muted';
  return (
    <svg width={size} height={size} className="flex-shrink-0" role="img" aria-label={`${Math.round(pct * 100)}% mastered`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={4} className="text-line" />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke="currentColor" strokeWidth={4}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className={`transition-[stroke-dashoffset] duration-700 ${ringClass}`}
      />
      <text
        x={size / 2} y={size / 2}
        textAnchor="middle" dominantBaseline="central"
        fill="currentColor" fontSize={size * 0.28} fontWeight="bold"
        className="text-ink"
      >
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
}

// ── Power bar (mini stacked box distribution) ────────────────────────────────

// One colour per power level (New … Master), from the role tokens.
const BOX_FILL = ['bg-ink-muted', 'bg-hint-ink', 'bg-action', 'bg-strong', 'bg-action-dark', 'bg-success'];

function PowerBar({ distribution, total }: { distribution: number[]; total: number }) {
  if (total === 0) return null;
  return (
    <div className="ui-meter w-full flex h-3" aria-hidden="true">
      {distribution.map((count, i) => {
        if (count === 0) return null;
        return (
          <div
            key={i}
            className={`h-full transition-[width] duration-500 ${BOX_FILL[i] ?? 'bg-ink-muted'}`}
            style={{ width: `${(count / total) * 100}%` }}
          />
        );
      })}
    </div>
  );
}

// ── Deck card ────────────────────────────────────────────────────────────────

const DeckCard = React.memo(function DeckCard({
  deck, onClick, onQuiz,
}: {
  deck: FlashcardDeck;
  onClick: () => void;
  onQuiz?: () => void;
}) {
  const isSpecial = ['due', 'quick', 'mental_math'].includes(deck.id);
  const emoji = deck.id === 'due' ? '🔥' : deck.id === 'quick' ? '⚡' : deck.id === 'mental_math' ? '🧠' : '📁';
  return (
    <Card pad="none" className="px-4 py-3">
      <button
        type="button"
        onClick={onClick}
        className="flex items-center gap-3 w-full min-h-[48px] rounded-tile active:scale-[0.98] transition-transform"
      >
        <span className="w-12 h-12 rounded-tile border-2 border-line bg-soft text-2xl flex items-center justify-center flex-shrink-0" aria-hidden="true">{emoji}</span>
        <div className="flex-1 text-left min-w-0">
          <p className="font-display text-title text-ink truncate">{deck.name}</p>
          <p className="text-label text-ink-muted">
            {deck.cardCount} card{deck.cardCount !== 1 ? 's' : ''}
            {deck.dueCount > 0 && !isSpecial && (
              <span className="ml-1 text-hint-ink">· {deck.dueCount} due</span>
            )}
          </p>
        </div>
        {!isSpecial && (
          <MasteryRing mastered={deck.mastered} total={deck.total} />
        )}
        {isSpecial && deck.dueCount > 0 && (
          <span className="bg-star text-ink border-2 border-ink text-caption font-extrabold px-2 py-0.5 rounded-full tabular-nums">
            {deck.dueCount}
          </span>
        )}
      </button>
      {/* Power distribution bar + quiz button for topic decks */}
      {!isSpecial && (
        <div className="flex items-center gap-3 mt-2">
          <div className="flex-1">
            {deck.boxDistribution && (
              <PowerBar distribution={deck.boxDistribution} total={deck.total} />
            )}
          </div>
          {onQuiz && deck.cardCount >= 4 && (
            <Button variant="secondary" onClick={onQuiz} className="shrink-0" aria-label={`Quiz on ${deck.name}`}>
              <span aria-hidden="true">⚡</span>Quiz
            </Button>
          )}
        </div>
      )}
    </Card>
  );
});

// One number in the stats strip.
function Stat({ value, label, tone = 'text-ink' }: { value: React.ReactNode; label: string; tone?: string }) {
  return (
    <div className="text-center flex-1">
      <p className={`font-display text-title tabular-nums ${tone}`}>{value}</p>
      <p className="text-caption text-ink-muted">{label}</p>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function FlashcardsPage() {
  const router = useRouter();
  const [decks, setDecks] = useState<FlashcardDeck[]>([]);
  const [stats, setStats] = useState<FlashcardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  // The child's grade comes from the student the app shell loaded; the grade
  // stored on the device is only a fallback (it can be missing or another child's).
  const { student } = useStudent();
  const shellGradeRef = useRef<number | null>(null);
  shellGradeRef.current = student && student.grade >= 2 && student.grade <= 9 ? student.grade : null;

  useEffect(() => {
    const sid = localStorage.getItem('mathspark_student_id');
    const grade = shellGradeRef.current !== null
      ? String(shellGradeRef.current)
      : (localStorage.getItem('mathspark_student_grade') || '4');
    if (!sid) { router.replace('/start'); return; }

    fetch(`/api/flashcards?grade=${grade}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        setDecks(data.decks ?? []);
        setStats(data.stats ?? null);
        // Cache due count for BottomNav badge
        const dueDeck = (data.decks ?? []).find((d: FlashcardDeck) => d.id === 'due');
        if (dueDeck) {
          try { localStorage.setItem('mathspark_cards_due', String(dueDeck.dueCount)); } catch {}
        }
      })
      .catch((err) => { logError('[fetch]', err); setFetchError(true); })
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const specialDecks = useMemo(
    () => decks.filter((d) => ['due', 'quick', 'mental_math'].includes(d.id)),
    [decks],
  );
  const topicDecks = useMemo(
    () => decks.filter((d) => !['due', 'quick', 'mental_math'].includes(d.id)),
    [decks],
  );

  const openDeck = useCallback((deckId: string, mode: string = 'classic') => {
    router.push(`/flashcards/session?deck=${deckId}&mode=${mode}`);
  }, [router]);

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader
        title="Sparky's Cards"
        onBack={() => (window.history.length > 1 ? router.back() : router.push('/practice'))}
      />

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-6">
        {/* ── Stats bar ───────────────────────────────────────────────────── */}
        {stats && !loading && (
          <div className="space-y-3">
            <Card pop pad="none" className="flex items-center px-2 py-3 divide-x-2 divide-line">
              <Stat value={stats.totalCards} label="Total" />
              <Stat value={stats.totalSeen} label="Seen" />
              <Stat value={stats.totalMastered} label="Mastered" tone="text-success" />
              <Stat value={stats.studyStreak > 0 ? `🔥${stats.studyStreak}` : '—'} label="Streak" />
            </Card>

            {/* Daily new card counter */}
            <Card pad="none" className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="text-label text-ink-muted">New cards today</span>
              <div className="flex items-center gap-2">
                <div className="flex gap-0.5" aria-hidden="true">
                  {Array.from({ length: stats.maxNewPerDay }).map((_, i) => (
                    <div
                      key={i}
                      className={`w-3 h-1.5 rounded-full transition-[background-color] ${
                        i < stats.newCardsToday ? 'bg-action' : 'bg-line'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-caption text-ink-muted tabular-nums">
                  {stats.newCardsToday}/{stats.maxNewPerDay}
                </span>
              </div>
            </Card>

            {/* Streak progress toward next milestone */}
            {stats.studyStreak > 0 && stats.milestoneProgress && (
              <StreakProgress
                streak={stats.studyStreak}
                nextMilestone={stats.milestoneProgress.nextMilestone}
                progress={stats.milestoneProgress.progress}
              />
            )}

            {/* Streak multiplier badge */}
            {stats.streakMultiplier > 1 && (
              <div className="flex items-center justify-center gap-1.5 bg-star border-2 border-ink rounded-control px-3 py-2">
                <span className="text-label" aria-hidden="true">🔥</span>
                <span className="text-label font-extrabold text-ink">
                  {stats.streakMultiplier}x XP multiplier active
                </span>
              </div>
            )}
          </div>
        )}

        {/* ── Loading skeleton ────────────────────────────────────────────── */}
        {loading && (
          <div className="space-y-6" role="status" aria-live="polite">
            <span className="sr-only">Getting your cards ready</span>
            <FlashcardsBodySkeleton />
          </div>
        )}

        {/* ── Special decks ───────────────────────────────────────────────── */}
        {!loading && specialDecks.length > 0 && (
          <section className="space-y-3">
            <SectionTitle>Quick Start</SectionTitle>
            {specialDecks.map((d) => (
              <DeckCard key={d.id} deck={d} onClick={() => openDeck(d.id)} />
            ))}
          </section>
        )}

        {/* ── Game Modes ───────────────────────────────────────────────────── */}
        {/* Voice Recall is not ready yet, so it is not listed (it used to sit here greyed out). */}
        {!loading && decks.length > 0 && (
          <section className="space-y-3">
            <SectionTitle>Game Modes</SectionTitle>
            <ListRow
              onClick={() => openDeck('quick', 'quiz')}
              emoji="⚡"
              title="Quiz Blitz"
              sub="MCQ · Combos · 12s per card"
              status={{ label: 'Go', tone: 'action' }}
            />
            <ListRow
              onClick={() => openDeck('quick', 'speed')}
              emoji="🔥"
              title="Speed Round"
              sub="60 seconds · Answer as many as you can!"
              status={{ label: '60s' }}
            />
            <ListRow
              onClick={() => openDeck('quick', 'match')}
              emoji="🧩"
              title="Tap Match"
              sub="Match fronts to backs · Memory game"
              status={{ label: 'New', tone: 'strong' }}
            />
            <ListRow
              onClick={() => openDeck('warmup', 'warmup')}
              emoji="🧘"
              title="Pre-Exam Warm-Up"
              sub="Breathe · Formulas · Confidence boost"
              status={{ label: 'Zen' }}
            />
          </section>
        )}

        {/* ── Topic decks ─────────────────────────────────────────────────── */}
        {!loading && topicDecks.length > 0 && (
          <section className="space-y-3">
            <SectionTitle>By Topic</SectionTitle>
            {topicDecks.map((d) => (
              <DeckCard
                key={d.id}
                deck={d}
                onClick={() => openDeck(d.id)}
                onQuiz={() => openDeck(d.id, 'quiz')}
              />
            ))}
          </section>
        )}

        {/* ── Could not load ──────────────────────────────────────────────── */}
        {!loading && fetchError && (
          <EmptyState
            title="Could not load flashcards."
            line="Check your connection."
            action={{ label: 'Retry', onClick: () => window.location.reload() }}
          />
        )}

        {/* ── Empty state ─────────────────────────────────────────────────── */}
        {!loading && !fetchError && decks.length === 0 && (
          <EmptyState
            title="No flashcards yet"
            line="No flashcards available for your grade yet."
            action={{ label: 'Go to Practise', href: '/practice' }}
          />
        )}
      </div>
    </div>
  );
}
