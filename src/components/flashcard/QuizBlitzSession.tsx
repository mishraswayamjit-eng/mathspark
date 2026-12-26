'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFlashcardDeck } from '@/hooks/useFlashcardDeck';
import dynamic from 'next/dynamic';
import TimerCircle from './TimerCircle';
import ProgressDots from './ProgressDots';
import Confetti from '@/components/Confetti';
import Sparky from '@/components/Sparky';
import { useSounds } from '@/hooks/useSounds';
import {
  generateQuizQuestions,
  calculatePoints,
  getComboMultiplier,
  type QuizQuestion,
  type QuizOption,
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

interface BoxTransition {
  cardId: string;
  cardFront: string;
  oldBox: number;
  newBox: number;
  leveledUp: boolean;
  reachedMastery: boolean;
}

type Phase = 'loading' | 'playing' | 'feedback' | 'complete';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const BOX_NAMES = ['New', 'Rookie', 'Rising', 'Strong', 'Expert', 'Master'];
const BOX_COLORS = ['#5d6b8c', '#5a4300', '#4f46e5', '#0e7490', '#3f37c9', '#12805c'];

// ── Quiz Complete Screen ─────────────────────────────────────────────────────

function QuizComplete({
  score,
  totalQuestions,
  correctCount,
  maxCombo,
  duration,
  transitions,
  sessionXP,
  onPlayAgain,
  onDone,
  suggestions,
}: {
  score: number;
  totalQuestions: number;
  correctCount: number;
  maxCombo: number;
  duration: number;
  transitions: BoxTransition[];
  sessionXP: { total: number; streakMultiplier: number; streakBonus: number } | null;
  onPlayAgain: () => void;
  onDone: () => void;
  suggestions?: WhatsNextSuggestion[];
}) {
  const pct = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const mins = Math.floor(duration / 60);
  const secs = duration % 60;
  const promoted = transitions.filter((t) => t.leveledUp);
  const mastered = transitions.filter((t) => t.reachedMastery);

  return (
    <div className="fixed inset-0 z-50 bg-paper flex flex-col items-center justify-center px-6 animate-fade-in overflow-y-auto">
      {pct >= 80 && <Confetti />}

      <div className={pct >= 70 ? 'animate-sparky-dance' : 'animate-sparky-bounce'}>
        <Sparky mood={pct >= 70 ? 'celebrating' : pct >= 40 ? 'happy' : 'encouraging'} size={80} />
      </div>

      <h1 className="text-display text-ink mt-3 mb-1">
        {pct >= 80 ? 'Quiz Master!' : pct >= 60 ? 'Great Blitz!' : 'Good Try!'}
      </h1>

      {/* Score + XP */}
      <p className="text-4xl font-black text-ink bg-star border-2 border-ink rounded-control px-5 py-1 tabular-nums mb-1">{score}</p>
      <p className="text-[13px] font-bold text-ink-muted mb-1">points</p>
      {sessionXP && sessionXP.total > 0 && (
        <div className="flex items-center gap-1.5 mb-5">
          <span className="text-sm font-black text-ink bg-star border-2 border-ink rounded-full px-3 py-0.5">+{sessionXP.total} XP</span>
          {sessionXP.streakBonus > 0 && (
            <span className="text-xs font-bold text-ink-muted">({sessionXP.streakMultiplier}x streak)</span>
          )}
        </div>
      )}
      {(!sessionXP || sessionXP.total <= 0) && <div className="mb-5" />}

      {/* Stats grid */}
      <div className="grid grid-cols-4 gap-2 w-full max-w-sm mb-5">
        <div className="bg-card border-2 border-line rounded-tile p-2.5 text-center">
          <p className="text-lg font-black text-success tabular-nums">{pct}%</p>
          <p className="text-xs font-bold text-ink-muted">Accuracy</p>
        </div>
        <div className="bg-card border-2 border-line rounded-tile p-2.5 text-center">
          <p className="text-lg font-black text-ink tabular-nums">{correctCount}/{totalQuestions}</p>
          <p className="text-xs font-bold text-ink-muted">Correct</p>
        </div>
        <div className="bg-card border-2 border-line rounded-tile p-2.5 text-center">
          <p className="text-lg font-black text-ink tabular-nums">🔥{maxCombo}</p>
          <p className="text-xs font-bold text-ink-muted">Max Combo</p>
        </div>
        <div className="bg-card border-2 border-line rounded-tile p-2.5 text-center">
          <p className="text-lg font-black text-ink tabular-nums">
            {mins > 0 ? `${mins}m` : `${secs}s`}
          </p>
          <p className="text-xs font-bold text-ink-muted">Time</p>
        </div>
      </div>

      {/* Transitions */}
      {promoted.length > 0 && (
        <div className="w-full max-w-sm bg-success-soft border-2 border-success rounded-control px-3 py-2.5 mb-3">
          <p className="text-label text-success mb-1">
            ⬆️ {promoted.length} card{promoted.length > 1 ? 's' : ''} leveled up
          </p>
          {promoted.slice(0, 4).map((t) => (
            <div key={t.cardId} className="flex items-center gap-2 py-0.5">
              <span className="text-xs font-bold text-ink truncate flex-1">{t.cardFront}</span>
              <span
                className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                style={{ color: BOX_COLORS[t.oldBox], background: BOX_COLORS[t.oldBox] + '20' }}
              >
                {BOX_NAMES[t.oldBox]}
              </span>
              <span className="text-ink-muted text-xs">→</span>
              <span
                className="text-xs font-bold px-1.5 py-0.5 rounded-full"
                style={{ color: BOX_COLORS[t.newBox], background: BOX_COLORS[t.newBox] + '20' }}
              >
                {BOX_NAMES[t.newBox]}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Buttons */}
      <div className="w-full max-w-sm space-y-3 pb-8">
        <button
          onClick={onPlayAgain}
          className="ui-btn ui-btn-primary w-full"
        >
          Play Again ⚡
        </button>
        {suggestions && suggestions.length > 0 ? (
          <WhatsNextSheet suggestions={suggestions} />
        ) : (
          <button
            onClick={onDone}
            className="ui-btn w-full"
          >
            Done
          </button>
        )}
      </div>
    </div>
  );
}

// ── Main Quiz Blitz Component ────────────────────────────────────────────────

interface QuizBlitzSessionProps {
  deckId: string;
  conceptId?: string | null;
}

export default function QuizBlitzSession({ deckId, conceptId }: QuizBlitzSessionProps) {
  const router = useRouter();
  const { fetchDeck } = useFlashcardDeck(deckId, { withOptions: true });
  const { playCorrect, playWrong, playStreak, playMastery } = useSounds();

  const [phase, setPhase] = useState<Phase>('loading');
  const [deckName, setDeckName] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Scoring
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  // Timer
  const [timeRemaining, setTimeRemaining] = useState(0);
  const questionStartRef = useRef(Date.now());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Feedback state
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);

  // Transitions & session
  const [transitions, setTransitions] = useState<BoxTransition[]>([]);
  const [startTime] = useState(() => Date.now());
  const sessionSavedRef = useRef(false);

  // XP tracking: what the server credited, card by card, plus any streak
  // milestone bonus it paid when the session was saved.
  const [cardXP, setCardXP] = useState(0);
  const [milestoneXP, setMilestoneXP] = useState(0);

  // Points animation
  const [pointsPopup, setPointsPopup] = useState<{ points: number; key: number } | null>(null);

  // Concept journey suggestions
  const quizAccuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const whatsNextSuggestions = useConceptSuggestions(
    conceptId ?? null, 'flashcards', phase === 'complete', quizAccuracy,
  );

  // ── Load deck & generate questions ─────────────────────────────────────────

  const loadDeck = useCallback(() => {
    fetchDeck()
      .then((data) => {
        const qs = data ? generateQuizQuestions(data.cards as CardWithProgress[]) : [];
        if (!data || qs.length === 0) {
          setDeckName(data?.deckName ?? 'Empty');
          setPhase('complete');
        } else {
          setQuestions(qs);
          setDeckName(data.deckName ?? 'Quiz Blitz');
          setPhase('playing');
          setTimeRemaining(qs[0]?.timeLimitMs ?? 12000);
          questionStartRef.current = Date.now();
        }
      })
      .catch((err) => { logError('[QuizBlitz] fetch deck', err); router.replace('/flashcards'); });
  }, [fetchDeck, router]);

  useEffect(() => { loadDeck(); }, [loadDeck]);

  // ── Timer tick ─────────────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'playing' || isAnswered) return;

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        const next = prev - 100;
        if (next <= 0) {
          // Time's up — auto-wrong
          clearInterval(timerRef.current!);
          handleTimeout();
          return 0;
        }
        return next;
      });
    }, 100);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, isAnswered, currentIndex]);

  // ── Save session ───────────────────────────────────────────────────────────

  const saveSession = useCallback(() => {
    if (sessionSavedRef.current) return;
    sessionSavedRef.current = true;

    const sid = localStorage.getItem('mathspark_student_id');
    if (!sid) return;

    // The questions actually answered (the child may leave part-way).
    const answered = Math.min(questions.length, currentIndex + (isAnswered ? 1 : 0));
    if (answered === 0) return;
    const duration = Math.round((Date.now() - startTime) / 1000);

    fetch('/api/flashcards/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'quiz',
        cardsReviewed: answered,
        cardsCorrect: Math.min(correctCount, answered),
        duration,
      }),
    })
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data) => {
        if (data.ok && data.xp) setMilestoneXP(data.xp.milestoneBonus ?? 0);
      })
      .catch((err) => logError('[fetch]', err));
  }, [startTime, questions.length, correctCount, currentIndex, isAnswered]);

  // ── Handle answer ──────────────────────────────────────────────────────────

  const handleAnswer = useCallback(
    (optionId: string) => {
      if (isAnswered || phase !== 'playing') return;

      if (timerRef.current) clearInterval(timerRef.current);
      setIsAnswered(true);
      setSelectedOption(optionId);

      const q = questions[currentIndex];
      if (!q) return;

      const selected = q.options.find((o) => o.id === optionId);
      const correct = selected?.isCorrect ?? false;
      const timeTaken = Date.now() - questionStartRef.current;

      // Update Leitner progress
      const sid = localStorage.getItem('mathspark_student_id');
      if (sid) {
        fetch('/api/flashcards/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            cardId: q.cardId,
            correct,
          }),
        })
          .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
          .then((data) => {
            if (data.ok) {
              setTransitions((prev) => [
                ...prev,
                {
                  cardId: q.cardId,
                  cardFront: q.cardFront.length > 40 ? q.cardFront.slice(0, 40) + '...' : q.cardFront,
                  oldBox: data.oldBox,
                  newBox: data.newBox,
                  leveledUp: data.leveledUp,
                  reachedMastery: data.reachedMastery,
                },
              ]);
              if (data.xpEarned > 0) setCardXP((x) => x + data.xpEarned);
            }
          })
          .catch((err) => logError('[fetch]', err));
      }

      if (correct) {
        const newCombo = combo + 1;
        const pts = calculatePoints(timeTaken, newCombo);
        setScore((prev) => prev + pts);
        setCombo(newCombo);
        setMaxCombo((prev) => Math.max(prev, newCombo));
        setCorrectCount((prev) => prev + 1);
        setPointsPopup({ points: pts, key: Date.now() });

        // Sound
        if (newCombo === 3 || newCombo === 5 || newCombo === 7) {
          playStreak();
        } else {
          playCorrect();
        }
      } else {
        setCombo(0);
        playWrong();
      }

      // Auto-advance after feedback delay
      setTimeout(() => advanceQuestion(), correct ? 1200 : 1800);
    },
    [isAnswered, phase, questions, currentIndex, combo, playCorrect, playWrong, playStreak],
  );

  // ── Handle timeout ─────────────────────────────────────────────────────────

  const handleTimeout = useCallback(() => {
    if (isAnswered) return;
    setIsAnswered(true);
    setSelectedOption(null); // no selection
    setCombo(0);
    playWrong();

    // Update Leitner as wrong
    const q = questions[currentIndex];
    const sid = localStorage.getItem('mathspark_student_id');
    if (sid && q) {
      fetch('/api/flashcards/progress', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cardId: q.cardId, correct: false }),
      })
        .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
        .then((data) => {
          if (data.ok) {
            setTransitions((prev) => [
              ...prev,
              {
                cardId: q.cardId,
                cardFront: q.cardFront.length > 40 ? q.cardFront.slice(0, 40) + '...' : q.cardFront,
                oldBox: data.oldBox,
                newBox: data.newBox,
                leveledUp: false,
                reachedMastery: false,
              },
            ]);
          }
        })
        .catch((err) => logError('[fetch]', err));
    }

    setTimeout(() => advanceQuestion(), 1500);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAnswered, questions, currentIndex, playWrong]);

  // ── Advance to next question ───────────────────────────────────────────────

  const advanceQuestion = useCallback(() => {
    const nextIdx = currentIndex + 1;
    if (nextIdx >= questions.length) {
      setPhase('complete');
      return;
    }

    setCurrentIndex(nextIdx);
    setIsAnswered(false);
    setSelectedOption(null);
    setPointsPopup(null);
    setTimeRemaining(questions[nextIdx]?.timeLimitMs ?? 12000);
    questionStartRef.current = Date.now();
  }, [currentIndex, questions]);

  // Save on complete
  useEffect(() => {
    if (phase === 'complete' && questions.length > 0) {
      saveSession();
    }
  }, [phase, questions.length, saveSession]);

  // ── Keyboard shortcuts ─────────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (phase !== 'playing' || isAnswered) return;
      const key = e.key.toUpperCase();
      if (OPTION_LABELS.includes(key)) {
        handleAnswer(key);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, isAnswered, handleAnswer]);

  // ── Render: Loading ────────────────────────────────────────────────────────

  if (phase === 'loading') {
    return (
      <div className="min-h-screen bg-paper flex flex-col items-center justify-center">
        <div className="text-5xl animate-sparky-bounce mb-4">⚡</div>
        <p className="text-ink-muted text-label">Preparing quiz...</p>
      </div>
    );
  }

  // ── Render: Complete ───────────────────────────────────────────────────────

  if (phase === 'complete') {
    const duration = Math.round((Date.now() - startTime) / 1000);
    return (
      <QuizComplete
        score={score}
        totalQuestions={questions.length}
        correctCount={correctCount}
        maxCombo={maxCombo}
        duration={duration}
        transitions={transitions}
        sessionXP={{ total: cardXP + milestoneXP, streakMultiplier: 1, streakBonus: 0 }}
        onPlayAgain={() => {
          sessionSavedRef.current = false;
          setCurrentIndex(0);
          setScore(0);
          setCombo(0);
          setMaxCombo(0);
          setCorrectCount(0);
          setTransitions([]);
          setIsAnswered(false);
          setSelectedOption(null);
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

  const correctOption = q.options.find((o) => o.isCorrect);
  const comboMult = getComboMultiplier(combo);

  return (
    <div className="min-h-screen bg-paper flex flex-col">
      {/* ── Top bar ────────────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-30 bg-ink px-4 py-2.5">
        <div className="flex items-center justify-between max-w-md mx-auto">
          <button
            onClick={() => {
              if (currentIndex > 0) saveSession();
              router.push('/flashcards');
            }}
            aria-label="Close" className="w-12 h-12 -ml-3 -my-2 flex items-center justify-center text-white text-lg font-bold"
          >
            <span aria-hidden="true">✕</span>
          </button>

          <div className="flex items-center gap-3">
            {/* Score */}
            <div className="flex items-center gap-1 relative">
              <span className="text-xs font-bold text-star tabular-nums">{score} pts</span>
              {/* Points popup */}
              {pointsPopup && (
                <span
                  key={pointsPopup.key}
                  className="absolute -top-5 left-1/2 -translate-x-1/2 text-xs font-black text-star animate-xp-float"
                >
                  +{pointsPopup.points}
                </span>
              )}
            </div>

            {/* Combo */}
            {combo >= 3 && (
              <span className="text-xs font-black text-star animate-pulse tabular-nums">
                🔥{combo} ({comboMult}x)
              </span>
            )}
          </div>

          <span className="text-xs font-bold text-white/70 tabular-nums">
            {currentIndex + 1}/{questions.length}
          </span>
        </div>

        <div className="max-w-md mx-auto mt-2">
          <ProgressDots total={questions.length} current={currentIndex} completed={currentIndex} />
        </div>
      </div>

      {/* ── Question area ──────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col items-center px-4 py-4 max-w-md mx-auto w-full">
        {/* Timer */}
        <div className="mb-4">
          <TimerCircle
            totalMs={q.timeLimitMs}
            remainingMs={timeRemaining}
            size={52}
          />
        </div>

        {/* Topic + difficulty */}
        <div className="flex items-center gap-2 mb-3">
          <span className="ui-chip">
            {q.topicName}
          </span>
          <div className="flex gap-0.5">
            {[1, 2, 3].map((d) => (
              <div
                key={d}
                className={`w-1.5 h-1.5 rounded-full ${d <= q.difficulty ? 'bg-ink' : 'bg-line'}`}
              />
            ))}
          </div>
        </div>

        {/* Question text */}
        <div className="w-full bg-card border-2 border-ink rounded-card shadow-hard-lg px-5 py-5 mb-5 text-center">
          <p className="text-ink text-question leading-relaxed">
            {q.cardFront}
          </p>
          {q.cardFormula && (
            <div className="mt-3">
              <KatexRenderer
                latex={q.cardFormula}
                displayMode
                className="text-ink text-xl"
              />
            </div>
          )}
        </div>

        {/* ── Options ───────────────────────────────────────────────────────── */}
        <div className="w-full space-y-2.5">
          {q.options.map((opt) => {
            let bgClass = 'bg-card border-line';
            let textClass = 'text-ink';
            let labelBg = 'bg-soft';

            if (isAnswered) {
              if (opt.isCorrect) {
                bgClass = 'bg-success-soft border-success';
                textClass = 'text-success';
                labelBg = 'bg-card';
              } else if (selectedOption === opt.id && !opt.isCorrect) {
                bgClass = 'bg-retry-soft border-retry';
                textClass = 'text-retry';
                labelBg = 'bg-card';
              } else {
                bgClass = 'bg-card border-line opacity-40';
                textClass = 'text-ink';
              }
            }

            return (
              <button
                key={opt.id}
                onClick={() => handleAnswer(opt.id)}
                disabled={isAnswered}
                className={`w-full min-h-[52px] flex items-center gap-3 rounded-control px-4 py-3.5 border-2 transition-[colors,border-color,transform] ${bgClass} ${
                  isAnswered ? 'cursor-default' : 'active:scale-[0.97]'
                }`}
              >
                <span
                  className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-black ${labelBg} ${textClass}`}
                >
                  {opt.id}
                </span>
                <span className={`text-body font-bold text-left flex-1 ${textClass}`}>
                  {opt.text}
                </span>
                {isAnswered && opt.isCorrect && (
                  <span className="text-success font-black flex-shrink-0">✓</span>
                )}
                {isAnswered && selectedOption === opt.id && !opt.isCorrect && (
                  <span className="text-retry font-black flex-shrink-0">✗</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Timeout message */}
        {isAnswered && selectedOption === null && (
          <div className="mt-4 text-center">
            <p className="text-label text-ink">
              Time&apos;s up! Answer was: {correctOption?.text}
            </p>
          </div>
        )}

        {/* Keyboard hint (desktop) */}
        <p className="mt-4 text-xs text-ink-muted hidden sm:block">
          Press A, B, C, or D to answer
        </p>
      </div>
    </div>
  );
}
