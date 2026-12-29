'use client';

import { useEffect, useRef, useState } from 'react';
import KatexRenderer from './KatexRenderer';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import type { Question, AnswerKey, StepItem } from '@/types';
import { useReadAloud, narrationAudioSrc } from '@/hooks/useReadAloud';
import { walkthroughStepSpeech } from '@/lib/speech/mathToSpeech';

// ── Types ─────────────────────────────────────────────────────────────────────

interface AnimatedWalkthroughProps {
  question:      Question;
  studentAnswer: AnswerKey | null;
  onClose:       () => void;
  onSimilar?:    () => void;  // "Practise this concept again"
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const OPTION_KEYS: AnswerKey[] = ['A', 'B', 'C', 'D'];

function optionText(q: Question, key: AnswerKey): string {
  return q[`option${OPTION_KEYS.indexOf(key) + 1}` as keyof Question] as string;
}

/** Tokenize text into words for staggered animation. */
function tokenize(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

// ── Simple view (0–1 steps) ───────────────────────────────────────────────────

function SimpleView({
  question, studentAnswer, onClose, onSimilar,
}: { question: Question; studentAnswer: AnswerKey | null; onClose: () => void; onSimilar?: () => void }) {
  const correctText = optionText(question, question.correctAnswer);
  const wasWrong    = studentAnswer && studentAnswer !== question.correctAnswer;
  const misconKey   = studentAnswer ? `misconception${studentAnswer}` as keyof Question : null;
  const misconText  = misconKey ? question[misconKey] as string : '';

  return (
    <div className="fixed inset-0 z-[100] flex flex-col justify-end">
      <div className="absolute inset-0 bg-ink/60" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Solution"
        className="relative bg-card rounded-t-card border-2 border-b-0 border-ink max-w-lg mx-auto w-full px-4 pt-4 pb-8"
        style={{ animation: 'walkthrough-slide-up 0.4s ease-out' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-title text-ink">Solution</h2>
          <IconButton label="Close" onClick={onClose}>✕</IconButton>
        </div>

        {/* Question (dimmed) */}
        <p className="text-label text-ink-muted font-semibold mb-4 leading-snug">{question.questionText}</p>

        {/* Correct answer */}
        <div
          className="bg-success-soft border-2 border-success rounded-card px-4 py-3 mb-3"
          style={{ animation: 'answer-celebrate 0.6s ease-out' }}
        >
          <p className="text-caption text-ink mb-1"><span aria-hidden="true">✅</span> Correct answer</p>
          <p className="text-body font-extrabold text-ink">{question.correctAnswer}: {correctText}</p>
        </div>

        {/* Wrong: student's answer + misconception */}
        {wasWrong && studentAnswer && (
          <div className="bg-retry-soft border-2 border-retry rounded-card px-4 py-3 mb-3">
            <p className="text-caption font-bold text-retry mb-1">You chose {studentAnswer}: {optionText(question, studentAnswer)}</p>
            {misconText && <p className="text-caption font-semibold text-ink"><span aria-hidden="true">💡</span> {misconText}</p>}
          </div>
        )}

        <div className="space-y-3 mt-3">
          {onSimilar && (
            <Button full onClick={() => { onClose(); onSimilar(); }}>
              <span aria-hidden="true">🔄</span> Practise this concept again
            </Button>
          )}
          <Button full variant={onSimilar ? 'secondary' : 'primary'} onClick={onClose}>
            Got it! <span aria-hidden="true">✓</span>
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Step slide ────────────────────────────────────────────────────────────────

function StepSlide({
  step, stepIndex, totalSteps, question, isFirst, isLast,
  studentAnswer,
}: {
  step: StepItem; stepIndex: number; totalSteps: number;
  question: Question; isFirst: boolean; isLast: boolean;
  studentAnswer: AnswerKey | null;
}) {
  const tokens       = tokenize(step.text);
  const correctText  = optionText(question, question.correctAnswer);
  const wasWrong     = studentAnswer && studentAnswer !== question.correctAnswer;
  const misconKey    = studentAnswer ? `misconception${studentAnswer}` as keyof Question : null;
  const misconText   = misconKey ? question[misconKey] as string : '';
  // Delay after which the LaTeX block fades in (after all word tokens have appeared)
  const latexDelayMs = Math.min(tokens.length * 150 + 100, 1000);

  return (
    <div
      className="px-4"
      style={{ animation: 'step-crossfade 0.4s ease-out' }}
    >
      {/* Step 1: show dimmed question text */}
      {isFirst && (
        <p className="text-label text-ink-muted font-semibold mb-3 leading-snug">
          <span aria-hidden="true">📋</span> {question.questionText}
        </p>
      )}

      {/* Step label */}
      <p className="text-caption text-ink-muted mb-2">
        Step {stepIndex + 1} of {totalSteps}
      </p>

      {/* Step text — word-by-word stagger */}
      <div className="text-question text-ink leading-relaxed mb-3 min-h-[56px]">
        {tokens.map((word, i) => (
          <span
            key={i}
            className="inline-block mr-[0.3em]"
            style={{
              opacity: 0,
              animation: 'token-build 0.25s ease forwards',
              animationDelay: `${i * 150}ms`,
            }}
          >
            {word}
          </span>
        ))}
      </div>

      {/* LaTeX block — appears after text tokens */}
      {step.latex ? (
        <div
          className="p-3 bg-success-soft border-l-[6px] border-success rounded-r-note overflow-x-auto"
          style={{
            opacity: 0,
            animation: 'token-build 0.35s ease forwards',
            animationDelay: `${latexDelayMs}ms`,
          }}
        >
          <KatexRenderer latex={step.latex} displayMode />
        </div>
      ) : null}

      {/* Final step: answer celebration */}
      {isLast && (
        <div
          className="mt-4 bg-success-soft border-2 border-success rounded-card px-4 py-3"
          style={{ animation: 'answer-celebrate 0.6s ease-out 0.3s both' }}
        >
          <p className="text-caption text-ink mb-1"><span aria-hidden="true">✅</span> The answer is</p>
          <p className="text-body font-extrabold text-ink">{question.correctAnswer}: {correctText}</p>

          {wasWrong && studentAnswer && (
            <div className="mt-2 pt-2 border-t-2 border-success/30">
              <p className="text-caption text-retry font-bold">
                You chose {studentAnswer}: {optionText(question, studentAnswer)}
              </p>
              {misconText && (
                <p className="text-caption font-semibold text-ink mt-1"><span aria-hidden="true">💡</span> {misconText}</p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function AnimatedWalkthrough({
  question, studentAnswer, onClose, onSimilar,
}: AnimatedWalkthroughProps) {
  const steps = question.stepByStep ?? [];

  if (steps.length <= 1) {
    return (
      <SimpleView
        question={question}
        studentAnswer={studentAnswer}
        onClose={onClose}
        onSimilar={onSimilar}
      />
    );
  }

  return (
    <WalkthroughPlayer
      question={question}
      studentAnswer={studentAnswer}
      steps={steps}
      onClose={onClose}
      onSimilar={onSimilar}
    />
  );
}

// ── Walkthrough Player (multi-step) ──────────────────────────────────────────

function WalkthroughPlayer({
  question, studentAnswer, steps, onClose, onSimilar,
}: AnimatedWalkthroughProps & { steps: StepItem[] }) {
  const totalSteps = steps.length;

  const [stepIndex, setStepIndex] = useState(0);
  const [stepKey,   setStepKey]   = useState(0);  // increment to re-trigger animation
  const [isPaused,  setIsPaused]  = useState(false);

  const touchStartX = useRef<number | null>(null);

  const isFirst  = stepIndex === 0;
  const isLast   = stepIndex >= totalSteps - 1;

  // ── Narration ───────────────────────────────────────────────────────────────
  // Each step is read aloud and the next step waits for the voice to finish.
  // On by default unless the child has muted sounds or switched narration off.
  const { speak, stop, supported } = useReadAloud();
  const [narrate,     setNarrate]     = useState(false);
  const [narratedKey, setNarratedKey] = useState(-1);  // stepKey whose narration has finished
  const [startedKey,  setStartedKey]  = useState(-1);  // stepKey whose narration has audibly started
  const narrating = narrate && supported;

  useEffect(() => {
    try {
      // An explicit narration choice wins; the sound mute only decides the default.
      const choice = localStorage.getItem('mathspark_narration');
      const on = choice === 'on' || (choice !== 'off' && localStorage.getItem('mathspark_muted') !== 'true');
      setNarrate(on);
    } catch {
      setNarrate(false);
    }
  }, []);

  function toggleNarration() {
    setNarrate((prev) => {
      const next = !prev;
      try { localStorage.setItem('mathspark_narration', next ? 'on' : 'off'); } catch { /* storage unavailable */ }
      return next;
    });
  }

  useEffect(() => {
    if (!narrating || isPaused) {
      stop();
      return;
    }
    const text = walkthroughStepSpeech(question, steps, stepIndex);
    const key = stepKey;
    // Fresh reading (new step, or resumed after a pause): forget any earlier finish.
    setNarratedKey(-1);
    setStartedKey(-1);
    speak(text, {
      audioSrc: narrationAudioSrc(question.id, `step-${stepIndex + 1}`),
      onStart: () => setStartedKey(key),
      onEnd: () => setNarratedKey(key),
    });
    return () => stop();
  }, [narrating, isPaused, stepKey, stepIndex, steps, question, speak, stop]);

  // ── Auto-advance ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (isPaused || isLast) return;
    // No narration, or the browser never started speaking (some block speech
    // that does not come straight from a tap): keep the original fixed pace.
    let delay = 3200;
    if (narrating && narratedKey === stepKey) {
      delay = 900;                                   // short breath after the voice
    } else if (narrating && startedKey === stepKey) {
      // Speaking now: wait for it to finish. This long timer is only a safety
      // net, sized from everything the voice says (sentence, maths line, answer).
      const spoken = walkthroughStepSpeech(question, steps, stepIndex);
      delay = Math.min(30000, 4000 + tokenize(spoken).length * 550);
    }
    const timer = setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, totalSteps - 1));
      setStepKey((k) => k + 1);
    }, delay);
    return () => clearTimeout(timer);
  }, [stepIndex, stepKey, isPaused, isLast, totalSteps, narrating, narratedKey, startedKey, steps, question]);

  // ── Navigation ──────────────────────────────────────────────────────────────
  function goNext() {
    if (isLast) return;
    setStepIndex((s) => s + 1);
    setStepKey((k) => k + 1);
  }

  function goPrev() {
    if (isFirst) return;
    setStepIndex((s) => s - 1);
    setStepKey((k) => k + 1);
  }

  // ── Touch swipe ─────────────────────────────────────────────────────────────
  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx < -50) goNext();
    else if (dx > 50) goPrev();
  }

  const pct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  return (
    <div className="fixed inset-0 z-[100] flex flex-col justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-ink/60" onClick={onClose} aria-hidden="true" />

      {/* Card */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Watch solution"
        className="relative bg-card rounded-t-card border-2 border-b-0 border-ink max-w-lg mx-auto w-full overflow-hidden"
        style={{ animation: 'walkthrough-slide-up 0.4s ease-out', maxHeight: '92vh' }}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* ── Header ── */}
        <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2">
          <div className="min-w-0">
            <p className="text-caption font-extrabold text-ink-muted"><span aria-hidden="true">🎬</span> Watch Solution</p>
            <p className="text-label font-bold text-ink mt-0.5 truncate">{question.subTopic}</p>
          </div>
          <div className="flex items-center gap-2">
            {supported && (
              <IconButton
                label={narrate ? 'Turn narration off' : 'Turn narration on'}
                pressed={narrate}
                onClick={toggleNarration}
              >
                {narrate ? '🔊' : '🔇'}
              </IconButton>
            )}
            <IconButton label="Close walkthrough" onClick={onClose}>✕</IconButton>
          </div>
        </div>

        {/* ── Progress bar ── */}
        <div className="mx-4 mb-4 h-3 ui-meter" role="img" aria-label={`Step ${stepIndex + 1} of ${totalSteps}`}>
          <div
            className="h-full bg-action rounded-full transition-[width] duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* ── Step content (scrollable) ── */}
        <div className="overflow-y-auto" style={{ maxHeight: 'calc(92vh - 200px)' }}>
          <div key={stepKey} className="pb-4">
            <StepSlide
              step={steps[stepIndex]}
              stepIndex={stepIndex}
              totalSteps={totalSteps}
              question={question}
              isFirst={isFirst}
              isLast={isLast}
              studentAnswer={studentAnswer}
            />
          </div>
        </div>

        {/* ── Controls ── */}
        <div className="border-t-2 border-line px-4 pt-3 pb-4 bg-card space-y-3">
          {/* "Practice Again" — prominent on last step if onSimilar provided */}
          {isLast && onSimilar && (
            <Button full onClick={() => { onClose(); onSimilar(); }}>
              <span aria-hidden="true">🔄</span> Practise this concept again
            </Button>
          )}

          {/* Nav row */}
          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={goPrev} disabled={isFirst}>
              <span aria-hidden="true">◀</span> Back
            </Button>
            <Button variant="secondary" onClick={() => setIsPaused((p) => !p)}>
              {isPaused ? <><span aria-hidden="true">▶</span> Play</> : <><span aria-hidden="true">⏸</span> Pause</>}
            </Button>
            {isLast ? (
              <Button className="flex-1" variant={onSimilar ? 'secondary' : 'primary'} onClick={onClose}>
                Got it! <span aria-hidden="true">✓</span>
              </Button>
            ) : (
              <Button className="flex-1" onClick={goNext}>
                Next <span aria-hidden="true">▶</span>
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
