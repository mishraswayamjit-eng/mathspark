'use client';

import { Suspense, useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import { logError } from '@/lib/logger';
import { useRouter, useSearchParams } from 'next/navigation';
import { useStudent } from '@/components/shell/StudentProvider';
import FlashCardComponent from '@/components/flashcard/FlashCard';
import ProgressDots from '@/components/flashcard/ProgressDots';
import Confetti from '@/components/Confetti';
import QuizBlitzSession from '@/components/flashcard/QuizBlitzSession';
import SpeedRoundSession from '@/components/flashcard/SpeedRoundSession';
import TapMatchSession from '@/components/flashcard/TapMatchSession';
import WarmUpSession from '@/components/flashcard/WarmUpSession';
import VoiceRecallSession from '@/components/flashcard/VoiceRecallSession';
import ClassicComplete from '@/components/flashcard/ClassicComplete';
import {
  GameScreen, GameTopBar, GameLoading, CountChip, PowerLevel, PowerUpToast, KeysHint,
  type BoxTransition,
} from '@/components/flashcard/GameParts';
import { XPPopup, StreakMilestoneCelebration } from '@/components/flashcard/StreakMilestone';
import { useSounds } from '@/hooks/useSounds';
import { useConceptSuggestions } from '@/hooks/useConceptSuggestions';
import type { FlashCard } from '@/types';
import type { StreakMilestone } from '@/lib/flashcardXP';
import Button from '@/components/ui/Button';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import Note from '@/components/ui/Note';
import EmptyState from '@/components/ui/EmptyState';

// Flashcard sessions (Notebook look). The classic flip session lives here; the
// games are in src/components/flashcard. Focus mode: the shell shows no
// navigation on these routes, so the card gets the whole screen.
//   Phone: the top bar, the card, Still learning / Nailed it fixed at the bottom.
//   Tablet: the same, the buttons under the card.
//   From 1180px: the card on a stage, how it works beside it.

// ── Types ────────────────────────────────────────────────────────────────────

interface CardWithProgress extends FlashCard {
  leitnerBox: number;
  timesSeen: number;
  timesCorrect: number;
  streakOnCard: number;
}

type SessionPhase = 'loading' | 'reviewing' | 'complete';

// What shows while the deck is on its way.
function SessionLoading({ label }: { label: string }) {
  return <GameLoading title="Sparky's Cards" closeLabel="Go back" label={label} />;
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
      <GameScreen>
        <GameTopBar closeHref="/flashcards" closeLabel="Go back" title="Sparky's Cards" />
        <div className="mx-auto w-full max-w-[560px] pt-2">
          <EmptyState
            icon="cards"
            title="No Cards Available"
            line="This deck doesn't have any cards ready right now. Try a different deck or come back later!"
            action={{ label: 'Back to Cards', onClick: () => router.push('/flashcards') }}
          />
        </div>
      </GameScreen>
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
        <ClassicComplete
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
    <GameScreen>
      {/* ── Celebration overlays ───────────────────────────────────────────── */}
      {showConfetti && <Confetti />}
      <PowerUpToast show={showToast} newBox={toastBox} isMastery={toastIsMastery} />

      <GameTopBar
        title={deckName}
        icon="cards"
        sub="Sparky's Cards"
        onClose={() => {
          if (completed > 0) saveSession();
          router.push('/flashcards');
        }}
        closeLabel="Close"
        progress={<ProgressDots total={cards.length} current={currentIndex} completed={completed} />}
        right={
          <>
            {accumulatedXP > 0 && (
              <CountChip icon="star" tone="star">
                {accumulatedXP} XP
                <XPPopup xp={lastXP} triggerKey={xpTrigger} />
              </CountChip>
            )}
            {sessionStreak >= 3 && (
              <CountChip icon="streak" className="hidden min-[400px]:inline-flex">{sessionStreak}</CountChip>
            )}
            <CountChip>
              {currentIndex + 1}/{cards.length}
            </CountChip>
          </>
        }
      />

      <ClassicStage
        card={
          currentCard ? (
            <div className="w-full grid justify-items-center gap-4">
              <PowerLevel box={currentCard.leitnerBox} seen={currentCard.timesSeen} />
              <div key={currentCard.id} className="w-full animate-flashcard-slide-up">
                <FlashCardComponent
                  card={currentCard}
                  onSwipeRight={handleNailedIt}
                  onSwipeLeft={handleStillLearning}
                  deckSize={Math.min(remaining, 2)}
                  showConfidenceSlot
                />
              </div>
            </div>
          ) : null
        }
        onStillLearning={handleStillLearning}
        onNailedIt={handleNailedIt}
      />
    </GameScreen>
  );
}

// ── The classic stage: the card, the two answers, how it works ──────────────

function ClassicStage({
  card,
  onStillLearning,
  onNailedIt,
}: {
  card: ReactNode;
  onStillLearning: () => void;
  onNailedIt: () => void;
}) {
  return (
    <Stage
      stage={<div className="pt-1 pb-2 tab:pb-4">{card}</div>}
      footer={
        <div className="grid gap-3">
          <ActionBar aria-label="How did that card go?" className="tab:justify-center">
            <Button variant="secondary" icon="book" className="flex-1 tab:flex-none tab:min-w-[220px]" onClick={onStillLearning}>
              Still learning
            </Button>
            <Button variant="good" icon="check" className="flex-1 tab:flex-none tab:min-w-[220px]" onClick={onNailedIt}>
              Nailed it!
            </Button>
          </ActionBar>
          <KeysHint>
            A or left arrow = Still learning · D or right arrow = Nailed it · Tap the card to flip it
          </KeysHint>
        </div>
      }
      side={
        <div className="hidden min-[1180px]:grid gap-4">
          <Note sparky="hello" sparkySize={64} title="How it works">
            Read the card and say the answer in your head. Tap the card to check, then tell me how it went.
          </Note>
          <div className="bg-card border-2 border-line rounded-card p-4 grid gap-2">
            <p className="font-display text-title text-ink">Power levels</p>
            <p className="text-label text-ink-muted">
              Nailed it moves a card up a level, so you see it less often. Still learning brings it back soon.
            </p>
          </div>
        </div>
      }
    />
  );
}
