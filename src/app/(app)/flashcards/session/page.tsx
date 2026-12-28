'use client';

import { Suspense, useEffect, useState, useCallback, useRef } from 'react';
import { logError } from '@/lib/logger';
import { useRouter, useSearchParams } from 'next/navigation';
import { useStudent } from '@/components/shell/StudentProvider';
import FlashCardComponent from '@/components/flashcard/FlashCard';
import ProgressDots from '@/components/flashcard/ProgressDots';
import Confetti from '@/components/Confetti';
import Sparky from '@/components/Sparky';
import QuizBlitzSession from '@/components/flashcard/QuizBlitzSession';
import SpeedRoundSession from '@/components/flashcard/SpeedRoundSession';
import TapMatchSession from '@/components/flashcard/TapMatchSession';
import WarmUpSession from '@/components/flashcard/WarmUpSession';
import VoiceRecallSession from '@/components/flashcard/VoiceRecallSession';
import { XPPopup, StreakMilestoneCelebration } from '@/components/flashcard/StreakMilestone';
import { useSounds } from '@/hooks/useSounds';
import { useConceptSuggestions } from '@/hooks/useConceptSuggestions';
import WhatsNextSheet from '@/components/WhatsNextSheet';
import type { FlashCard } from '@/types';
import type { StreakMilestone } from '@/lib/flashcardXP';
import type { WhatsNextSuggestion } from '@/lib/whatsNext';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { StatusPill } from '@/components/ui/ListRow';
import type { RowTone } from '@/components/ui/ListRow';

// ── Types ────────────────────────────────────────────────────────────────────

interface CardWithProgress extends FlashCard {
  leitnerBox: number;
  timesSeen: number;
  timesCorrect: number;
  streakOnCard: number;
}

interface BoxTransition {
  cardId: string;
  cardFront: string;
  oldBox: number;
  newBox: number;
  leveledUp: boolean;
  reachedMastery: boolean;
}

type SessionPhase = 'loading' | 'reviewing' | 'complete';

const BOX_NAMES = ['New', 'Rookie', 'Rising', 'Strong', 'Expert', 'Master'];
// One colour per power level, from the role tokens.
const BOX_TONES: RowTone[] = ['neutral', 'hint', 'action', 'strong', 'action', 'success'];
const BOX_TEXT = ['text-ink-muted', 'text-hint-ink', 'text-action', 'text-strong', 'text-action-dark', 'text-success'];
const BOX_FILL = ['bg-ink-muted', 'bg-hint-ink', 'bg-action', 'bg-strong', 'bg-action-dark', 'bg-success'];

// What shows while the deck is on its way.
function SessionLoading({ label }: { label: string }) {
  return (
    <div className="min-h-screen bg-paper">
      <PageHeader title="Sparky's Cards" backHref="/flashcards" />
      <div className="max-w-lg mx-auto px-4 pt-4">
        <LoadingState rows={2} shape="card" label={label} />
      </div>
    </div>
  );
}

// ── Power-Up Toast ──────────────────────────────────────────────────────────

function PowerUpToast({
  show,
  newBox,
  isMastery,
}: {
  show: boolean;
  newBox: number;
  isMastery: boolean;
}) {
  if (!show) return null;
  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[60] animate-slide-down" role="status">
      <div
        className={`flex items-center gap-2 px-4 py-2.5 rounded-control shadow-hard-sm border-2 border-ink ${
          isMastery ? 'bg-success' : 'bg-ink'
        }`}
      >
        <span className="text-title animate-sparky-bounce" aria-hidden="true">
          {isMastery ? '🏅' : '⚡'}
        </span>
        <div>
          <p className="text-white text-label font-extrabold">
            {isMastery ? 'Mastered!' : 'Power Up!'}
          </p>
          <p className="text-white text-caption">
            {isMastery ? 'Card reached Master level!' : `→ ${BOX_NAMES[newBox]}`}
          </p>
        </div>
      </div>
    </div>
  );
}

// ── Session Complete Overlay ────────────────────────────────────────────────

