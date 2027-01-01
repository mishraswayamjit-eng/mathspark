'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFlashcardDeck } from '@/hooks/useFlashcardDeck';
import dynamic from 'next/dynamic';
import Confetti from '@/components/Confetti';
import Sparky from '@/components/Sparky';
import { useSounds } from '@/hooks/useSounds';
import { shuffle } from '@/lib/shuffle';
import type { FlashCard } from '@/types';
import { logError } from '@/lib/logger';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import ActionBar from '@/components/ui/ActionBar';
import Icon, { type IconName } from '@/components/ui/Icon';
import { GameScreen, GameTopBar, GameLoading, GameLoadFailed, CountChip, Meter } from './GameParts';

const KatexRenderer = dynamic(() => import('@/components/KatexRenderer'), { ssr: false });

// ── Types ────────────────────────────────────────────────────────────────────

interface CardWithProgress extends FlashCard {
  leitnerBox: number;
  timesSeen: number;
  timesCorrect: number;
  streakOnCard: number;
}

type WarmUpPhase =
  | 'loading'
  | 'breathe'        // calming breath animation
  | 'quickfire'      // rapid mental math cards
  | 'formulas'       // key formula review
  | 'confidence'     // show mastered cards
  | 'ready';         // motivational send-off

interface PhaseConfig {
  phase: WarmUpPhase;
  label: string;
  icon: IconName;
}

const PHASE_ORDER: PhaseConfig[] = [
  { phase: 'breathe',    label: 'Calm Your Mind',   icon: 'sparkle' },
  { phase: 'quickfire',  label: 'Quick Fire',       icon: 'speed-dial' },
  { phase: 'formulas',   label: 'Formula Flash',    icon: 'book' },
  { phase: 'confidence', label: 'You Know This!',   icon: 'badge' },
  { phase: 'ready',      label: 'Ready!',           icon: 'rocket' },
];

// Where the child is in the warm-up: done (indigo), now (ink, larger), still to come (line).
function PhaseDots({ phaseIndex, allDone = false }: { phaseIndex: number; allDone?: boolean }) {
  return (
    <div
      className="flex justify-center items-center gap-2"
      role="img"
      aria-label={allDone ? 'All parts done' : `Part ${phaseIndex + 1} of ${PHASE_ORDER.length}`}
    >
      {PHASE_ORDER.map((p, i) => (
        <span
          key={p.phase}
          className={`rounded-full border-2 transition-[background-color,transform] ${
            allDone || i < phaseIndex
              ? 'w-3.5 h-3.5 bg-action border-[color:var(--fill-outline)]'
              : i === phaseIndex
                ? 'w-4 h-4 bg-hl border-line-strong'
                : 'w-3.5 h-3.5 bg-card border-line'
          }`}
        />
      ))}
    </div>
  );
}

const BREATH_CYCLES = 3;
const BREATH_INHALE_MS = 4000;
const BREATH_HOLD_MS = 2000;
const BREATH_EXHALE_MS = 4000;

// ── Breathing Circle ─────────────────────────────────────────────────────────

function BreathingCircle({
  breathState,
}: {
  breathState: 'inhale' | 'hold' | 'exhale';
}) {
  const scale = breathState === 'inhale' ? 'scale-125' : breathState === 'hold' ? 'scale-125' : 'scale-75';
  const label = breathState === 'inhale' ? 'Breathe in...' : breathState === 'hold' ? 'Hold...' : 'Breathe out...';
  const duration = breathState === 'inhale' ? 'duration-[4000ms]' : breathState === 'hold' ? 'duration-[2000ms]' : 'duration-[4000ms]';

  return (
    <div className="flex flex-col items-center gap-8">
      <div
        className={`w-40 h-40 tab:w-48 tab:h-48 rounded-full bg-action-soft border-outline border-line-strong shadow-hard grid place-items-center transition-transform ease-in-out ${scale} ${duration}`}
      >
        <Sparky mood={breathState === 'exhale' ? 'sleepy' : 'hello'} size={88} />
      </div>
      <p className="font-display text-heading tab:text-display text-ink" aria-live="polite">{label}</p>
    </div>
  );
}

// ── Card Reveal (for quickfire/formulas/confidence phases) ───────────────────

