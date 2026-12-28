'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFlashcardDeck } from '@/hooks/useFlashcardDeck';
import dynamic from 'next/dynamic';
import ProgressDots from './ProgressDots';
import Confetti from '@/components/Confetti';
import Sparky from '@/components/Sparky';
import Button from '@/components/ui/Button';
import { cardClass } from '@/components/ui/Card';
import LoadingState from '@/components/ui/LoadingState';
import { useSounds } from '@/hooks/useSounds';
import {
  generateQuizQuestions,
  type QuizQuestion,
} from '@/lib/quizBlitz';
import { useConceptSuggestions } from '@/hooks/useConceptSuggestions';
import WhatsNextSheet from '@/components/WhatsNextSheet';
import type { FlashCard } from '@/types';
import type { WhatsNextSuggestion } from '@/lib/whatsNext';
import { logError } from '@/lib/logger';

const KatexRenderer = dynamic(() => import('@/components/KatexRenderer'), { ssr: false });

// ── Types ────────────────────────────────────────────────────────────────────

interface CardWithProgress extends FlashCard {
  leitnerBox: number;
  timesSeen: number;
  timesCorrect: number;
  streakOnCard: number;
}

type Phase = 'loading' | 'countdown' | 'playing' | 'complete';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const ROUND_DURATION_MS = 60_000; // 60 seconds

// ── Speed Complete Screen ────────────────────────────────────────────────────

function SpeedComplete({
  answered,
  correctCount,
  maxStreak,
  sessionXP,
  onPlayAgain,
  onDone,
  suggestions,
}: {
  answered: number;
  correctCount: number;
  maxStreak: number;
  sessionXP: { total: number; streakMultiplier: number; streakBonus: number } | null;
  onPlayAgain: () => void;
  onDone: () => void;
  suggestions?: WhatsNextSuggestion[];
}) {
  const pct = answered > 0 ? Math.round((correctCount / answered) * 100) : 0;
  const speed = (correctCount / 60).toFixed(1); // cards per second

  return (
    <div className="fixed inset-0 z-50 bg-paper flex flex-col items-center justify-center px-6 animate-fade-in">
      {correctCount >= 15 && <Confetti />}

      <div className={correctCount >= 15 ? 'animate-sparky-dance' : 'animate-sparky-bounce'}>
        <Sparky mood={correctCount >= 15 ? 'celebrating' : correctCount >= 8 ? 'happy' : 'encouraging'} size={80} />
      </div>

      <h1 className="text-display text-ink mt-3 mb-1">
        {correctCount >= 20 ? 'Lightning fast!' : correctCount >= 12 ? 'Speed demon!' : correctCount >= 6 ? 'Quick thinker!' : 'Good effort!'}
      </h1>

      {/* Big number + XP */}
      <p className="font-display text-display text-ink bg-star border-2 border-ink rounded-control px-5 py-1 tabular-nums mb-1">{correctCount}</p>
      <p className="text-caption font-bold text-ink-muted mb-1">correct in 60s</p>
      {sessionXP && sessionXP.total > 0 && (
        <div className="flex items-center gap-1.5 mb-5">
          <span className="text-label font-black text-ink bg-star border-2 border-ink rounded-full px-3 py-0.5">+{sessionXP.total} XP</span>
          {sessionXP.streakBonus > 0 && (
            <span className="text-caption font-bold text-ink-muted">({sessionXP.streakMultiplier}x streak)</span>
          )}
        </div>
      )}
      {(!sessionXP || sessionXP.total <= 0) && <div className="mb-5" />}

      {/* Stats grid */}
      <div className="grid grid-cols-4 gap-2 w-full max-w-sm mb-6">
        <div className={cardClass({ pad: 'sm', className: 'text-center' })}>
          <p className="font-display text-title text-ink tabular-nums">{answered}</p>
          <p className="text-caption font-bold text-ink-muted">Answered</p>
        </div>
        <div className={cardClass({ pad: 'sm', className: 'text-center' })}>
          <p className="font-display text-title text-success tabular-nums">{pct}%</p>
          <p className="text-caption font-bold text-ink-muted">Accuracy</p>
        </div>
        <div className={cardClass({ pad: 'sm', className: 'text-center' })}>
          <p className="font-display text-title text-ink tabular-nums">🔥{maxStreak}</p>
          <p className="text-caption font-bold text-ink-muted">Streak</p>
        </div>
        <div className={cardClass({ pad: 'sm', className: 'text-center' })}>
          <p className="font-display text-title text-ink tabular-nums">{speed}</p>
          <p className="text-caption font-bold text-ink-muted">/sec</p>
        </div>
      </div>

      {/* Buttons */}
      <div className="w-full max-w-sm space-y-3">
        <Button full onClick={onPlayAgain}>Go again 🔥</Button>
        {suggestions && suggestions.length > 0 ? (
          <WhatsNextSheet suggestions={suggestions} />
        ) : (
          <Button variant="secondary" full onClick={onDone}>Done</Button>
        )}
      </div>
    </div>
  );
}