function SessionComplete({
  cardsReviewed,
  cardsCorrect,
  duration,
  transitions,
  sessionXP,
  onDone,
  onRestart,
  suggestions,
}: {
  cardsReviewed: number;
  cardsCorrect: number;
  duration: number;
  transitions: BoxTransition[];
  sessionXP: { total: number; base: number; streakMultiplier: number; streakBonus: number; milestoneBonus: number } | null;
  onDone: () => void;
  onRestart: () => void;
  suggestions?: WhatsNextSuggestion[];
}) {
  const pct = cardsReviewed > 0 ? Math.round((cardsCorrect / cardsReviewed) * 100) : 0;
  const mins = Math.floor(duration / 60);
  const secs = duration % 60;

  const promoted = transitions.filter((t) => t.leveledUp);
  const mastered = transitions.filter((t) => t.reachedMastery);
  const reset = transitions.filter((t) => t.newBox < t.oldBox && t.oldBox > 0);
  const hasMilestone = mastered.length > 0;

  return (
    <div className="fixed inset-0 z-50 bg-paper flex flex-col items-center justify-center px-6 animate-fade-in overflow-y-auto">
      {hasMilestone && <Confetti />}

      {/* Sparky */}
      <div className="mb-3">
        <div className={hasMilestone ? 'animate-sparky-dance' : 'animate-sparky-bounce'}>
          <Sparky mood={pct >= 70 ? 'celebrating' : pct >= 40 ? 'happy' : 'encouraging'} size={80} />
        </div>
      </div>

      <h1 className="text-display text-ink mb-1">
        {hasMilestone
          ? 'Cards Mastered!'
          : pct >= 80
          ? 'Amazing Review!'
          : pct >= 50
          ? 'Great Practice!'
          : 'Keep Going!'}
      </h1>
      <p className="text-label text-ink-muted mb-6">
        {hasMilestone
          ? `${mastered.length} card${mastered.length > 1 ? 's' : ''} reached Master level!`
          : pct >= 80
          ? "You're really mastering these concepts!"
          : pct >= 50
          ? 'Nice progress — keep reviewing!'
          : "Practice makes perfect — you'll get there!"}
      </p>

      {/* XP earned banner */}
      {sessionXP && sessionXP.total > 0 && (
        <div className="w-full max-w-xs mb-4 animate-pop-in">
          <div className="bg-star border-2 border-ink rounded-card px-4 py-3 text-center">
            <p className="font-display text-display text-ink tabular-nums">+{sessionXP.total} XP</p>
            <div className="flex items-center justify-center gap-2 mt-1 flex-wrap">
              <span className="text-caption text-ink">Base: {sessionXP.base}</span>
              {sessionXP.streakBonus > 0 && (
                <span className="text-caption text-ink">
                  Streak {sessionXP.streakMultiplier}x: +{sessionXP.streakBonus}
                </span>
              )}
              {sessionXP.milestoneBonus > 0 && (
                <span className="text-caption text-ink">
                  Milestone: +{sessionXP.milestoneBonus}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-3 w-full max-w-xs mb-5">
        <Card pad="sm" className="text-center">
          <p className="font-display text-heading text-ink tabular-nums">{cardsReviewed}</p>
          <p className="text-caption text-ink-muted mt-0.5">Cards</p>
        </Card>
        <Card pad="sm" className="text-center">
          <p className="font-display text-heading text-success tabular-nums">{pct}%</p>
          <p className="text-caption text-ink-muted mt-0.5">Got It</p>
        </Card>
        <Card pad="sm" className="text-center">
          <p className="font-display text-heading text-ink tabular-nums">
            {mins > 0 ? `${mins}m` : `${secs}s`}
          </p>
          <p className="text-caption text-ink-muted mt-0.5">Time</p>
        </Card>
      </div>

      {/* Box transitions report */}
      {(promoted.length > 0 || reset.length > 0) && (
        <div className="w-full max-w-xs mb-5 space-y-2">
          {promoted.length > 0 && (
            <div className="bg-success-soft border-2 border-success rounded-control px-3 py-2.5">
              <p className="text-label text-success mb-1.5">
                ⬆️ {promoted.length} card{promoted.length > 1 ? 's' : ''} leveled up
              </p>
              {promoted.slice(0, 5).map((t) => (
                <div key={t.cardId} className="flex items-center gap-2 py-0.5">
                  <span className="text-caption text-ink truncate flex-1">{t.cardFront}</span>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <StatusPill label={BOX_NAMES[t.oldBox] ?? BOX_NAMES[0]} tone={BOX_TONES[t.oldBox] ?? 'neutral'} />
                    <span className="text-ink-muted text-caption" aria-hidden="true">→</span>
                    <StatusPill label={BOX_NAMES[t.newBox] ?? BOX_NAMES[0]} tone={BOX_TONES[t.newBox] ?? 'neutral'} />
                  </div>
                </div>
              ))}
              {promoted.length > 5 && (
                <p className="text-caption text-ink-muted mt-1">
                  +{promoted.length - 5} more
                </p>
              )}
            </div>
          )}

          {reset.length > 0 && (
            <div className="bg-hint border-2 border-dashed border-hint-ink rounded-control px-3 py-2.5">
              <p className="text-label text-hint-ink mb-1">
                🔄 {reset.length} card{reset.length > 1 ? 's' : ''} need more practice
              </p>
              <p className="text-caption text-hint-ink">
                These reset to Rookie — you&apos;ll see them again soon!
              </p>
            </div>
          )}
        </div>
      )}

      {/* Action buttons */}
      <div className="w-full max-w-xs space-y-3 pb-8">
        <Button full onClick={onRestart}>Review Again</Button>
        {suggestions && suggestions.length > 0 ? (
          <WhatsNextSheet suggestions={suggestions} />
        ) : (
          <Button full variant="secondary" onClick={onDone}>Done</Button>
        )}
      </div>
    </div>
  );
}

// ── Main Session Page ────────────────────────────────────────────────────────

export default function FlashcardSessionPage() {
  return (
    <Suspense
      fallback={<SessionLoading label="Getting your cards ready" />}
    >
      <FlashcardSessionInner />
    </Suspense>
  );
}

function FlashcardSessionInner() {
  const searchParams = useSearchParams();
  const deckId = searchParams.get('deck') ?? 'quick';
  const mode = searchParams.get('mode') ?? 'classic';
  const gradeParam = searchParams.get('grade'); // from concept-map deep links
  const conceptId = searchParams.get('from') === 'concept' ? searchParams.get('conceptId') : null;

  // ── Quiz Blitz Mode ────────────────────────────────────────────────────────
  if (mode === 'quiz') {
    return <QuizBlitzSession deckId={deckId} conceptId={conceptId} />;
  }

  // ── Speed Round Mode ──────────────────────────────────────────────────────
  if (mode === 'speed') {
    return <SpeedRoundSession deckId={deckId} conceptId={conceptId} />;
  }

  // ── Tap Match Mode ────────────────────────────────────────────────────────
  if (mode === 'match') {
    return <TapMatchSession deckId={deckId} conceptId={conceptId} />;
  }

  // ── Pre-Exam Warm-Up Mode ─────────────────────────────────────────────────
  if (mode === 'warmup') {
    return <WarmUpSession deckId={deckId} conceptId={conceptId} />;
  }

  // ── Voice Recall Mode ───────────────────────────────────────────────────────
  if (mode === 'voice') {
    return <VoiceRecallSession deckId={deckId} conceptId={conceptId} />;
  }

  // ── Classic Flip Mode (below) ──────────────────────────────────────────────
  return <ClassicFlipSession deckId={deckId} gradeOverride={gradeParam} conceptId={conceptId} />;
}

// ── Classic Flip Session Component ───────────────────────────────────────────

function ClassicFlipSession({ deckId, gradeOverride, conceptId }: { deckId: string; gradeOverride?: string | null; conceptId?: string | null }) {
  const router = useRouter();
  const { playCorrect, playWrong, playLevelUp, playMastery } = useSounds();

  const [phase, setPhase] = useState<SessionPhase>('loading');
  const [cards, setCards] = useState<CardWithProgress[]>([]);
  const [deckName, setDeckName] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [completed, setCompleted] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [startTime] = useState(() => Date.now());
  const sessionSavedRef = useRef(false);
  // The child's grade comes from the student the app shell loaded; the grade
  // stored on the device is only a fallback (it can be missing or another child's).
  const { student } = useStudent();
  const shellGradeRef = useRef<number | null>(null);
  shellGradeRef.current = student && student.grade >= 2 && student.grade <= 9 ? student.grade : null;

  // Celebration state
  const [transitions, setTransitions] = useState<BoxTransition[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [toastBox, setToastBox] = useState(0);
  const [toastIsMastery, setToastIsMastery] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [sessionStreak, setSessionStreak] = useState(0);

  // XP tracking
  const [accumulatedXP, setAccumulatedXP] = useState(0);
  const [lastXP, setLastXP] = useState(0);
  const [xpTrigger, setXpTrigger] = useState(0);
  // Streak milestone bonus the server paid when the session was saved (card
  // XP is what the server credited card by card: accumulatedXP).
  const [milestoneXP, setMilestoneXP] = useState(0);
  // The card already answered: a second tap (the last card stays on screen
  // for a moment) is ignored.
  const answeredIndexRef = useRef(-1);
  const [streakMilestone, setStreakMilestone] = useState<StreakMilestone | null>(null);

  // Concept journey suggestions (pre-fetched, computed on complete)
  const sessionAccuracy = completed > 0 ? Math.round((correctCount / completed) * 100) : 0;
  const whatsNextSuggestions = useConceptSuggestions(
    conceptId ?? null, 'flashcards', phase === 'complete', sessionAccuracy,
  );

  // ── Load deck ──────────────────────────────────────────────────────────────

  useEffect(() => {
    const sid = localStorage.getItem('mathspark_student_id');
    // No grade known yet: none is sent, and the server uses the child's own.
    const grade = gradeOverride
      || (shellGradeRef.current !== null ? String(shellGradeRef.current) : '');
    if (!sid) {
      router.replace('/start');
      return;
    }

    fetch(`/api/flashcards/deck?grade=${encodeURIComponent(grade)}&deck=${encodeURIComponent(deckId)}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        if (data.cards && data.cards.length > 0) {
          setCards(data.cards);
          setDeckName(data.deckName ?? 'Flashcards');
          setPhase('reviewing');
        } else {
          setDeckName(data.deckName ?? 'Empty');
          setPhase('complete');
        }
      })
      .catch((err) => {
        logError('[flashcards/session] fetch deck', err);
        router.replace('/flashcards');
      });
  }, [router, deckId, gradeOverride]);

  // ── Save session on complete ───────────────────────────────────────────────

  const saveSession = useCallback(() => {
    if (sessionSavedRef.current) return;
    sessionSavedRef.current = true;

    const sid = localStorage.getItem('mathspark_student_id');
    if (!sid) return;

    const duration = Math.round((Date.now() - startTime) / 1000);

    fetch('/api/flashcards/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'classic',
        cardsReviewed: completed,
        cardsCorrect: correctCount,
        duration,
      }),
    })
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        if (data.ok) {
          setMilestoneXP(data.xp?.milestoneBonus ?? 0);
          if (data.streak?.achievedMilestone) {
            setStreakMilestone(data.streak.achievedMilestone);
          }
        }
      })
      .catch((err) => logError('[fetch]', err));
  }, [startTime, completed, correctCount]);

  // ── Card response handlers ────────────────────────────────────────────────

  const handleResponse = useCallback(
    (correct: boolean) => {
      const card = cards[currentIndex];
      if (!card) return;
      if (answeredIndexRef.current === currentIndex) return;
      answeredIndexRef.current = currentIndex;

      const sid = localStorage.getItem('mathspark_student_id');

      // Update progress and handle celebration based on response
      if (sid) {
        fetch('/api/flashcards/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cardId: card.id,
            correct,
          }),
        })
          .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
          .then((data) => {
            if (!data.ok) return;

            // Track transition
            const transition: BoxTransition = {
              cardId: card.id,
              cardFront: card.front.length > 40 ? card.front.slice(0, 40) + '...' : card.front,
              oldBox: data.oldBox,
              newBox: data.newBox,
              leveledUp: data.leveledUp,
              reachedMastery: data.reachedMastery,
            };
            setTransitions((prev) => [...prev, transition]);

            // Track XP
            if (data.xpEarned > 0) {
              setAccumulatedXP((prev) => prev + data.xpEarned);
              setLastXP(data.xpEarned);
              setXpTrigger(Date.now());
            }

            // Celebrations
            if (data.reachedMastery) {
              // Mastery! Big celebration
              playMastery();
              setShowConfetti(true);
              setToastBox(data.newBox);
              setToastIsMastery(true);
              setShowToast(true);
              setTimeout(() => setShowToast(false), 2200);
              setTimeout(() => setShowConfetti(false), 2000);
            } else if (data.leveledUp) {
              // Level up
              playLevelUp();
              setToastBox(data.newBox);
              setToastIsMastery(false);
              setShowToast(true);
              setTimeout(() => setShowToast(false), 1600);
            } else if (correct) {
              playCorrect();
            } else {
              playWrong();
            }
          })
          .catch((err) => logError('[fetch]', err));
      }

      // Update session streak
      if (correct) {
        setSessionStreak((prev) => prev + 1);
      } else {
        setSessionStreak(0);
      }

      const newCompleted = completed + 1;
      const newCorrect = correct ? correctCount + 1 : correctCount;
      setCompleted(newCompleted);
      setCorrectCount(newCorrect);

      if (currentIndex + 1 >= cards.length) {
        // Small delay to let final celebration play
        setTimeout(() => setPhase('complete'), correct ? 600 : 300);
      } else {
        setCurrentIndex((prev) => prev + 1);
      }
    },
    [cards, currentIndex, completed, correctCount, playCorrect, playWrong, playLevelUp, playMastery],
  );

  const handleNailedIt = useCallback(() => handleResponse(true), [handleResponse]);
  const handleStillLearning = useCallback(() => handleResponse(false), [handleResponse]);

  // Save session when phase becomes complete
  useEffect(() => {
    if (phase === 'complete' && completed > 0) {
      saveSession();
    }
  }, [phase, completed, saveSession]);

  // ── Keyboard shortcuts (desktop) ──────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (phase !== 'reviewing') return;
      if (e.key === 'ArrowRight' || e.key === 'd') handleNailedIt();
      else if (e.key === 'ArrowLeft' || e.key === 'a') handleStillLearning();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, handleNailedIt, handleStillLearning]);

  // ── Render ────────────────────────────────────────────────────────────────

  // Loading
  if (phase === 'loading') {
    return <SessionLoading label="Shuffling cards" />;
  }

  // Empty deck — no cards were loaded at all
  if (phase === 'complete' && completed === 0 && cards.length === 0) {
    return (
      <div className="min-h-screen bg-paper">
        <PageHeader title="Sparky's Cards" backHref="/flashcards" />
        <div className="max-w-lg mx-auto px-4 pt-6">
          <EmptyState
            title="No Cards Available"
            line="This deck doesn't have any cards ready right now. Try a different deck or come back later!"
            action={{ label: '← Back to Cards', onClick: () => router.push('/flashcards') }}
          />
        </div>
      </div>
    );
  }

  // Complete
  if (phase === 'complete') {
    const duration = Math.round((Date.now() - startTime) / 1000);
    return (
      <>
        {streakMilestone && (
          <StreakMilestoneCelebration
            milestone={streakMilestone}
            streak={streakMilestone.days}
            onDismiss={() => setStreakMilestone(null)}
          />
        )}
        <SessionComplete
          cardsReviewed={completed}
          cardsCorrect={correctCount}
          duration={duration}
          transitions={transitions}
          sessionXP={{
            total: accumulatedXP + milestoneXP,
            base: accumulatedXP,
            streakMultiplier: 1,
            streakBonus: 0,
            milestoneBonus: milestoneXP,
          }}
          onDone={() => router.push(conceptId ? `/learn/concept-map?open=${conceptId}` : '/flashcards')}
          suggestions={whatsNextSuggestions}
          onRestart={() => {
            sessionSavedRef.current = false;
            answeredIndexRef.current = -1;
            setCurrentIndex(0);
            setCompleted(0);
            setCorrectCount(0);
            setTransitions([]);
            setSessionStreak(0);
            setAccumulatedXP(0);
            setLastXP(0);
            setMilestoneXP(0);
            setPhase('loading');

          const sid = localStorage.getItem('mathspark_student_id');
          const grade = gradeOverride
            || (shellGradeRef.current !== null ? String(shellGradeRef.current) : '');
          if (!sid) return;

          fetch(`/api/flashcards/deck?grade=${encodeURIComponent(grade)}&deck=${encodeURIComponent(deckId)}`)
            .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
            .then((data) => {
              if (data.cards?.length > 0) {
                setCards(data.cards);
                setPhase('reviewing');
              } else {
                setPhase('complete');
              }
            })
            .catch((err) => { logError('[flashcards/session] re-fetch deck', err); router.replace('/flashcards'); });
        }}
      />
      </>
    );
  }

  // Reviewing
  const currentCard = cards[currentIndex];
  const remaining = cards.length - currentIndex - 1;

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      {/* ── Celebration overlays ───────────────────────────────────────────── */}
      {showConfetti && <Confetti />}
      <PowerUpToast show={showToast} newBox={toastBox} isMastery={toastIsMastery} />

      <PageHeader
        title={deckName}
        onBack={() => {
          if (completed > 0) saveSession();
          router.push('/flashcards');
        }}
        backLabel="Close"
        right={
          <div className="flex items-center gap-2 shrink-0">
            {accumulatedXP > 0 && (
              <span className="text-caption font-extrabold text-ink bg-star rounded-full px-2 py-0.5 tabular-nums relative">
                {accumulatedXP} XP
                <XPPopup xp={lastXP} triggerKey={xpTrigger} />
              </span>
            )}
            {sessionStreak >= 3 && (
              <span className="text-caption text-star animate-pulse">
                <span aria-hidden="true">🔥</span>{sessionStreak}
              </span>
            )}
            <span className="text-caption text-white/70 tabular-nums">
              {currentIndex + 1}/{cards.length}
            </span>
          </div>
        }
      />

      {/* Progress */}
      <div className="max-w-lg mx-auto w-full px-4 pt-3">
        <ProgressDots total={cards.length} current={currentIndex} completed={completed} />
      </div>

      {/* ── Card area ─────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 py-6 max-w-lg mx-auto w-full">
        {/* Power Level indicator */}
        {currentCard && (
          <div className="mb-3 flex items-center gap-2">
            <span className={`text-caption ${BOX_TEXT[currentCard.leitnerBox || 0] ?? 'text-ink-muted'}`}>
              {BOX_NAMES[currentCard.leitnerBox || 0]}
            </span>
            <div className="flex gap-0.5">
              {[1, 2, 3, 4, 5].map((lvl) => (
                <div
                  key={lvl}
                  aria-hidden="true"
                  className={`w-5 h-1.5 rounded-full transition-[background-color] duration-300 ${
                    lvl <= (currentCard.leitnerBox || 0)
                      ? BOX_FILL[currentCard.leitnerBox || 0] ?? 'bg-ink-muted'
                      : 'bg-line'
                  }`}
                />
              ))}
            </div>
            {currentCard.timesSeen > 0 && (
              <span className="text-caption text-ink-muted ml-1">
                Seen {currentCard.timesSeen}x
              </span>
            )}
          </div>
        )}

        {/* Flash card */}
        {currentCard && (
          <div key={currentCard.id} className="w-full animate-flashcard-slide-up">
            <FlashCardComponent
              card={currentCard}
              onSwipeRight={handleNailedIt}
              onSwipeLeft={handleStillLearning}
              deckSize={Math.min(remaining, 2)}
              showConfidenceSlot
            />
          </div>
        )}

        {/* ── Confidence buttons (below card) ───────────────────────────────── */}
        <div className="mt-6 flex items-center gap-3 w-full max-w-[400px]">
          {/* The shared Button has no hint (yellow) variant, so this one is the same shape built here. */}
          <button
            type="button"
            onClick={handleStillLearning}
            className="ui-btn text-body font-extrabold flex-1 bg-hint text-hint-ink"
          >
            Still learning 📚
          </button>
          <Button variant="good" onClick={handleNailedIt} className="flex-1">
            Nailed it! 🎯
          </Button>
        </div>

        {/* Keyboard hint (desktop only) */}
        <p className="mt-3 text-caption text-ink-muted hidden sm:block">
          ← A = Still learning &nbsp;·&nbsp; D → = Nailed it &nbsp;·&nbsp; Tap card to flip
        </p>
      </div>
    </div>
  );
}
