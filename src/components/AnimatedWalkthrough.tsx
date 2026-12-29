'use client';

import { useEffect, useRef, useState, type ReactNode, type RefObject, type TouchEvent } from 'react';
import KatexRenderer from './KatexRenderer';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import Icon from '@/components/ui/Icon';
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
    <WalkthroughSheet label="Solution" onClose={onClose}>
      <div className="px-4 pt-4 pb-8 tab:px-6 tab:pb-6">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="font-display text-title text-ink">Solution</h2>
          <IconButton label="Close" icon="close" onClick={onClose} />
        </div>

        {/* Question (dimmed) */}
        <p className="text-label text-ink-muted font-semibold mb-4 leading-snug">{question.questionText}</p>

        {/* Correct answer */}
        <AnswerBox label="Correct answer" answer={`${question.correctAnswer}: ${correctText}`} celebrate="answer-celebrate 0.6s ease-out">
          {wasWrong && studentAnswer ? (
            <ChoiceNote chose={`${studentAnswer}: ${optionText(question, studentAnswer)}`} misconception={misconText} />
          ) : null}
        </AnswerBox>

        <div className="space-y-3 mt-4">
          {onSimilar && (
            <Button full icon="replay" onClick={() => { onClose(); onSimilar(); }}>
              Practise this concept again
            </Button>
          )}
          <Button full icon="check" variant={onSimilar ? 'secondary' : 'primary'} onClick={onClose}>
            Got it!
          </Button>
        </div>
      </div>
    </WalkthroughSheet>
  );
}

// ── Shared pieces ─────────────────────────────────────────────────────────────

/** The answer, in a green box with an ink outline (and what the child chose, under it). */
function AnswerBox({
  label, answer, celebrate, children,
}: { label: string; answer: string; celebrate: string; children?: ReactNode }) {
  return (
    <div
      className="bg-success-soft border-2 border-ink shadow-hard-sm rounded-card px-4 py-3"
      style={{ animation: celebrate }}
    >
      <p className="text-caption font-extrabold text-ink mb-1 flex items-center gap-1.5">
        <Icon name="check" size={20} tone="success" /> {label}
      </p>
      <p className="text-body font-extrabold text-ink [overflow-wrap:anywhere]">{answer}</p>
      {children}
    </div>
  );
}

/** What the child chose and the common mistake behind it. */
function ChoiceNote({ chose, misconception }: { chose: string; misconception: string }) {
  return (
    <div className="mt-3 pt-3 border-t-2 border-ink/15">
      <p className="text-caption text-retry font-bold [overflow-wrap:anywhere]">You chose {chose}</p>
      {misconception && (
        <p className="text-label font-semibold text-ink mt-1 flex items-start gap-1.5 [overflow-wrap:anywhere]">
          <span className="shrink-0 mt-0.5"><Icon name="lightbulb" size={20} tone="hint" /></span>
          <span className="min-w-0">{misconception}</span>
        </p>
      )}
    </div>
  );
}

/**
 * The walkthrough's sheet (Notebook look). Phone: from the bottom. From a
 * tablet: a card in the middle of the content area, beside the rail. Focus is
 * kept inside it; Escape closes it; focus goes back to the opener.
 */
