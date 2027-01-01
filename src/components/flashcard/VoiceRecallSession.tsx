'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useFlashcardDeck } from '@/hooks/useFlashcardDeck';
import dynamic from 'next/dynamic';
import Button from '@/components/ui/Button';
import { cardClass } from '@/components/ui/Card';
import ActionBar from '@/components/ui/ActionBar';
import Icon from '@/components/ui/Icon';
import { XPPopup } from '@/components/flashcard/StreakMilestone';
import {
  GameScreen, GameTopBar, GameLoading, GameLoadFailed, CountChip, Meter, PowerLevel, PowerUpToast, SessionEnd,
  StatTile, LevelledUpList, XpEarned, KeysHint, type BoxTransition,
} from './GameParts';
import { useSounds } from '@/hooks/useSounds';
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

type Phase = 'loading' | 'prompt' | 'recording' | 'reveal' | 'complete';

const THINK_TIME_MS = 15_000; // 15 seconds to think + speak
const PULSE_BARS = 12; // number of bars in the voice visualizer

// ── Microphone Visualizer ─────────────────────────────────────────────────────

function MicVisualizer({ active }: { active: boolean }) {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setTick((t) => t + 1), 150);
    return () => clearInterval(id);
  }, [active]);

  return (
    <div className="flex items-center justify-center gap-[3px] h-10" aria-hidden="true">
      {Array.from({ length: PULSE_BARS }).map((_, i) => {
        // Deterministic pseudo-random from tick + index
        const h = active ? 12 + ((tick * 7 + i * 13) % 21) : 4;
        // The bars shimmer by opacity; the colour is always the action token.
        const o = active ? 0.6 + ((tick * 3 + i * 11) % 5) / 10 : 1;
        return (
          <div
            key={i}
            className={`w-1 rounded-full transition-[height,opacity] duration-150 ${active ? 'bg-action' : 'bg-line'}`}
            style={{ height: `${h}px`, opacity: o }}
          />
        );
      })}
    </div>
  );
}

// ── Voice Complete Screen ────────────────────────────────────────────────────