function CardReveal({
  card,
  showBack,
  label,
}: {
  card: CardWithProgress;
  showBack: boolean;
  label?: string;
}) {
  return (
    <div className="w-full max-w-[760px] mx-auto animate-flashcard-slide-up">
      {label && (
        <p className="text-center mb-3">
          <span className="ui-chip">{label}</span>
        </p>
      )}

      <Card pop pad="lg" className="text-center">
        {/* Front */}
        <p className="text-ink font-display text-heading tab:text-stage leading-snug [overflow-wrap:anywhere]">
          {card.front}
        </p>

        {card.formula && (
          <div className="mt-3 max-w-full overflow-x-auto">
            <KatexRenderer latex={card.formula} displayMode className="text-ink" />
          </div>
        )}

        {/* Back (revealed) */}
        {showBack && (
          <div className="mt-4 pt-4 border-t-2 border-dashed border-line animate-fade-in">
            <p className="text-body tab:text-question text-ink bg-hl-mint/60 rounded-note px-3 py-2 font-bold leading-relaxed [overflow-wrap:anywhere]">
              {card.back}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}

// ── Phase Transition Screen ──────────────────────────────────────────────────

function PhaseTransition({
  config,
  phaseIndex,
  onStart,
}: {
  config: PhaseConfig;
  phaseIndex: number;
  onStart: () => void;
}) {
  return (
    <GameScreen className="animate-fade-in">
      <div className="min-h-[80vh] flex flex-col items-center justify-center text-center">
        {/* Progress dots */}
        <div className="mb-8">
          <PhaseDots phaseIndex={phaseIndex} />
        </div>

        <span className="w-[72px] h-[72px] rounded-[30%] bg-hint border-outline border-line-strong shadow-hard grid place-items-center mb-4" aria-hidden="true">
          <Icon name={config.icon} size={42} tone="sparky" />
        </span>
        <h2 className="font-display text-heading tab:text-display text-ink mb-2">{config.label}</h2>
        <p className="text-body font-bold text-ink-muted mb-8 max-w-[34ch]">
          {config.phase === 'breathe' && 'Take 3 deep breaths to clear your mind'}
          {config.phase === 'quickfire' && 'Quick mental maths — just tap to reveal!'}
          {config.phase === 'formulas' && 'Review key formulas before the exam'}
          {config.phase === 'confidence' && 'Cards you\'ve already mastered — you got this!'}
          {config.phase === 'ready' && 'You\'re prepared. Time to shine!'}
        </p>

        <Button onClick={onStart} className="px-8" iconEnd={config.phase === 'ready' ? undefined : 'arrow-right'}>
          {config.phase === 'ready' ? 'Finish Warm-Up' : 'Start'}
        </Button>
      </div>
    </GameScreen>
  );
}

// ── Main Warm-Up Component ───────────────────────────────────────────────────

interface WarmUpSessionProps {
  deckId: string;
  conceptId?: string | null;
}

export default function WarmUpSession({ deckId, conceptId }: WarmUpSessionProps) {
  const router = useRouter();
  const { fetchDeck } = useFlashcardDeck('warmup');
  const { playCorrect, playLevelUp, playMastery } = useSounds();

  const [currentPhase, setCurrentPhase] = useState<WarmUpPhase>('loading');
  // The deck did not come back: a kind "try again" (see useFlashcardDeck).
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [showTransition, setShowTransition] = useState(false);
  const [phaseIndex, setPhaseIndex] = useState(0);

  // Breathing
  const [breathCycle, setBreathCycle] = useState(0);
  const [breathState, setBreathState] = useState<'inhale' | 'hold' | 'exhale'>('inhale');

  // Card phases
  const [quickfireCards, setQuickfireCards] = useState<CardWithProgress[]>([]);
  const [formulaCards, setFormulaCards] = useState<CardWithProgress[]>([]);
  const [confidenceCards, setConfidenceCards] = useState<CardWithProgress[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [showBack, setShowBack] = useState(false);

  // Session tracking
  const [startTime] = useState(() => Date.now());
  const sessionSavedRef = useRef(false);

  // ── Load warm-up deck ──────────────────────────────────────────────────────

  useEffect(() => {
    setLoadFailed(false);
    fetchDeck()
      .then((data) => {
        if (!data || data.cards.length === 0) {
          router.replace('/flashcards');
          return;
        }

        const cards = data.cards as CardWithProgress[];

        // Split cards by category for different phases
        const warmUpCards = cards.filter(
          (c) => c.category === 'warm_up' || c.category === 'mental_math',
        );
        const formulas = cards.filter(
          (c) => c.category === 'formula' || c.category === 'rule',
        );
        const mastered = cards.filter((c) => c.leitnerBox >= 4);
        const tricks = cards.filter((c) => c.category === 'trick');

        // Select cards for each phase
        setQuickfireCards(shuffle(warmUpCards).slice(0, 8));
        setFormulaCards(shuffle([...formulas, ...tricks]).slice(0, 6));
        // Confidence: mastered first, fallback to high-box cards
        const confPool = mastered.length >= 3
          ? shuffle(mastered).slice(0, 4)
          : shuffle(cards.filter((c) => c.leitnerBox >= 2)).slice(0, 4);
        setConfidenceCards(confPool.length > 0 ? confPool : shuffle(cards).slice(0, 3));

        // Start with breathing phase transition
        setPhaseIndex(0);
        setShowTransition(true);
        setCurrentPhase('breathe');
      })
      .catch((err) => { logError('[WarmUp] fetch deck', err); setLoadFailed(true); });
  }, [fetchDeck, router, loadAttempt]);

  // ── Breathing cycle ────────────────────────────────────────────────────────

  useEffect(() => {
    if (currentPhase !== 'breathe' || showTransition) return;

    if (breathCycle >= BREATH_CYCLES) {
      // Move to next phase
      playLevelUp();
      advanceToNextPhase();
      return;
    }

    // Inhale → Hold → Exhale → next cycle
    const sequence = [
      { state: 'inhale' as const, duration: BREATH_INHALE_MS },
      { state: 'hold' as const, duration: BREATH_HOLD_MS },
      { state: 'exhale' as const, duration: BREATH_EXHALE_MS },
    ];

    let timeout: ReturnType<typeof setTimeout>;
    let currentStep = 0;

    function runStep() {
      if (currentStep >= sequence.length) {
        setBreathCycle((c) => c + 1);
        return;
      }
      setBreathState(sequence[currentStep].state);
      timeout = setTimeout(() => {
        currentStep++;
        runStep();
      }, sequence[currentStep].duration);
    }

    runStep();

    return () => clearTimeout(timeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPhase, showTransition, breathCycle]);

  // ── Advance to next phase ──────────────────────────────────────────────────

  const advanceToNextPhase = useCallback(() => {
    const nextIdx = phaseIndex + 1;
    if (nextIdx >= PHASE_ORDER.length) {
      setCurrentPhase('ready');
      setShowTransition(true);
      setPhaseIndex(nextIdx - 1);
      return;
    }

    setPhaseIndex(nextIdx);
    setCurrentPhase(PHASE_ORDER[nextIdx].phase);
    setCurrentCardIndex(0);
    setShowBack(false);
    setShowTransition(true);
  }, [phaseIndex]);

  // ── Card navigation ────────────────────────────────────────────────────────

  const getCurrentCards = useCallback((): CardWithProgress[] => {
    if (currentPhase === 'quickfire') return quickfireCards;
    if (currentPhase === 'formulas') return formulaCards;
    if (currentPhase === 'confidence') return confidenceCards;
    return [];
  }, [currentPhase, quickfireCards, formulaCards, confidenceCards]);

  const handleReveal = useCallback(() => {
    setShowBack(true);
    playCorrect();
  }, [playCorrect]);

  const handleNext = useCallback(() => {
    const cards = getCurrentCards();
    const nextIdx = currentCardIndex + 1;

    if (nextIdx >= cards.length) {
      playLevelUp();
      advanceToNextPhase();
      return;
    }

    setCurrentCardIndex(nextIdx);
    setShowBack(false);
  }, [currentCardIndex, getCurrentCards, advanceToNextPhase, playLevelUp]);

  // ── Save session ───────────────────────────────────────────────────────────

  const saveSession = useCallback(() => {
    if (sessionSavedRef.current) return;
    sessionSavedRef.current = true;

    const sid = localStorage.getItem('mathspark_student_id');
    if (!sid) return;

    const duration = Math.round((Date.now() - startTime) / 1000);
    const totalCards = quickfireCards.length + formulaCards.length + confidenceCards.length;
    if (totalCards === 0) return;

    fetch('/api/flashcards/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'warmup',
        // Warm-up cards are only revealed, never answered: nothing to count as right.
        cardsReviewed: totalCards,
        duration,
      }),
    }).then((r) => { if (!r.ok) throw new Error(`flashcards/session ${r.status}`); }).catch((err) => logError('[WarmUp] save session', err));
  }, [startTime, quickfireCards.length, formulaCards.length, confidenceCards.length]);

  // ── Render: Loading ────────────────────────────────────────────────────────

  if (currentPhase === 'loading' && loadFailed) {
    return <GameLoadFailed title="Pre-Exam Warm-Up" closeLabel="Go back" onRetry={() => setLoadAttempt((n) => n + 1)} />;
  }

  if (currentPhase === 'loading') {
    return <GameLoading title="Pre-Exam Warm-Up" closeLabel="Go back" label="Preparing warm-up" />;
  }

  // ── Render: Phase transition screen ────────────────────────────────────────

  if (showTransition) {
    const config = PHASE_ORDER[phaseIndex] ?? PHASE_ORDER[PHASE_ORDER.length - 1];

    if (config.phase === 'ready') {
      // Final "Ready!" screen
      return (
        <GameScreen className="animate-fade-in">
          <Confetti />
          <div className="min-h-[80vh] flex flex-col items-center justify-center text-center">
            <div className="mb-6">
              <PhaseDots phaseIndex={PHASE_ORDER.length} allDone />
            </div>

            <div className="animate-sparky-dance">
              <Sparky mood="cheering" size={112} />
            </div>

            <h1 className="font-display text-display text-ink mt-4 mb-2">
              You&apos;re Ready!
            </h1>
            <p className="text-body font-bold text-ink-muted mb-2 max-w-[34ch]">
              Mind is calm, formulas fresh, confidence high.
            </p>
            <p className="font-display text-title text-ink mb-8">Go crush it!</p>

            <div className="w-full max-w-[360px] grid gap-3">
              <Button
                full
                icon="rocket"
                onClick={() => {
                  saveSession();
                  playMastery();
                  router.push('/test');
                }}
              >
                Start My Exam
              </Button>
              <Button
                full
                variant="secondary"
                onClick={() => {
                  saveSession();
                  router.push(conceptId ? `/learn/concept-map?open=${conceptId}` : '/flashcards');
                }}
              >
                {conceptId ? 'Back to Concept Map' : 'Back to Cards'}
              </Button>
            </div>
          </div>
        </GameScreen>
      );
    }

    return (
      <PhaseTransition
        config={config}
        phaseIndex={phaseIndex}
        onStart={() => setShowTransition(false)}
      />
    );
  }

  // ── Render: Breathing phase ────────────────────────────────────────────────

  if (currentPhase === 'breathe') {
    return (
      <GameScreen>
        <GameTopBar
          title="Calm Your Mind"
          icon="sparkle"
          sub="Pre-Exam Warm-Up"
          onClose={() => router.push('/flashcards')}
          closeLabel="Close"
          right={
            <CountChip>
              {Math.min(breathCycle + 1, BREATH_CYCLES)}/{BREATH_CYCLES}
            </CountChip>
          }
        />

        <div className="min-h-[65vh] flex flex-col items-center justify-center text-center">
          <BreathingCircle breathState={breathState} />

          <p className="text-label font-bold text-ink-muted mt-8">
            Breath {Math.min(breathCycle + 1, BREATH_CYCLES)} of {BREATH_CYCLES}
          </p>
        </div>
      </GameScreen>
    );
  }

  // ── Render: Card phases (quickfire, formulas, confidence) ──────────────────

  const cards = getCurrentCards();
  const currentCard = cards[currentCardIndex];
  const phaseConfig = PHASE_ORDER[phaseIndex];

  if (!currentCard || !phaseConfig) return null;

  return (
    <GameScreen>
      <GameTopBar
        title={phaseConfig.label}
        icon={phaseConfig.icon}
        sub="Pre-Exam Warm-Up"
        onClose={() => {
          saveSession();
          router.push('/flashcards');
        }}
        closeLabel="Close"
        progress={
          <div className="grid gap-2">
            <Meter pct={(currentCardIndex + 1) / cards.length} />
            <PhaseDots phaseIndex={phaseIndex} />
          </div>
        }
        right={
          <CountChip>
            {currentCardIndex + 1}/{cards.length}
          </CountChip>
        }
      />

      {/* Card area */}
      <div className="flex flex-col items-center gap-4 pt-2 tab:pt-4" key={`${currentPhase}-${currentCardIndex}`}>
        {/* Confidence boost: show mastery badge */}
        {currentPhase === 'confidence' && (
          <div className="flex items-center gap-2 bg-success-soft border-2 border-success rounded-full px-3 py-1">
            <Icon name="badge" size={20} tone="success" className="text-ink" />
            <span className="text-label font-extrabold text-success">
              Box {currentCard.leitnerBox} — You know this!
            </span>
          </div>
        )}

        <CardReveal
          card={currentCard}
          showBack={showBack}
          label={currentCard.topicName}
        />

        <div className="w-full max-w-[760px]">
          <ActionBar aria-label="Warm-up card" className="tab:justify-center">
            <Button
              variant="quiet"
              className="min-w-0 shrink !px-3 !text-label leading-tight"
              onClick={() => {
                playLevelUp();
                advanceToNextPhase();
              }}
            >
              Skip to next phase
            </Button>
            {!showBack ? (
              <Button className="flex-1 min-w-[8.5rem] whitespace-nowrap tab:flex-none tab:min-w-[220px]" onClick={handleReveal}>Show Answer</Button>
            ) : (
              <Button className="flex-1 min-w-[8.5rem] tab:flex-none tab:min-w-[220px]" iconEnd="arrow-right" onClick={handleNext}>Next</Button>
            )}
          </ActionBar>
        </div>
      </div>
    </GameScreen>
  );
}