// ── Main Speed Round Component ───────────────────────────────────────────────

interface SpeedRoundSessionProps {
  deckId: string;
  conceptId?: string | null;
}

export default function SpeedRoundSession({ deckId, conceptId }: SpeedRoundSessionProps) {
  const router = useRouter();
  const { fetchDeck } = useFlashcardDeck(deckId, { limit: 40, withOptions: true });
  const { playCorrect, playWrong, playStreak, playMastery } = useSounds();

  const [phase, setPhase] = useState<Phase>('loading');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Global timer
  const [timeRemaining, setTimeRemaining] = useState(ROUND_DURATION_MS);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Stats
  const [correctCount, setCorrectCount] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);

  // Countdown before start
  const [countdownNum, setCountdownNum] = useState(3);

  // Feedback flash
  const [flashColor, setFlashColor] = useState<'green' | 'red' | null>(null);

  // Session
  const sessionSavedRef = useRef(false);

  // XP tracking: what the server credited, card by card, plus any streak
  // milestone bonus it paid when the session was saved.
  const [cardXP, setCardXP] = useState(0);
  const [milestoneXP, setMilestoneXP] = useState(0);
  // The question already answered: a second tap during the flash is ignored.
  const answeredIndexRef = useRef(-1);

  // Concept journey suggestions
  const speedAccuracy = answered > 0 ? Math.round((correctCount / answered) * 100) : 0;
  const whatsNextSuggestions = useConceptSuggestions(
    conceptId ?? null, 'flashcards', phase === 'complete', speedAccuracy,
  );

  // ── Load deck ──────────────────────────────────────────────────────────────

  const loadDeck = useCallback(() => {
    fetchDeck()
      .then((data) => {
        const qs = data ? generateQuizQuestions(data.cards as CardWithProgress[]) : [];
        if (!data || qs.length === 0) {
          setPhase('complete');
        } else {
          setQuestions(qs);
          setPhase('countdown');
        }
      })
      .catch((err) => { logError('[SpeedRound] fetch deck', err); router.replace('/flashcards'); });
  }, [fetchDeck, router]);

  useEffect(() => { loadDeck(); }, [loadDeck]);

  // ── 3-2-1 Countdown ───────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'countdown') return;

    if (countdownNum <= 0) {
      setPhase('playing');
      return;
    }

    const t = setTimeout(() => setCountdownNum((n) => n - 1), 800);
    return () => clearTimeout(t);
  }, [phase, countdownNum]);

  // ── Global timer ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'playing') return;

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        const next = prev - 100;
        if (next <= 0) {
          clearInterval(timerRef.current!);
          setPhase('complete');
          return 0;
        }
        return next;
      });
    }, 100);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [phase]);

  // ── Save session on complete ───────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'complete' || sessionSavedRef.current) return;
    sessionSavedRef.current = true;

    const sid = localStorage.getItem('mathspark_student_id');
    if (!sid || answered === 0) return;

    playMastery();

    fetch('/api/flashcards/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'speed',
        cardsReviewed: answered,
        cardsCorrect: correctCount,
        duration: 60,
      }),
    })
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        if (data.ok && data.xp) setMilestoneXP(data.xp.milestoneBonus ?? 0);
      })
      .catch((err) => logError('[fetch]', err));
  }, [phase, answered, correctCount, playMastery]);

  // ── Handle answer ──────────────────────────────────────────────────────────

  const handleAnswer = useCallback(
    (optionId: string) => {
      if (phase !== 'playing') return;

      const q = questions[currentIndex];
      if (!q) return;
      if (answeredIndexRef.current === currentIndex) return;
      answeredIndexRef.current = currentIndex;

      const selected = q.options.find((o) => o.id === optionId);
      const correct = selected?.isCorrect ?? false;

      setAnswered((prev) => prev + 1);

      // Update Leitner; the XP shown is what the server credited.
      const sid = localStorage.getItem('mathspark_student_id');
      if (sid) {
        fetch('/api/flashcards/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId: q.cardId, correct }),
        })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data && data.ok && data.xpEarned > 0) setCardXP((x) => x + data.xpEarned);
          })
          .catch((err) => logError('[fetch]', err));
      }

      if (correct) {
        const newStreak = streak + 1;
        setCorrectCount((prev) => prev + 1);
        setStreak(newStreak);
        setMaxStreak((prev) => Math.max(prev, newStreak));
        setFlashColor('green');

        if (newStreak === 3 || newStreak === 5 || newStreak === 7 || newStreak === 10) {
          playStreak();
        } else {
          playCorrect();
        }
      } else {
        setStreak(0);
        setFlashColor('red');
        playWrong();
      }

      // Flash then instant advance
      setTimeout(() => {
        setFlashColor(null);
        const next = currentIndex + 1;
        if (next >= questions.length) {
          // Ran out of questions — end round
          if (timerRef.current) clearInterval(timerRef.current);
          setPhase('complete');
        } else {
          setCurrentIndex(next);
        }
      }, 300);
    },
    [phase, questions, currentIndex, streak, playCorrect, playWrong, playStreak],
  );

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (phase !== 'playing') return;
      const key = e.key.toUpperCase();
      if (OPTION_LABELS.includes(key)) handleAnswer(key);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, handleAnswer]);

  // ── Render: Loading ────────────────────────────────────────────────────────

  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-paper">
        <div className="max-w-lg mx-auto px-4 pt-6">
          <LoadingState label="Getting your speed round ready" />
        </div>
      </div>
    );
  }

  // ── Render: Countdown ──────────────────────────────────────────────────────

  if (phase === 'countdown') {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center">
        <p className="font-display text-title text-ink-muted mb-4">Get ready!</p>
        <div className="animate-combo-bounce" key={countdownNum}>
          <span className="text-8xl font-black text-ink tabular-nums">
            {countdownNum > 0 ? countdownNum : 'Go!'}
          </span>
        </div>
        <p className="text-label text-ink-muted mt-6">60 seconds · answer as many as you can!</p>
      </div>
    );
  }

  // ── Render: Complete ───────────────────────────────────────────────────────

  if (phase === 'complete') {
    return (
      <SpeedComplete
        answered={answered}
        correctCount={correctCount}
        maxStreak={maxStreak}
        sessionXP={{ total: cardXP + milestoneXP, streakMultiplier: 1, streakBonus: 0 }}
        onPlayAgain={() => {
          sessionSavedRef.current = false;
          answeredIndexRef.current = -1;
          setCurrentIndex(0);
          setCorrectCount(0);
          setAnswered(0);
          setStreak(0);
          setMaxStreak(0);
          setTimeRemaining(ROUND_DURATION_MS);
          setCountdownNum(3);
          setFlashColor(null);
          setCardXP(0);
          setMilestoneXP(0);
          setPhase('loading');
          loadDeck();
        }}
        onDone={() => router.push(conceptId ? `/learn/concept-map?open=${conceptId}` : '/flashcards')}
        suggestions={whatsNextSuggestions}
      />
    );
  }

  // ── Render: Playing ────────────────────────────────────────────────────────

  const q = questions[currentIndex];
  if (!q) return null;

  const pct = timeRemaining / ROUND_DURATION_MS;
  // Indigo while there is time; star yellow for the last fifth.
  const barClass = pct > 0.2 ? 'bg-action' : 'bg-star';
  const seconds = Math.ceil(timeRemaining / 1000);

  // Screen flash overlay
  const flashOverlay = flashColor === 'green'
    ? '!bg-success-soft'
    : flashColor === 'red'
    ? '!bg-retry-soft'
    : '';

  return (
    <div className={`min-h-screen bg-paper flex flex-col transition-colors duration-150 ${flashOverlay}`}>
      {/* ── Top bar ──────────────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-40 bg-ink px-4 py-2">
        <div className="flex items-center justify-between max-w-md mx-auto mb-1.5">
          <button
            onClick={() => {
              if (timerRef.current) clearInterval(timerRef.current);
              setPhase('complete');
            }}
            aria-label="Close" className="w-12 h-12 -ml-3 -my-1 rounded-tile flex items-center justify-center text-white text-title active:scale-95 transition-transform"
          >
            <span aria-hidden="true">✕</span>
          </button>

          <div className="flex items-center gap-3">
            {/* Timer number */}
            <span className={`text-title tabular-nums ${seconds <= 10 ? 'text-star animate-timer-urgent' : 'text-white'}`}>
              {seconds}s
            </span>

            {/* Score */}
            <span className="text-label font-bold text-star tabular-nums">
              ✓ {correctCount}
            </span>

            {/* Streak */}
            {streak >= 3 && (
              <span className="text-label font-black text-star animate-pulse tabular-nums">
                🔥{streak}
              </span>
            )}
          </div>

          <span className="text-caption font-bold text-white/70 tabular-nums">
            #{answered + 1}
          </span>
        </div>

        {/* Timer bar */}
        <div className="ui-meter max-w-md mx-auto h-3">
          <div
            className={`h-full rounded-full transition-[width] duration-100 ${barClass}`}
            style={{ width: `${pct * 100}%` }}
          />
        </div>
      </div>

      {/* ── Question area ────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col items-center px-4 py-3 max-w-md mx-auto w-full">
        {/* Question text */}
        <div className={cardClass({ pop: true, className: 'w-full mb-4 text-center animate-flashcard-slide-up' })} key={currentIndex}>
          <p className="text-ink text-question leading-relaxed">
            {q.cardFront}
          </p>
          {q.cardFormula && (
            <div className="mt-2">
              <KatexRenderer latex={q.cardFormula} displayMode className="text-ink" />
            </div>
          )}
        </div>

        {/* ── Options ─────────────────────────────────────────────────────────── */}
        <div className="w-full grid grid-cols-2 gap-2">
          {q.options.map((opt) => (
            <button
              key={opt.id}
              onClick={() => handleAnswer(opt.id)}
              className="min-h-[56px] flex items-center gap-2 rounded-control px-3 py-3 border-2 border-line bg-card hover:border-ink active:scale-[0.95] transition-[transform,background-color,border-color]"
            >
              <span className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-caption font-black bg-soft text-ink">
                {opt.id}
              </span>
              <span className="text-label font-bold text-ink text-left flex-1 leading-tight">
                {opt.text}
              </span>
            </button>
          ))}
        </div>

        {/* Keyboard hint */}
        <p className="mt-3 text-caption text-ink-muted hidden sm:block">
          Press A, B, C or D · speed is everything!
        </p>
      </div>
    </div>
  );
}