function VoiceComplete({
  cardsReviewed,
  cardsCorrect,
  duration,
  transitions,
  sessionXP,
  onPlayAgain,
  onDone,
  suggestions,
}: {
  cardsReviewed: number;
  cardsCorrect: number;
  duration: number;
  transitions: BoxTransition[];
  sessionXP: { total: number; streakMultiplier: number; streakBonus: number; capped?: boolean } | null;
  onPlayAgain: () => void;
  onDone: () => void;
  suggestions?: WhatsNextSuggestion[];
}) {
  const pct = cardsReviewed > 0 ? Math.round((cardsCorrect / cardsReviewed) * 100) : 0;
  const mins = Math.floor(duration / 60);
  const secs = duration % 60;
  const promoted = transitions.filter((t) => t.leveledUp);
  const mastered = transitions.filter((t) => t.reachedMastery);

  return (
    <SessionEnd
      mood={pct >= 70 ? 'cheering' : pct >= 40 ? 'hello' : 'kind'}
      dance={pct >= 70}
      confetti={mastered.length > 0}
      title={pct >= 80 ? 'Voice master!' : pct >= 60 ? 'Great recall!' : pct >= 40 ? 'Good practice!' : 'Keep speaking!'}
      line={
        pct >= 80
          ? 'Speaking answers out loud really works!'
          : pct >= 50
          ? 'Active recall is the best way to learn!'
          : 'The more you say it, the better you remember!'
      }
      big={
        sessionXP ? (
          <XpEarned
            xp={sessionXP.total}
            note={sessionXP.streakBonus > 0 ? `(${sessionXP.streakMultiplier}x streak)` : undefined}
            capped={sessionXP.capped}
          />
        ) : null
      }
      stats={
        <div className="grid grid-cols-3 gap-2.5">
          <StatTile icon="cards" value={cardsReviewed} label="Cards" />
          <StatTile icon="mic" value={`${pct}%`} label="Recalled" tone="text-success" />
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
          <Button full icon="mic" onClick={onPlayAgain}>Practise again</Button>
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

// ── Main Voice Recall Component ─────────────────────────────────────────────

interface VoiceRecallSessionProps {
  deckId: string;
  conceptId?: string | null;
}

export default function VoiceRecallSession({ deckId, conceptId }: VoiceRecallSessionProps) {
  const router = useRouter();
  const { fetchDeck } = useFlashcardDeck(deckId);
  const { playCorrect, playWrong, playLevelUp, playMastery } = useSounds();

  const [phase, setPhase] = useState<Phase>('loading');
  // The deck did not come back: a kind "try again" (see useFlashcardDeck).
  const [loadFailed, setLoadFailed] = useState(false);
  const [cards, setCards] = useState<CardWithProgress[]>([]);
  const [deckName, setDeckName] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);

  // Stats
  const [completed, setCompleted] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [startTime] = useState(() => Date.now());
  const sessionSavedRef = useRef(false);

  // Recording state
  const [thinkTimer, setThinkTimer] = useState(THINK_TIME_MS);
  const thinkTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);

  // Celebrations
  const [transitions, setTransitions] = useState<BoxTransition[]>([]);
  const [showToast, setShowToast] = useState(false);
  const [toastIsMastery, setToastIsMastery] = useState(false);
  const [toastBox, setToastBox] = useState(0);

  // XP
  const [accumulatedXP, setAccumulatedXP] = useState(0);
  const [lastXP, setLastXP] = useState(0);
  const [xpTrigger, setXpTrigger] = useState(0);
  // Streak milestone bonus the server paid when the session was saved.
  const [milestoneXP, setMilestoneXP] = useState(0);
  // The day's XP cap held some XP back (the server says so): display only.
  const [xpCapped, setXpCapped] = useState(false);
  // The card already marked: a second tap before the next card shows is ignored.
  const answeredIndexRef = useRef(-1);

  // Concept journey suggestions
  const voiceAccuracy = completed > 0 ? Math.round((correctCount / completed) * 100) : 0;
  const whatsNextSuggestions = useConceptSuggestions(
    conceptId ?? null, 'flashcards', phase === 'complete', voiceAccuracy,
  );

  // ── Check Web Speech API support ─────────────────────────────────────────

  useEffect(() => {
    setSpeechSupported(!!(window.SpeechRecognition || window.webkitSpeechRecognition));
  }, []);

  // ── Load deck ────────────────────────────────────────────────────────────

  const loadDeck = useCallback(() => {
    setLoadFailed(false);
    fetchDeck()
      .then((data) => {
        if (!data || data.cards.length === 0) {
          setPhase('complete');
        } else {
          setCards(data.cards as CardWithProgress[]);
          setDeckName(data.deckName ?? 'Voice Recall');
          setPhase('prompt');
        }
      })
      .catch((err) => { logError('[VoiceRecall] fetch deck', err); setLoadFailed(true); });
  }, [fetchDeck, router]);

  useEffect(() => { loadDeck(); }, [loadDeck]);

  // ── Speech Recognition helpers ───────────────────────────────────────────

  const startListening = useCallback(() => {
    if (!speechSupported) return;

    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) return;

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';

      recognition.onresult = (event: SpeechRecognitionEvent) => {
        let text = '';
        for (let i = 0; i < event.results.length; i++) {
          text += event.results[i][0].transcript;
        }
        setTranscript(text);
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
      recognitionRef.current = recognition;
      setIsListening(true);
    } catch {
      // Speech recognition not available in this context
      setIsListening(false);
    }
  }, [speechSupported]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  // ── Think timer ──────────────────────────────────────────────────────────

  useEffect(() => {
    if (phase !== 'recording') return;

    thinkTimerRef.current = setInterval(() => {
      setThinkTimer((prev) => {
        const next = prev - 100;
        if (next <= 0) {
          clearInterval(thinkTimerRef.current!);
          // Auto-reveal on timeout
          stopListening();
          setPhase('reveal');
          return 0;
        }
        return next;
      });
    }, 100);

    return () => {
      if (thinkTimerRef.current) clearInterval(thinkTimerRef.current);
    };
  }, [phase, stopListening]);

  // ── Transition: prompt → recording ───────────────────────────────────────

  const startRecording = useCallback(() => {
    setTranscript('');
    setThinkTimer(THINK_TIME_MS);
    setPhase('recording');
    startListening();
  }, [startListening]);

  // ── Transition: recording → reveal ───────────────────────────────────────

  const revealAnswer = useCallback(() => {
    if (thinkTimerRef.current) clearInterval(thinkTimerRef.current);
    stopListening();
    setPhase('reveal');
  }, [stopListening]);

  // ── Handle self-evaluation ───────────────────────────────────────────────

  const handleEvaluate = useCallback(
    (correct: boolean) => {
      const card = cards[currentIndex];
      if (!card) return;
      if (answeredIndexRef.current === currentIndex) return;
      answeredIndexRef.current = currentIndex;

      const sid = localStorage.getItem('mathspark_student_id');

      // Update Leitner progress
      if (sid) {
        fetch('/api/flashcards/progress', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cardId: card.id, correct }),
        })
          .then((r) => { if (!r.ok) throw new Error(`flashcards save ${r.status}`); return r.json(); })
          .then((data) => {
            if (!data.ok) return;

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
            if (data.xpCapped === true) setXpCapped(true);
            if (data.xpEarned > 0) {
              setAccumulatedXP((prev) => prev + data.xpEarned);
              setLastXP(data.xpEarned);
              setXpTrigger(Date.now());
            }

            // Celebrations
            if (data.reachedMastery) {
              playMastery();
              setToastIsMastery(true);
              setToastBox(data.newBox);
              setShowToast(true);
              setTimeout(() => setShowToast(false), 2200);
            } else if (data.leveledUp) {
              playLevelUp();
              setToastIsMastery(false);
              setToastBox(data.newBox);
              setShowToast(true);
              setTimeout(() => setShowToast(false), 1600);
            } else if (correct) {
              playCorrect();
            } else {
              playWrong();
            }
          })
          .catch((err) => logError('[VoiceRecall] save progress', err));
      }

      const newCompleted = completed + 1;
      setCompleted(newCompleted);
      if (correct) setCorrectCount((prev) => prev + 1);

      // Next card or complete
      if (currentIndex + 1 >= cards.length) {
        setTimeout(() => setPhase('complete'), 500);
      } else {
        setTimeout(() => {
          setCurrentIndex((prev) => prev + 1);
          setTranscript('');
          setPhase('prompt');
        }, 500);
      }
    },
    [cards, currentIndex, completed, playCorrect, playWrong, playLevelUp, playMastery],
  );

  // ── Save session on complete ─────────────────────────────────────────────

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
        mode: 'voice',
        cardsReviewed: completed,
        cardsCorrect: correctCount,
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
      .catch((err) => logError('[VoiceRecall] save session', err));
  }, [startTime, completed, correctCount]);

  useEffect(() => {
    if (phase === 'complete' && completed > 0) {
      saveSession();
    }
  }, [phase, completed, saveSession]);

  // ── Keyboard shortcuts ───────────────────────────────────────────────────

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (phase === 'prompt' && e.key === ' ') {
        e.preventDefault();
        startRecording();
      } else if (phase === 'recording' && e.key === ' ') {
        e.preventDefault();
        revealAnswer();
      } else if (phase === 'reveal') {
        if (e.key === 'ArrowRight' || e.key === 'd') handleEvaluate(true);
        else if (e.key === 'ArrowLeft' || e.key === 'a') handleEvaluate(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [phase, startRecording, revealAnswer, handleEvaluate]);

  // ── Cleanup on unmount ───────────────────────────────────────────────────

  useEffect(() => {
    return () => {
      stopListening();
      if (thinkTimerRef.current) clearInterval(thinkTimerRef.current);
    };
  }, [stopListening]);

  // ── Render: Loading ──────────────────────────────────────────────────────

  if (phase === 'loading' && loadFailed) {
    return <GameLoadFailed title="Voice Recall" onRetry={loadDeck} />;
  }

  if (phase === 'loading') {
    return <GameLoading title="Voice Recall" label="Getting your cards ready" />;
  }

  // ── Render: Complete ─────────────────────────────────────────────────────

  if (phase === 'complete') {
    const duration = Math.round((Date.now() - startTime) / 1000);
    return (
      <VoiceComplete
        cardsReviewed={completed}
        cardsCorrect={correctCount}
        duration={duration}
        transitions={transitions}
        sessionXP={{ total: accumulatedXP + milestoneXP, streakMultiplier: 1, streakBonus: 0, capped: xpCapped }}
        onPlayAgain={() => {
          sessionSavedRef.current = false;
          answeredIndexRef.current = -1;
          setCurrentIndex(0);
          setCompleted(0);
          setCorrectCount(0);
          setTransitions([]);
          setAccumulatedXP(0);
          setLastXP(0);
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

  // ── Current card ─────────────────────────────────────────────────────────

  const card = cards[currentIndex];
  if (!card) return null;

  const thinkPct = thinkTimer / THINK_TIME_MS;
  const thinkSecs = Math.ceil(thinkTimer / 1000);

  return (
    <GameScreen>
      {/* ── Power-Up Toast ────────────────────────────────────────────────── */}
      <PowerUpToast show={showToast} newBox={toastBox} isMastery={toastIsMastery} />

      <GameTopBar
        title={deckName}
        icon="mic"
        sub="Voice Recall"
        onClose={() => {
          stopListening();
          if (completed > 0) saveSession();
          router.push('/flashcards');
        }}
        closeLabel="Close"
        progress={<Meter pct={(currentIndex + (phase === 'reveal' ? 0.5 : 0)) / cards.length} />}
        right={
          <>
            {accumulatedXP > 0 && (
              <CountChip icon="star" tone="star">
                {accumulatedXP} XP
                <XPPopup xp={lastXP} triggerKey={xpTrigger} />
              </CountChip>
            )}
            <CountChip>
              {currentIndex + 1}/{cards.length}
            </CountChip>
          </>
        }
      />

      {/* ── Card area ─────────────────────────────────────────────────────── */}
      <div className="mx-auto w-full max-w-[760px] flex flex-col items-center gap-4 tab:gap-5">
        <PowerLevel box={card.leitnerBox} />

        {/* Question card (front) */}
        <div
          className={cardClass({ pop: true, pad: 'lg', className: 'w-full text-center animate-flashcard-slide-up' })}
          key={`${card.id}-front`}
        >
          <p className="text-ink font-display text-heading tab:text-stage leading-snug [overflow-wrap:anywhere]">{card.front}</p>
          {card.formula && (
            <div className="mt-3 max-w-full overflow-x-auto">
              <KatexRenderer latex={card.formula} displayMode className="text-ink text-title" />
            </div>
          )}
        </div>

        {/* ── Phase: Prompt ────────────────────────────────────────────────── */}
        {phase === 'prompt' && (
          <div className="flex flex-col items-center gap-4 animate-fade-in text-center">
            <p className="text-body font-bold text-ink-muted">
              Think about the answer, then say it out loud!
            </p>

            <button
              type="button"
              onClick={startRecording}
              aria-label="Start speaking"
              className="w-20 h-20 rounded-full grid place-items-center bg-action text-card border-2 border-[color:var(--fill-outline)] ui-edge ui-press transition-[transform,box-shadow] [--icon-fill:transparent]"
            >
              <Icon name="mic" size={40} />
            </button>

            <p className="text-label font-bold text-ink-muted">
              Tap to start · {speechSupported ? 'Voice capture on' : 'Self-check mode'}
            </p>
          </div>
        )}

        {/* ── Phase: Recording ────────────────────────────────────────────── */}
        {phase === 'recording' && (
          <div className="flex flex-col items-center gap-4 w-full animate-fade-in">
            {/* Timer bar */}
            <Meter pct={thinkPct} low={thinkPct <= 0.2} label={`${thinkSecs} seconds left`} />
            <span className="text-label font-extrabold text-ink tabular-nums">
              {thinkSecs}s
            </span>

            {/* Mic visualizer */}
            <div className="w-20 h-20 rounded-full grid place-items-center bg-action text-card border-2 border-[color:var(--fill-outline)] motion-safe:animate-pulse [--icon-fill:transparent]">
              <Icon name={isListening ? 'sound-on' : 'mic'} size={40} />
            </div>

            <MicVisualizer active={isListening || thinkTimer > 0} />

            {/* Transcript */}
            {transcript && (
              <div className={cardClass({ pad: 'sm', className: 'w-full' })}>
                <p className="text-caption font-bold text-ink-muted mb-0.5">You said:</p>
                <p className="text-body text-ink italic">&ldquo;{transcript}&rdquo;</p>
              </div>
            )}

            {!speechSupported && (
              <p className="text-label font-bold text-ink-muted text-center">
                Say your answer out loud — speaking helps you remember!
              </p>
            )}

            {/* Ready button */}
            <Button onClick={revealAnswer} icon="check">Show answer</Button>

            <KeysHint>Press Space to reveal</KeysHint>
          </div>
        )}

        {/* ── Phase: Reveal ───────────────────────────────────────────────── */}
        {phase === 'reveal' && (
          <div className="flex flex-col items-center gap-4 w-full animate-fade-in">
            {/* Answer card (back) */}
            <div className={cardClass({ pad: 'lg', className: 'w-full text-center animate-pop-in' })}>
              <p className="mb-2"><span className="ui-chip bg-success-soft border-success text-success">Answer</span></p>
              <p className="text-ink font-display text-heading tab:text-stage leading-snug [overflow-wrap:anywhere]">{card.back}</p>
              {card.formula && (
                <div className="mt-2 max-w-full overflow-x-auto">
                  <KatexRenderer latex={card.formula} displayMode className="text-ink" />
                </div>
              )}
            </div>

            {/* Transcript comparison (if available) */}
            {transcript && (
              <div className={cardClass({ pad: 'sm', className: 'w-full' })}>
                <p className="text-caption font-bold text-ink-muted mb-0.5">You said:</p>
                <p className="text-body text-ink italic">&ldquo;{transcript}&rdquo;</p>
              </div>
            )}

            <p className="text-body font-extrabold text-ink">Did you get it right?</p>

            {/* Self-evaluation buttons */}
            <div className="w-full">
              <ActionBar aria-label="Did you get it right?" className="tab:justify-center">
                <Button variant="secondary" icon="book" className="flex-1 tab:flex-none tab:min-w-[200px]" onClick={() => handleEvaluate(false)}>Not yet</Button>
                <Button variant="good" icon="check" className="flex-1 tab:flex-none tab:min-w-[200px]" onClick={() => handleEvaluate(true)}>Got it!</Button>
              </ActionBar>
            </div>

            <KeysHint>A or left arrow = Not yet · D or right arrow = Got it</KeysHint>
          </div>
        )}
      </div>
    </GameScreen>
  );
}
