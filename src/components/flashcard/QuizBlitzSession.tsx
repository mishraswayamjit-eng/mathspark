'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFlashcardDeck } from '@/hooks/useFlashcardDeck';
import dynamic from 'next/dynamic';
import TimerCircle from './TimerCircle';
import ProgressDots from './ProgressDots';
import {
  GameScreen, GameTopBar, GameLoading, GameLoadFailed, CountChip, SessionEnd, StatTile, LevelledUpList,
  XpEarned, BigNumber, GameOption, KeysHint, type BoxTransition, type OptionState,
} from './GameParts';
import Button from '@/components/ui/Button';
import { cardClass } from '@/components/ui/Card';
import { useSounds } from '@/hooks/useSounds';
import {
  generateQuizQuestions,
  calculatePoints,
  getComboMultiplier,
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

type Phase = 'loading' | 'playing' | 'feedback' | 'complete';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];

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
  sessionXP: { total: number; streakMultiplier: number; streakBonus: number; capped?: boolean } | null;
  onPlayAgain: () => void;
  onDone: () => void;
  suggestions?: WhatsNextSuggestion[];
}) {
  const pct = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const mins = Math.floor(duration / 60);
  const secs = duration % 60;
  const promoted = transitions.filter((t) => t.leveledUp);

  return (
    <SessionEnd
      mood={pct >= 70 ? 'cheering' : pct >= 40 ? 'hello' : 'kind'}
      dance={pct >= 70}
      confetti={pct >= 80}
      title={pct >= 80 ? 'Quiz master!' : pct >= 60 ? 'Great blitz!' : 'Good try!'}
      big={
        <div className="grid gap-2 justify-items-center">
          <BigNumber value={score} label="points" />
          {sessionXP ? (
            <XpEarned
              xp={sessionXP.total}
              note={sessionXP.streakBonus > 0 ? `(${sessionXP.streakMultiplier}x streak)` : undefined}
              capped={sessionXP.capped}
            />
          ) : null}
        </div>
      }
      stats={
        <div className="grid grid-cols-2 lap:grid-cols-4 gap-2.5">
          <StatTile icon="target" value={`${pct}%`} label="Accuracy" tone="text-success" />
          <StatTile icon="check" value={`${correctCount}/${totalQuestions}`} label="Correct" />
          <StatTile icon="streak" value={maxCombo} label="Max combo" />
          <StatTile icon="clock" value={mins > 0 ? `${mins}m` : `${secs}s`} label="Time" />
        </div>
      }
      details={
        <LevelledUpList
          promoted={promoted}
          limit={4}
          heading={`${promoted.length} card${promoted.length > 1 ? 's' : ''} levelled up`}
        />
      }
      actions={
        <>
          <Button full icon="replay" onClick={onPlayAgain}>Play again</Button>
          {suggestions && suggestions.length > 0 ? (
            <WhatsNextSheet suggestions={suggestions} />
          ) : (
            <Button variant="secondary" full onClick={onDone}>Done</Button>
          )}
        </>
      }
    />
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
  // The deck did not come back: a kind "try again" (see useFlashcardDeck).
  const [loadFailed, setLoadFailed] = useState(false);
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
  // The day's XP cap held some XP back (the server says so): display only.
  const [xpCapped, setXpCapped] = useState(false);

  // Points animation
  const [pointsPopup, setPointsPopup] = useState<{ points: number; key: number } | null>(null);

  // Concept journey suggestions
  const quizAccuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const whatsNextSuggestions = useConceptSuggestions(
    conceptId ?? null, 'flashcards', phase === 'complete', quizAccuracy,
  );

  // ── Load deck & generate questions ─────────────────────────────────────────

  const loadDeck = useCallback(() => {
    setLoadFailed(false);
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
      .catch((err) => { logError('[QuizBlitz] fetch deck', err); setLoadFailed(true); });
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
      .then((r) => { if (!r.ok) throw new Error(`flashcards save ${r.status}`); return r.json(); })
      .then((data) => {
        if (data.ok && data.xp) {
          setMilestoneXP(data.xp.milestoneBonus ?? 0);
          if (data.xp.capped === true) setXpCapped(true);
        }
      })
      .catch((err) => logError('[QuizBlitz] save session', err));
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
          .then((r) => { if (!r.ok) throw new Error(`flashcards save ${r.status}`); return r.json(); })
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
              if (data.xpCapped === true) setXpCapped(true);
            }
          })
          .catch((err) => logError('[QuizBlitz] save progress', err));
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
        .then((r) => { if (!r.ok) throw new Error(`flashcards save ${r.status}`); return r.json(); })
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
        .catch((err) => logError('[QuizBlitz] save progress', err));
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

  if (phase === 'loading' && loadFailed) {
    return <GameLoadFailed title="Quiz Blitz" onRetry={loadDeck} />;
  }

  if (phase === 'loading') {
    return <GameLoading title="Quiz Blitz" label="Getting your quiz ready" />;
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
        sessionXP={{ total: cardXP + milestoneXP, streakMultiplier: 1, streakBonus: 0, capped: xpCapped }}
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
          setXpCapped(false);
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

  const optionState = (id: string, isCorrect: boolean): OptionState => {
    if (!isAnswered) return 'open';
    if (isCorrect) return 'right';
    if (selectedOption === id) return 'picked';
    return 'faded';
  };

  return (
    <GameScreen>
      <GameTopBar
        title={deckName}
        icon="target"
        sub="Quiz Blitz"
        onClose={() => {
          if (currentIndex > 0) saveSession();
          router.push('/flashcards');
        }}
        closeLabel="Close"
        progress={<ProgressDots total={questions.length} current={currentIndex} completed={currentIndex} />}
        right={
          <>
            {/* Score, with the points just won floating up */}
            <CountChip icon="star" tone="star">
              {score} pts
              {pointsPopup && (
                <span
                  key={pointsPopup.key}
                  aria-hidden="true"
                  className="absolute -top-5 left-1/2 -translate-x-1/2 text-caption font-black text-ink bg-star border-2 border-[color:var(--fill-outline)] rounded-full px-1.5 animate-xp-float"
                >
                  +{pointsPopup.points}
                </span>
              )}
            </CountChip>
            {combo >= 3 && (
              <CountChip icon="streak" className="hidden min-[420px]:inline-flex">
                {combo} ({comboMult}x)
              </CountChip>
            )}
            <CountChip>
              {currentIndex + 1}/{questions.length}
            </CountChip>
          </>
        }
      />

      <div className="mx-auto w-full max-w-[880px] grid gap-4 tab:gap-5">
        {/* The question, with its timer */}
        <div className={cardClass({ pop: true, pad: 'lg', className: 'w-full text-center grid justify-items-center gap-3' })}>
          <div className="flex items-center justify-center gap-3 flex-wrap">
            <TimerCircle totalMs={q.timeLimitMs} remainingMs={timeRemaining} size={56} />
            <span className="ui-chip">{q.topicName}</span>
            <div className="flex gap-1" role="img" aria-label={`Difficulty ${q.difficulty} of 3`}>
              {[1, 2, 3].map((d) => (
                <span
                  key={d}
                  aria-hidden="true"
                  className={`w-2.5 h-2.5 rounded-full border-2 ${d <= q.difficulty ? 'bg-ink border-line-strong' : 'bg-card border-line'}`}
                />
              ))}
            </div>
          </div>
          <p className="text-ink font-display text-heading tab:text-stage leading-snug [overflow-wrap:anywhere]">
            {q.cardFront}
          </p>
          {q.cardFormula && (
            <div className="max-w-full overflow-x-auto">
              <KatexRenderer latex={q.cardFormula} displayMode className="text-ink text-title" />
            </div>
          )}
        </div>

        {/* ── Options ───────────────────────────────────────────────────────── */}
        <div className="grid gap-2.5 tab:grid-cols-2 tab:gap-3">
          {q.options.map((opt) => (
            <GameOption
              key={opt.id}
              id={opt.id}
              text={opt.text}
              state={optionState(opt.id, opt.isCorrect)}
              disabled={isAnswered}
              onPick={() => handleAnswer(opt.id)}
            />
          ))}
        </div>

        {/* Timeout message */}
        {isAnswered && selectedOption === null && (
          <p role="status" className="ui-hint text-body font-bold text-center">
            Time&apos;s up! The answer was: {correctOption?.text}
          </p>
        )}

        <KeysHint>Press A, B, C or D to answer</KeysHint>
      </div>
    </GameScreen>
  );
}