function WalkthroughSheet({
  label, onClose, children, onTouchStart, onTouchEnd,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  onTouchStart?: (e: TouchEvent) => void;
  onTouchEnd?: (e: TouchEvent) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onClose);
  return (
    <div className="fixed inset-0 z-[100]">
      <div className="absolute inset-0 bg-ink/60" onClick={onClose} aria-hidden="true" />
      <div className="absolute inset-y-0 right-0 left-[var(--shell-left,0px)] flex items-end tab:items-center tab:justify-center tab:p-6 pointer-events-none">
        <div
          ref={ref}
          tabIndex={-1}
          role="dialog"
          aria-modal="true"
          aria-label={label}
          className="pointer-events-auto relative flex flex-col w-full max-h-[92dvh] overflow-hidden bg-card rounded-t-card border-2 border-b-0 border-ink focus:outline-none tab:max-w-[640px] tab:max-h-[88dvh] tab:rounded-card tab:border-b-2 tab:shadow-hard-lg"
          style={{ animation: 'walkthrough-slide-up 0.4s ease-out' }}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Focus into the sheet, Tab and Shift+Tab stay inside, Escape closes, focus returns to the opener. */
function useDialogFocus(ref: RefObject<HTMLElement>, onClose: () => void) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusables = () =>
      Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.getClientRects().length > 0);

    (focusables()[0] ?? node).focus();

    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== 'Tab' || !node) return;
      const list = focusables();
      if (list.length === 0) {
        e.preventDefault();
        node.focus();
        return;
      }
      const first = list[0];
      const last = list[list.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !node.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !node.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, [ref]);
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
      className="px-4 tab:px-6"
      style={{ animation: 'step-crossfade 0.4s ease-out' }}
    >
      {/* Step 1: show dimmed question text */}
      {isFirst && (
        <p className="text-label text-ink-muted font-semibold mb-3 leading-snug flex items-start gap-1.5">
          <span className="shrink-0 mt-0.5"><Icon name="book" size={20} /></span>
          <span className="min-w-0">{question.questionText}</span>
        </p>
      )}

      {/* Step label */}
      <p className="text-caption font-bold text-ink-muted mb-2">
        Step {stepIndex + 1} of {totalSteps}
      </p>

      {/* Step text — word-by-word stagger */}
      <div className="text-question tab:text-title text-ink font-semibold leading-relaxed mb-3 min-h-[56px]">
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
          className="p-3 bg-success-soft border-2 border-ink rounded-control overflow-x-auto"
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
        <div className="mt-4">
          <AnswerBox label="The answer is" answer={`${question.correctAnswer}: ${correctText}`} celebrate="answer-celebrate 0.6s ease-out 0.3s both">
            {wasWrong && studentAnswer ? (
              <ChoiceNote chose={`${studentAnswer}: ${optionText(question, studentAnswer)}`} misconception={misconText} />
            ) : null}
          </AnswerBox>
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
  function handleTouchStart(e: TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
  }

  function handleTouchEnd(e: TouchEvent) {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx < -50) goNext();
    else if (dx > 50) goPrev();
  }

  const pct = Math.round(((stepIndex + 1) / totalSteps) * 100);

  return (
    <WalkthroughSheet label="Watch solution" onClose={onClose} onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-2 tab:px-6 shrink-0">
        <div className="min-w-0">
          <p className="text-caption font-extrabold text-ink-muted flex items-center gap-1.5">
            <Icon name="play" size={18} tone="action" /> Watch Solution
          </p>
          <p className="text-label font-bold text-ink mt-0.5 truncate">{question.subTopic}</p>
        </div>
        <div className="flex items-center gap-2">
          {supported && (
            <IconButton
              label={narrate ? 'Turn narration off' : 'Turn narration on'}
              icon={narrate ? 'sound-on' : 'sound-off'}
              pressed={narrate}
              onClick={toggleNarration}
            />
          )}
          <IconButton label="Close walkthrough" icon="close" onClick={onClose} />
        </div>
      </div>

      {/* ── Progress bar ── */}
      <div className="mx-4 mb-4 h-3 ui-meter shrink-0 tab:mx-6" role="img" aria-label={`Step ${stepIndex + 1} of ${totalSteps}`}>
        <div
          className="h-full bg-action rounded-full transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* ── Step content (scrollable) ── */}
      <div className="flex-1 min-h-0 overflow-y-auto">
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
      <div className="border-t-2 border-ink px-4 pt-3 pb-4 bg-card space-y-3 shrink-0 tab:px-6">
        {/* "Practice Again" — prominent on last step if onSimilar provided */}
        {isLast && onSimilar && (
          <Button full icon="replay" onClick={() => { onClose(); onSimilar(); }}>
            Practise this concept again
          </Button>
        )}

        {/* Nav row */}
        <div className="flex items-center gap-2 min-[360px]:gap-3">
          {/* Below 380px Back and Pause show only their icons (the words stay for screen readers). */}
          <Button variant="secondary" icon="prev-step" className="max-[379px]:!px-3" onClick={goPrev} disabled={isFirst}>
            <span className="max-[379px]:sr-only">Back</span>
          </Button>
          <Button variant="secondary" icon={isPaused ? 'play' : 'pause'} className="max-[379px]:!px-3" onClick={() => setIsPaused((p) => !p)}>
            <span className="max-[379px]:sr-only">{isPaused ? 'Play' : 'Pause'}</span>
          </Button>
          {isLast ? (
            <Button className="flex-1" icon="check" variant={onSimilar ? 'secondary' : 'primary'} onClick={onClose}>
              Got it!
            </Button>
          ) : (
            <Button className="flex-1" iconEnd="next-step" onClick={goNext}>
              Next
            </Button>
          )}
        </div>
      </div>
    </WalkthroughSheet>
  );
}
