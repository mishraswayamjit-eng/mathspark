'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFlashcardDeck } from '@/hooks/useFlashcardDeck';
import dynamic from 'next/dynamic';
import {
  GameScreen, GameTopBar, GameLoading, GameLoadFailed, CountChip, Meter, SessionEnd, StatTile,
  XpEarned, BigNumber, GameOption, KeysHint,
} from './GameParts';
import Button from '@/components/ui/Button';
import { cardClass } from '@/components/ui/Card';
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
  sessionXP: { total: number; streakMultiplier: number; streakBonus: number; capped?: boolean } | null;
  onPlayAgain: () => void;
  onDone: () => void;
  suggestions?: WhatsNextSuggestion[];
}) {
  const pct = answered > 0 ? Math.round((correctCount / answered) * 100) : 0;
  const speed = (correctCount / 60).toFixed(1); // cards per second

  return (
    <SessionEnd
      mood={correctCount >= 15 ? 'cheering' : correctCount >= 8 ? 'hello' : 'kind'}
      dance={correctCount >= 15}
      confetti={correctCount >= 15}
      title={correctCount >= 20 ? 'Lightning fast!' : correctCount >= 12 ? 'Speed demon!' : correctCount >= 6 ? 'Quick thinker!' : 'Good effort!'}
      big={
        <div className="grid gap-2 justify-items-center">
          <BigNumber value={correctCount} label="correct in 60s" />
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
          <StatTile icon="cards" value={answered} label="Answered" />
          <StatTile icon="target" value={`${pct}%`} label="Accuracy" tone="text-success" />
          <StatTile icon="streak" value={maxStreak} label="Streak" />
          <StatTile icon="speed-dial" value={speed} label="/sec" />
        </div>
      }
      actions={
        <>
          <Button full icon="replay" onClick={onPlayAgain}>Go again</Button>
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
  // The deck did not come back: a kind "try again" (see useFlashcardDeck).
  const [loadFailed, setLoadFailed] = useState(false);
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
  // The day's XP cap held some XP back (the server says so): display only.
  const [xpCapped, setXpCapped] = useState(false);
  // The question already answered: a second tap during the flash is ignored.
  const answeredIndexRef = useRef(-1);

  // Concept journey suggestions
  const speedAccuracy = answered > 0 ? Math.round((correctCount / answered) * 100) : 0;
  const whatsNextSuggestions = useConceptSuggestions(
    conceptId ?? null, 'flashcards', phase === 'complete', speedAccuracy,
  );

  // ── Load deck ──────────────────────────────────────────────────────────────

  const loadDeck = useCallback(() => {
    setLoadFailed(false);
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
      .catch((err) => { logError('[SpeedRound] fetch deck', err); setLoadFailed(true); });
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
      .then((r) => { if (!r.ok) throw new Error(`flashcards save ${r.status}`); return r.json(); })
      .then((data) => {
        if (data.ok && data.xp) {
          setMilestoneXP(data.xp.milestoneBonus ?? 0);
          if (data.xp.capped === true) setXpCapped(true);
        }
      })
      .catch((err) => logError('[SpeedRound] save session', err));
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
          .then((r) => { if (!r.ok) throw new Error(`flashcards/progress ${r.status}`); return r.json(); })
          .then((data) => {
            if (data && data.ok && data.xpEarned > 0) setCardXP((x) => x + data.xpEarned);
            if (data && data.ok && data.xpCapped === true) setXpCapped(true);
          })
          .catch((err) => logError('[SpeedRound] save progress', err));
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

  if (phase === 'loading' && loadFailed) {
    return <GameLoadFailed title="Speed Round" onRetry={loadDeck} />;
  }

  if (phase === 'loading') {
    return <GameLoading title="Speed Round" label="Getting your speed round ready" />;
  }

  // ── Render: Countdown ──────────────────────────────────────────────────────

  if (phase === 'countdown') {
    return (
      <GameScreen className="flex flex-col">
        <div className="min-h-[80vh] flex flex-col items-center justify-center text-center">
          <p className="font-display text-heading text-ink-muted mb-4">Get ready!</p>
          <div className="animate-combo-bounce" key={countdownNum}>
            <span className="grid place-items-center w-40 h-40 rounded-full bg-card border-outline border-line-strong shadow-pop font-display text-board-lg text-ink tabular-nums">
              {countdownNum > 0 ? countdownNum : 'Go!'}
            </span>
          </div>
          <p className="text-body font-bold text-ink-muted mt-6">60 seconds · answer as many as you can!</p>
        </div>
      </GameScreen>
    );
  }

  // ── Render: Complete ───────────────────────────────────────────────────────

  if (phase === 'complete') {
    return (
      <SpeedComplete
        answered={answered}
        correctCount={correctCount}
        maxStreak={maxStreak}
        sessionXP={{ total: cardXP + milestoneXP, streakMultiplier: 1, streakBonus: 0, capped: xpCapped }}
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

  const pct = timeRemaining / ROUND_DURATION_MS;
  const seconds = Math.ceil(timeRemaining / 1000);

  // Screen flash overlay
  const flashOverlay = flashColor === 'green'
    ? '!bg-success-soft'
    : flashColor === 'red'
    ? '!bg-retry-soft'
    : '';

  return (
    <GameScreen className={`transition-colors duration-150 ${flashOverlay}`}>
      <GameTopBar
        title="Speed Round"
        icon="speed-dial"
        sub="60 seconds"
        onClose={() => {
          if (timerRef.current) clearInterval(timerRef.current);
          setPhase('complete');
        }}
        closeLabel="Close"
        progress={<Meter pct={pct} low={pct <= 0.2} label={`${seconds} seconds left`} />}
        right={
          <>
            <CountChip icon="clock" tone={seconds <= 10 ? 'urgent' : 'plain'} className={seconds <= 10 ? 'animate-timer-urgent' : ''}>
              {seconds}s
            </CountChip>
            <CountChip icon="check">{correctCount}</CountChip>
            {streak >= 3 && (
              <CountChip icon="streak" className="hidden min-[420px]:inline-flex">{streak}</CountChip>
            )}
            <CountChip className="hidden tab:inline-flex">#{answered + 1}</CountChip>
          </>
        }
      />

      <div className="mx-auto w-full max-w-[880px] grid gap-4 tab:gap-5">
        {/* Question text */}
        <div className={cardClass({ pop: true, pad: 'lg', className: 'w-full text-center animate-flashcard-slide-up' })} key={currentIndex}>
          <p className="text-ink font-display text-heading tab:text-stage leading-snug [overflow-wrap:anywhere]">
            {q.cardFront}
          </p>
          {q.cardFormula && (
            <div className="mt-2 max-w-full overflow-x-auto">
              <KatexRenderer latex={q.cardFormula} displayMode className="text-ink" />
            </div>
          )}
        </div>

        {/* ── Options ─────────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-2.5 tab:gap-3">
          {q.options.map((opt) => (
            <GameOption
              key={opt.id}
              id={opt.id}
              text={opt.text}
              state="open"
              compact
              disabled={false}
              onPick={() => handleAnswer(opt.id)}
            />
          ))}
        </div>

        <KeysHint>Press A, B, C or D · speed is everything!</KeysHint>
      </div>
    </GameScreen>
  );
}
