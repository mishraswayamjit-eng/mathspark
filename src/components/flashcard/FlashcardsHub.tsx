'use client';

import React from 'react';
import type { FlashcardDeck, FlashcardStats } from '@/types';
import { StreakProgress } from './StreakMilestone';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import TopicSticker from '@/components/ui/TopicSticker';
import Icon, { type IconName } from '@/components/ui/Icon';

// The flashcards hub, /flashcards (Notebook look). Layout only: the page
// fetches the decks and stats and passes them in, with one handler to open a
// deck in a mode. The developer story renders it with sample data.
//
//   Phone: one column: the numbers, Quick start, Game modes, By topic.
//   Tablet: two panes: the numbers, Quick start and Game modes on the left,
//     the topic decks on the right.
//   Laptop: the same, with the topic decks two to a row.
// Each topic deck is a notebook index card in its topic family's colour.

export const SPECIAL_DECK_IDS = ['due', 'quick', 'mental_math'];

// ── Mastery ring SVG ─────────────────────────────────────────────────────────

function MasteryRing({ mastered, total, size = 48 }: { mastered: number; total: number; size?: number }) {
  const pct = total > 0 ? mastered / total : 0;
  const r = (size - 8) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - pct);
  const ringClass = pct >= 0.7 ? 'text-success' : pct >= 0.3 ? 'text-star' : 'text-ink-muted';
  return (
    <svg width={size} height={size} className="flex-shrink-0" role="img" aria-label={`${Math.round(pct * 100)}% mastered`}>
      <circle cx={size / 2} cy={size / 2} r={size / 2 - 1} fill="var(--color-card)" stroke="currentColor" strokeWidth={2} className="text-ink" />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={5} className="text-line" />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        fill="none" stroke="currentColor" strokeWidth={5}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className={`transition-[stroke-dashoffset] duration-500 ${ringClass}`}
      />
      <text
        x={size / 2} y={size / 2}
        textAnchor="middle" dominantBaseline="central"
        fill="currentColor" fontSize={size * 0.27} fontWeight="900"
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

/** The indigo "go" square at the end of a deck card. */
function GoSquare() {
  return (
    <span
      className="shrink-0 w-11 h-11 rounded-tile bg-action text-card border-2 border-[color:var(--fill-outline)] shadow-hard-xs grid place-items-center [--icon-fill:transparent]"
      aria-hidden="true"
    >
      <Icon name="arrow-right" size={24} />
    </span>
  );
}

const SPECIAL_ICON: Record<string, IconName> = { due: 'clock', quick: 'speed-dial', mental_math: 'lightbulb' };

// ── Deck cards ───────────────────────────────────────────────────────────────

/** Due for review, Quick review, Mental maths: a plain card with a drawn icon and the due count. */
export const SpecialDeckCard = React.memo(function SpecialDeckCard({
  deck,
  onClick,
}: {
  deck: FlashcardDeck;
  onClick: () => void;
}) {
  return (
    <Card pad="none" className="hover:border-line-strong transition-colors">
      <button
        type="button"
        onClick={onClick}
        className="flex items-center gap-3 w-full min-h-[72px] px-4 py-3 rounded-card text-left active:scale-[0.98] transition-transform"
      >
        <span className="w-12 h-12 rounded-tile border-outline border-line-strong bg-soft grid place-items-center flex-shrink-0" aria-hidden="true">
          <Icon name={SPECIAL_ICON[deck.id] ?? 'cards'} size={30} tone="sparky" />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-display text-title text-ink truncate">{deck.name}</span>
          <span className="block text-label text-ink-muted">
            {deck.cardCount} card{deck.cardCount !== 1 ? 's' : ''}
          </span>
        </span>
        {deck.dueCount > 0 && (
          <span className="bg-star text-ink border-2 border-[color:var(--fill-outline)] text-caption font-extrabold px-2 py-0.5 rounded-full tabular-nums">
            {deck.dueCount}
          </span>
        )}
        <GoSquare />
      </button>
    </Card>
  );
});

/** A topic's deck: an index card in its family colour (ink outline, topic shadow, sticker). */
export const TopicDeckCard = React.memo(function TopicDeckCard({
  deck,
  onClick,
  onQuiz,
}: {
  deck: FlashcardDeck;
  onClick: () => void;
  onQuiz?: () => void;
}) {
  return (
    <Card pad="none" topic={deck.id} as="li" className="overflow-visible">
      <button
        type="button"
        onClick={onClick}
        className="flex items-center gap-3 w-full min-h-[72px] px-4 pt-4 pb-3 rounded-t-card text-left active:scale-[0.98] transition-transform"
      >
        <TopicSticker topic={deck.id} size="sm" />
        <span className="flex-1 min-w-0">
          <span className="block font-display text-title text-ink leading-snug [overflow-wrap:anywhere]">{deck.name}</span>
          <span className="block text-label text-ink-muted">
            {deck.cardCount} card{deck.cardCount !== 1 ? 's' : ''}
            {deck.dueCount > 0 && <span className="ml-1 font-bold text-hint-ink">· {deck.dueCount} due</span>}
          </span>
        </span>
        <MasteryRing mastered={deck.mastered} total={deck.total} />
      </button>
      {/* The ruled line of an index card, the power bar and the quiz */}
      <div className="flex items-center gap-3 px-4 pb-4 pt-3 border-t-2 border-[color:var(--index-card-rule-soft)]">
        <div className="flex-1 min-w-0">
          {deck.boxDistribution && <PowerBar distribution={deck.boxDistribution} total={deck.total} />}
        </div>
        {onQuiz && deck.cardCount >= 4 && (
          <Button variant="secondary" icon="target" onClick={onQuiz} className="shrink-0" aria-label={`Quiz on ${deck.name}`}>
            Quiz
          </Button>
        )}
      </div>
    </Card>
  );
});

// One number in the stats strip.
function Stat({ value, label, tone = 'text-ink' }: { value: React.ReactNode; label: string; tone?: string }) {
  return (
    <div className="text-center flex-1 min-w-0 px-1">
      <p className={`font-display text-title tab:text-heading tabular-nums inline-flex items-center gap-1 ${tone}`}>{value}</p>
      <p className="text-caption font-bold text-ink-muted">{label}</p>
    </div>
  );
}

// ── The hub ──────────────────────────────────────────────────────────────────

export interface FlashcardsHubProps {
  decks: FlashcardDeck[];
  stats: FlashcardStats | null;
  loading: boolean;
  fetchError: boolean;
  /** Opens a deck in a mode (classic, quiz, speed, match, warmup). */
  onOpen: (deckId: string, mode?: string) => void;
  onRetry: () => void;
}

export default function FlashcardsHub({ decks, stats, loading, fetchError, onOpen, onRetry }: FlashcardsHubProps) {
  const specialDecks = decks.filter((d) => SPECIAL_DECK_IDS.includes(d.id));
  const topicDecks = decks.filter((d) => !SPECIAL_DECK_IDS.includes(d.id));

  if (loading) {
    return (
      <Panes
        main={<LoadingState rows={4} shape="card" label="Getting your cards ready" />}
        side={<LoadingState rows={4} label="Getting your cards ready" />}
        lap="minmax(0,440px) minmax(0,1fr)"
      />
    );
  }

  if (fetchError) {
    return (
      <div className="max-w-[560px]">
        <EmptyState
          title="Could not load flashcards."
          line="Check your connection."
          action={{ label: 'Retry', onClick: onRetry }}
        />
      </div>
    );
  }

  if (decks.length === 0) {
    return (
      <div className="max-w-[560px]">
        <EmptyState
          icon="cards"
          title="No flashcards yet"
          line="No flashcards available for your grade yet."
          action={{ label: 'Go to Practise', href: '/practice' }}
        />
      </div>
    );
  }

  const main = (
    <div className="grid gap-6">
      {/* ── Stats bar ───────────────────────────────────────────────────── */}
      {stats && (
        <section className="grid gap-3" aria-label="Your cards">
          <Card pop pad="none" className="flex items-center px-2 py-3 divide-x-2 divide-line">
            <Stat value={stats.totalCards} label="Total" />
            <Stat value={stats.totalSeen} label="Seen" />
            <Stat value={stats.totalMastered} label="Mastered" tone="text-success" />
            <Stat
              value={stats.studyStreak > 0 ? <><Icon name="streak" size={22} tone="star" />{stats.studyStreak}</> : '—'}
              label="Streak"
            />
          </Card>

          {/* Daily new card counter */}
          <Card pad="none" className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="text-label font-bold text-ink-muted">New cards today</span>
            <div className="flex items-center gap-2">
              <div className="flex gap-1" aria-hidden="true">
                {Array.from({ length: stats.maxNewPerDay }).map((_, i) => (
                  <span
                    key={i}
                    className={`w-3 h-3 rounded-full border-2 ${i < stats.newCardsToday ? 'bg-action border-[color:var(--fill-outline)]' : 'bg-card border-line'}`}
                  />
                ))}
              </div>
              <span className="text-label font-extrabold text-ink tabular-nums">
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
            <div className="flex items-center justify-center gap-2 bg-hint border-outline border-line-strong rounded-control px-3 py-2">
              <Icon name="streak" size={22} tone="star" />
              <span className="text-label font-extrabold text-ink">{stats.streakMultiplier}x XP multiplier active</span>
            </div>
          )}
        </section>
      )}

      {/* ── Special decks ───────────────────────────────────────────────── */}
      {specialDecks.length > 0 && (
        <section className="grid gap-3">
          <SectionTitle>Quick start</SectionTitle>
          {specialDecks.map((d) => (
            <SpecialDeckCard key={d.id} deck={d} onClick={() => onOpen(d.id)} />
          ))}
        </section>
      )}

      {/* ── Game modes ─────────────────────────────────────────────────── */}
      {/* Voice Recall is not ready yet, so it is not listed. */}
      <section className="grid gap-3">
        <SectionTitle>Game modes</SectionTitle>
        <ListRow
          onClick={() => onOpen('quick', 'quiz')}
          icon="target"
          title="Quiz Blitz"
          sub="MCQ · Combos · 12s per card"
          status={{ label: 'Go', tone: 'action' }}
        />
        <ListRow
          onClick={() => onOpen('quick', 'speed')}
          icon="speed-dial"
          title="Speed Round"
          sub="60 seconds · Answer as many as you can!"
          status={{ label: '60s' }}
        />
        <ListRow
          onClick={() => onOpen('quick', 'match')}
          icon="puzzle"
          title="Tap Match"
          sub="Match fronts to backs · Memory game"
          status={{ label: 'New', tone: 'strong' }}
        />
        <ListRow
          onClick={() => onOpen('warmup', 'warmup')}
          icon="sparkle"
          title="Pre-Exam Warm-Up"
          sub="Breathe · Formulas · Confidence boost"
          status={{ label: 'Zen' }}
        />
      </section>
    </div>
  );

  const side = topicDecks.length > 0 ? (
    <section className="grid gap-3">
      <SectionTitle aside={`${topicDecks.length} deck${topicDecks.length !== 1 ? 's' : ''}`}>By topic</SectionTitle>
      <ul className="grid gap-4 lap:grid-cols-2">
        {topicDecks.map((d) => (
          <TopicDeckCard
            key={d.id}
            deck={d}
            onClick={() => onOpen(d.id)}
            onQuiz={() => onOpen(d.id, 'quiz')}
          />
        ))}
      </ul>
    </section>
  ) : null;

  return <Panes main={main} side={side} lap="minmax(0,440px) minmax(0,1fr)" />;
}
