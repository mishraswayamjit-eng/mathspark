'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { logError } from '@/lib/logger';
import { useParams, useRouter } from 'next/navigation';
import KatexRenderer from '@/components/KatexRenderer';
import QuestionDiagram from '@/components/diagrams/QuestionDiagram';
import FigureView from '@/components/figures/FigureView';
import WorkPane from '@/components/figures/WorkPane';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card, { cardClass } from '@/components/ui/Card';
import IconButton from '@/components/ui/IconButton';
import TestSessionLoading from './loading';
import type { MockTestDetail, MockTestResponse, AnswerKey } from '@/types';

// ── Timer hook ────────────────────────────────────────────────────────────────

/**
 * Counts down to `endsAtLocalMs`, a moment on this device's clock worked out
 * from the time the server said was left when the test loaded. The device's
 * own date and time setting therefore never changes how long the child gets.
 */
function useTestTimer(endsAtLocalMs: number | null) {
  const [remaining, setRemaining] = useState<number | null>(null);

  useEffect(() => {
    if (endsAtLocalMs === null) return;
    const tick = () => {
      setRemaining(Math.max(0, endsAtLocalMs - Date.now()));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAtLocalMs]);

  return remaining;
}

/** What GET /api/mock-tests/[testId] returns: the test plus the server's clock. */
type LoadedTest = MockTestDetail & { remainingMs?: number; serverNow?: string };

/** Saves are retried this many times before a submit gives up and asks the child to try again. */
const SAVE_RETRIES = 4;

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

// ── Question navigator ────────────────────────────────────────────────────────

function QuestionNavigator({
  responses,
  current,
  onJump,
  onClose,
}: {
  responses: MockTestResponse[];
  current: number;
  onJump: (n: number) => void;
  onClose: () => void;
}) {
  return (
    // Tapping outside the sheet closes it; so do the × button and the Escape key (see the page).
    <div className="fixed inset-0 z-[80] bg-ink/60 flex items-end" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="navigator-title"
        className="w-full max-w-lg mx-auto bg-card rounded-t-card border-t-2 border-ink p-4 pb-8 max-h-[70vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 id="navigator-title" className="text-title text-ink">Question Navigator</h3>
          <IconButton label="Close the question navigator" onClick={onClose}>×</IconButton>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap gap-x-3 gap-y-1 mb-4 text-caption text-ink">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-action inline-block" aria-hidden="true" /> Answered</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-hint border-2 border-hint-ink inline-block" aria-hidden="true" /> Flagged</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-card border-2 border-line inline-block" aria-hidden="true" /> Unanswered</span>
        </div>

        <div className="grid grid-cols-6 gap-2 justify-items-center">
          {responses.map((r) => {
            const n = r.questionNumber;
            const isAnswered = !!r.selectedAnswer;
            const isFlagged  = r.flagged;
            const isCurrent  = n === current;

            const circleCls = isCurrent
              ? 'bg-card text-ink border-2 border-ink shadow-hard-xs scale-110'
              : isFlagged
              ? 'bg-hint text-hint-ink border-2 border-hint-ink'
              : isAnswered
              ? 'bg-action text-card border-2 border-action'
              : 'bg-card text-ink-muted border-2 border-line';
            const state = isFlagged ? 'flagged' : isAnswered ? 'answered' : 'unanswered';

            return (
              <button
                key={n}
                type="button"
                onClick={() => { onJump(n); onClose(); }}
                aria-label={`Question ${n}, ${state}`}
                aria-current={isCurrent ? 'true' : undefined}
                className={`w-12 h-12 rounded-full flex items-center justify-center text-label font-extrabold transition-colors ${circleCls}`}
              >
                {n}
              </button>
            );
          })}
        </div>

        <div className="mt-4 pt-4 border-t-2 border-line flex flex-wrap gap-x-3 gap-y-1 text-caption text-ink-muted">
          <span>Answered: {responses.filter((r) => r.selectedAnswer).length}/{responses.length}</span>
          <span>Flagged: {responses.filter((r) => r.flagged).length}</span>
          <span>Unanswered: {responses.filter((r) => !r.selectedAnswer).length}</span>
        </div>
      </div>
    </div>
  );
}

// ── Submit modal ──────────────────────────────────────────────────────────────

function SubmitModal({
  responses,
  onCancel,
  onConfirm,
  submitting,
}: {
  responses: MockTestResponse[];
  onCancel: () => void;
  onConfirm: () => void;
  submitting: boolean;
}) {
  const answered   = responses.filter((r) => r.selectedAnswer).length;
  const flagged    = responses.filter((r) => r.flagged).length;
  const unanswered = responses.length - answered;

  return (
    <div className="fixed inset-0 z-[90] bg-ink/60 flex items-center justify-center px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-title"
        className={cardClass({ pad: 'lg', pop: true, className: 'w-full max-w-sm space-y-4' })}
      >
        <h3 id="submit-title" className="text-heading text-ink text-center">Ready to submit?</h3>
        <p className="text-caption text-ink-muted text-center -mt-2">Your answers will be graded after submission.</p>

        <div className="bg-soft rounded-control p-4 space-y-2">
          <div className="flex justify-between text-label">
            <span className="text-ink-muted">Questions attempted</span>
            <span className="text-action">{answered}/{responses.length}</span>
          </div>
          <div className="flex justify-between text-label">
            <span className="text-ink-muted">Flagged for review</span>
            <span className="text-hint-ink">{flagged}</span>
          </div>
          <div className="flex justify-between text-label">
            <span className="text-ink-muted">Unanswered</span>
            <span className="text-ink">{unanswered}</span>
          </div>
        </div>

        {unanswered > 0 && (
          <p className="text-hint-ink text-caption text-center">
            <span aria-hidden="true">⚠️ </span>You have {unanswered} unanswered question{unanswered !== 1 ? 's' : ''}.
          </p>
        )}

        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={onCancel}>
            Cancel
          </Button>
          <Button className="flex-1 !px-2" onClick={onConfirm} loading={submitting}>
            Submit test ✓
          </Button>
        </div>
      </div>
    </div>
  );
}

/** The kind of test, for the header (the words the Tests screen uses). */
function testTitle(type: string): string {
  if (type === 'quick') return 'Quick test';
  if (type === 'ipm') return 'Full mock';
  if (type === 'pyq') return 'Past paper';
  return 'Test';
}

// ── Main engine ────────────────────────────────────────────────────────────────

export default function TestEnginePage() {
  const router = useRouter();
  const { testId } = useParams<{ testId: string }>();

  const [test,           setTest]           = useState<MockTestDetail | null>(null);
  const [responses,      setResponses]      = useState<MockTestResponse[]>([]);
  const [currentNum,     setCurrentNum]     = useState(1);
  const [loading,        setLoading]        = useState(true);
  const [showNavigator,  setShowNavigator]  = useState(false);
  const [showSubmitModal,setShowSubmitModal] = useState(false);
  const [showQuitModal,  setShowQuitModal]  = useState(false);
  const [ending,         setEnding]         = useState(false);
  const [endError,       setEndError]       = useState('');
  const [submitting,     setSubmitting]     = useState(false);
  const [submitError,    setSubmitError]    = useState('');
  const [autoSubmitted,  setAutoSubmitted]  = useState(false);
  const [isOffline,      setIsOffline]      = useState(false);
  const [endsAtLocalMs,  setEndsAtLocalMs]  = useState<number | null>(null);

  const questionStartRef = useRef<number>(Date.now());
  const currentNumRef    = useRef(1);
  const patchQueueRef    = useRef<Array<() => Promise<void>>>([]);
  const flushPromiseRef  = useRef<Promise<void> | null>(null);

  // Load test data
  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`/api/mock-tests/${testId}`, { cache: 'no-store' });
        if (!res.ok) { router.replace('/test'); return; }
        const data: LoadedTest = await res.json();
        if (data.status === 'completed') {
          router.replace(`/test/${testId}/results`);
          return;
        }
        // Ended without a score (or closed after its time ran out): nothing to sit.
        if (data.status === 'abandoned') {
          router.replace('/test');
          return;
        }
        setTest(data);
        setResponses(data.responses);
        // The server's count of the time left; the device clock only measures from now.
        const leftMs = typeof data.remainingMs === 'number'
          ? data.remainingMs
          : Math.max(0, new Date(data.startedAt).getTime() + data.timeLimitMs - Date.now());
        setEndsAtLocalMs(Date.now() + leftMs);

        // Jump to first unanswered question
        const firstUnanswered = data.responses.find((r) => !r.selectedAnswer);
        if (firstUnanswered) {
          setCurrentNum(firstUnanswered.questionNumber);
          currentNumRef.current = firstUnanswered.questionNumber;
        }

        setLoading(false);
      } catch {
        router.replace('/test');
      }
    }
    load();
  }, [testId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Timer
  const remaining = useTestTimer(endsAtLocalMs);

  // Auto-submit when time runs out
  useEffect(() => {
    if (remaining === 0 && !autoSubmitted && test && !loading) {
      setAutoSubmitted(true);
      handleSubmit();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, autoSubmitted, test, loading]);

  // Flush PATCH queue — peek first, only shift on success so offline items stay for retry.
  // While a flush is running, every caller gets that same flush to wait on, so a
  // submit can never overtake the last answer's save.
  const flushQueue = useCallback((): Promise<void> => {
    if (flushPromiseRef.current) return flushPromiseRef.current;
    if (patchQueueRef.current.length === 0) return Promise.resolve();
    const run = (async () => {
      try {
        while (patchQueueRef.current.length > 0) {
          const fn = patchQueueRef.current[0]; // peek — don't remove yet
          try {
            await fn();
            patchQueueRef.current.shift(); // remove only after confirmed success
          } catch {
            break; // network gone — leave item at front, stop until reconnect
          }
        }
      } finally {
        flushPromiseRef.current = null;
      }
    })();
    flushPromiseRef.current = run;
    return run;
  }, []);

  // Waits until every queued save has reached the server, retrying failed saves
  // a few times. True when the queue is empty.
  const drainQueue = useCallback(async (): Promise<boolean> => {
    for (let attempt = 0; attempt <= SAVE_RETRIES; attempt++) {
      await flushQueue();
      if (patchQueueRef.current.length === 0) return true;
      if (attempt < SAVE_RETRIES) {
        await new Promise<void>((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
      }
    }
    return patchQueueRef.current.length === 0;
  }, [flushQueue]);

  // Retry queued saves when connectivity returns; track offline state for banner
  useEffect(() => {
    function handleOnline()  { setIsOffline(false); flushQueue(); }
    function handleOffline() { setIsOffline(true); }
    window.addEventListener('online',  handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online',  handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushQueue]);

  // Save response (debounced via queue)
  const saveResponse = useCallback((questionNumber: number, data: {
    selectedAnswer?: string | null;
    flagged?: boolean;
    additionalTimeMs?: number;
  }) => {
    patchQueueRef.current.push(() =>
      fetch(`/api/mock-tests/${testId}/response`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ questionNumber, ...data }),
      }).then((res) => {
        if (res.ok) return;
        // The server will never take this save (the test is over, its time is up,
        // or the request is bad): drop it rather than block every save behind it.
        if (res.status === 400 || res.status === 403 || res.status === 404 || res.status === 409) return;
        throw new Error(`PATCH failed: ${res.status}`);
      })
    );
    flushQueue();
  }, [testId, flushQueue]);

  // Navigate to a question
  function navigateTo(num: number) {
    if (!test || num < 1 || num > test.totalQuestions) return;
    // Track time on current question — always record (even sub-second)
    const elapsed = Date.now() - questionStartRef.current;
    if (elapsed > 0) {
      saveResponse(currentNumRef.current, { additionalTimeMs: elapsed });
    }
    questionStartRef.current = Date.now();
    currentNumRef.current = num;
    setCurrentNum(num);
  }

  // Select answer
  function selectAnswer(questionNumber: number, answer: AnswerKey) {
    // Compute toggle from current state once so both UI and server get the same value
    const current = responses.find((r) => r.questionNumber === questionNumber);
    const newSelection = current?.selectedAnswer === answer ? null : answer;
    setResponses((prev) => prev.map((r) =>
      r.questionNumber === questionNumber ? { ...r, selectedAnswer: newSelection } : r,
    ));
    saveResponse(questionNumber, { selectedAnswer: newSelection });
  }

  // Toggle flag
  function toggleFlag(questionNumber: number) {
    // Compute toggle from current state once so both UI and server get the same value
    const current = responses.find((r) => r.questionNumber === questionNumber);
    const newFlagged = !current?.flagged;
    setResponses((prev) => prev.map((r) =>
      r.questionNumber === questionNumber ? { ...r, flagged: newFlagged } : r,
    ));
    saveResponse(questionNumber, { flagged: newFlagged });
  }

  // End the test without a score, so a different one can be started.
  async function handleEndTest() {
    setEnding(true);
    setEndError('');
    try {
      const res = await fetch(`/api/mock-tests/${testId}/abandon`, { method: 'POST' });
      if (!res.ok) throw new Error('abandon was not accepted');
      router.replace('/test');
    } catch (err) {
      logError('[test] end test', err);
      setEndError("We couldn't end the test just now. Please check your connection and try again.");
      setEnding(false);
    }
  }

  // Submit
  async function handleSubmit() {
    if (submitting) return;
    setShowSubmitModal(false);
    setSubmitting(true);
    setSubmitError('');
    // Record final time on current question, behind every answer still queued
    const elapsed = Date.now() - questionStartRef.current;
    if (elapsed > 0) {
      saveResponse(currentNumRef.current, { additionalTimeMs: elapsed });
      questionStartRef.current = Date.now();
    }
    // Every answer must reach the server before the test is graded
    const saved = await drainQueue();
    if (!saved) {
      logError('[test/submit] answers still unsaved', new Error(`${patchQueueRef.current.length} saves pending`));
      setSubmitError("We couldn't save all your answers yet. Please check your connection and tap Try again.");
      setSubmitting(false);
      return;
    }
    try {
      const res = await fetch(`/api/mock-tests/${testId}/submit`, { method: 'POST' });
      if (!res.ok) throw new Error('Submission failed');
      router.push(`/test/${testId}/results`);
    } catch {
      setSubmitError("We couldn't submit your test — please check your connection and try again.");
      setSubmitting(false);
    }
  }

  // Escape closes whichever dialog is open (the same as its own close or cancel button).
  useEffect(() => {
    if (!showNavigator && !showSubmitModal && !showQuitModal) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (showNavigator) setShowNavigator(false);
      else if (showSubmitModal) setShowSubmitModal(false);
      else if (!ending) setShowQuitModal(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showNavigator, showSubmitModal, showQuitModal, ending]);

  if (loading || !test) {
    return <TestSessionLoading />;
  }

  const currentResponse = responses.find((r) => r.questionNumber === currentNum);
  const currentQuestion = currentResponse?.question;
  if (!currentResponse || !currentQuestion) return null;

  const answered   = responses.filter((r) => r.selectedAnswer).length;
  const totalQ     = test.totalQuestions;

  // Timer: a yellow chip for the last 10 minutes, pulsing in the last minute.
  const timerColor = remaining !== null && remaining <= 600_000
    ? 'text-hint-ink bg-hint rounded-full px-2 py-0.5'
    : 'text-white';
  const timerPulse = remaining !== null && remaining <= 60_000 ? 'animate-pulse' : '';

  const options: Array<{ key: AnswerKey; text: string }> = [
    { key: 'A', text: currentQuestion.option1 },
    { key: 'B', text: currentQuestion.option2 },
    { key: 'C', text: currentQuestion.option3 },
    { key: 'D', text: currentQuestion.option4 },
  ];

  // The figure the question needs (givens only; the server sends nothing else during a test).
  const figure = currentQuestion.visual && currentQuestion.visual.figure ? currentQuestion.visual.figure : null;

  return (
    // Phones and tablets: the usual single column. Wide screens: the test leaves
    // the shell's column (`data-wide`, see PageColumn) for 60rem, in two panels.
    <div data-wide="" className="min-h-screen bg-paper flex flex-col max-w-lg mx-auto lg:max-w-[60rem]">
      {/* ── Top bar: leave, the kind of test, how many are done, the clock ── */}
      <PageHeader
        title={testTitle(test.type)}
        onBack={() => setShowQuitModal(true)}
        backLabel="Exit test"
        right={
          <div className="flex items-center gap-3 shrink-0">
            {/* A count of answers given, not a score */}
            <span className="text-caption text-white/70">
              <span aria-hidden="true">✎ </span>
              <span className="sr-only">Answered </span>
              {answered}/{totalQ}
            </span>
            {remaining !== null && (
              <span role="timer" className={`text-label font-extrabold tabular-nums ${timerColor} ${timerPulse}`}>
                <span aria-hidden="true">⏱ </span>
                <span className="sr-only">Time left </span>
                {formatTime(remaining)}
              </span>
            )}
          </div>
        }
      />

      {/* How much of the test is answered */}
      <div className="h-2 bg-soft border-b-2 border-line flex-shrink-0" aria-hidden="true">
        <div
          className="h-full bg-action transition-[width] duration-500"
          style={{ width: `${(answered / totalQ) * 100}%` }}
        />
      </div>

      {/* Offline banner */}
      {isOffline && (
        <div role="status" className="bg-hint text-hint-ink text-caption text-center py-2 px-4 flex-shrink-0">
          <span aria-hidden="true">⚠️ </span>No internet — answers queued, will sync on reconnect
        </div>
      )}

      {/* Submit trouble banner */}
      {submitError && (
        <div role="alert" className="bg-hint text-hint-ink text-caption py-2 px-4 flex-shrink-0 flex items-center justify-center gap-3">
          <span>{submitError}</span>
          <Button variant="secondary" className="flex-shrink-0" onClick={() => { handleSubmit(); }} disabled={submitting}>
            Try again
          </Button>
        </div>
      )}

      {/* ── Question area ────────────────────────────────────────────────── */}
      {/* Wide screens: question and options (left), figure and pencil pad (right) */}
      <div className="flex-1 px-4 pt-4 pb-24 overflow-y-auto lg:overflow-visible lg:grid lg:grid-cols-2 lg:gap-5 lg:items-start lg:px-5 lg:pt-5">
        <div className="min-w-0">
        {/* Q# + difficulty + flag */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className="ui-chip">Q{currentNum}</span>
            <span className="text-caption text-ink-muted">{currentQuestion.difficulty}</span>
          </div>
          <button
            type="button"
            onClick={() => toggleFlag(currentNum)}
            aria-pressed={currentResponse.flagged}
            className={`min-h-[48px] flex items-center gap-1 text-label font-extrabold px-4 rounded-full border-2 transition-colors ${
              currentResponse.flagged
                ? 'bg-hint border-hint-ink text-hint-ink'
                : 'bg-card border-line text-ink-muted hover:border-hint-ink hover:text-hint-ink'
            }`}
          >
            <span aria-hidden="true">🚩</span> {currentResponse.flagged ? 'Flagged' : 'Flag'}
          </button>
        </div>

        {/* Question text */}
        <Card pop className="mb-4">
          <p className="text-ink text-question">
            {currentQuestion.questionText}
          </p>
          {currentQuestion.questionLatex && (
            <div className="mt-2">
              <KatexRenderer latex={currentQuestion.questionLatex} />
            </div>
          )}
          {/* Diagram (if this question has an associated figure) */}
          {!(currentQuestion.visual && currentQuestion.visual.figure) && <QuestionDiagram questionId={currentQuestion.id} />}
        </Card>

        {/* The question's figure (phones and tablets; wide screens show it in the side pane).
            Nothing is shown here for a question with no figure. */}
        {figure && (
          <Card pad="sm" className="lg:hidden mb-4">
            <FigureView spec={figure} />
          </Card>
        )}

        {/* Options */}
        <div className="space-y-3">
          {options.map(({ key, text }) => {
            const isSelected = currentResponse.selectedAnswer === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => selectAnswer(currentNum, key)}
                aria-pressed={isSelected}
                className={`w-full text-left rounded-control p-4 border-2 text-body font-bold transition-[colors,border-color,transform] duration-150 active:scale-[0.98] min-h-[56px] flex items-center gap-3 ${
                  isSelected
                    ? 'bg-soft border-action text-ink'
                    : 'bg-card border-line text-ink hover:border-ink'
                }`}
              >
                <span className={`w-8 h-8 rounded-full flex-shrink-0 flex items-center justify-center text-label font-extrabold border-2 ${
                  isSelected
                    ? 'bg-action border-action text-card'
                    : 'bg-soft border-line text-ink'
                }`}>
                  {key}
                </span>
                <span className="leading-snug">{text}</span>
              </button>
            );
          })}
        </div>
        </div>

        {/* ── Side pane (wide screens): the figure and a pencil pad. A test never shows hints or steps. ── */}
        <aside className={cardClass({ className: 'hidden lg:block lg:sticky lg:top-[92px] lg:max-h-[calc(100vh-172px)] lg:overflow-y-auto' })}>
          <WorkPane
            key={currentQuestion.id}
            question={currentQuestion}
            stage="answering"
            mode="test"
          />
        </aside>
      </div>

      {/* ── Bottom navigation bar ────────────────────────────────────────── */}
      <div className="fixed bottom-0 left-0 right-0 z-[60] bg-card border-t-2 border-ink pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-lg mx-auto px-4 py-3 flex gap-3 lg:max-w-[60rem] lg:px-5">
        <Button
          variant="secondary"
          onClick={() => navigateTo(currentNum - 1)}
          disabled={currentNum === 1}
          aria-label="Previous question"
        >
          ←
        </Button>

        <Button variant="secondary" className="flex-1 min-w-0 !px-2 !text-label" onClick={() => setShowNavigator(true)}>
          Q{currentNum}/{totalQ} · {answered} answered
        </Button>

        {currentNum === totalQ ? (
          <Button onClick={() => setShowSubmitModal(true)}>
            Submit ✓
          </Button>
        ) : (
          <Button onClick={() => navigateTo(currentNum + 1)}>
            Next →
          </Button>
        )}
      </div>
      </div>

      {/* Navigator overlay */}
      {showNavigator && (
        <QuestionNavigator
          responses={responses}
          current={currentNum}
          onJump={navigateTo}
          onClose={() => setShowNavigator(false)}
        />
      )}

      {/* Submit modal */}
      {showSubmitModal && (
        <SubmitModal
          responses={responses}
          onCancel={() => setShowSubmitModal(false)}
          onConfirm={handleSubmit}
          submitting={submitting}
        />
      )}

      {/* Quit confirmation modal */}
      {showQuitModal && (
        <div className="fixed inset-0 z-[90] bg-ink/60 flex items-center justify-center px-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quit-title"
            className={cardClass({ pad: 'lg', pop: true, className: 'w-full max-w-sm space-y-4' })}
          >
            <h3 id="quit-title" className="text-heading text-ink text-center">Leave the test?</h3>
            <p className="text-ink-muted text-label text-center">
              You can come back and finish it later (the clock keeps running), or end it now.
            </p>
            <div className="flex gap-3">
              <Button className="flex-1 !px-2" onClick={() => setShowQuitModal(false)}>
                Keep going
              </Button>
              <Button variant="secondary" className="flex-1 !px-2" onClick={() => router.push('/test')} disabled={ending}>
                Leave for now
              </Button>
            </div>
            <button
              type="button"
              onClick={handleEndTest}
              disabled={ending}
              className="w-full min-h-[48px] rounded-control border-2 border-line bg-card text-body font-extrabold text-ink-muted hover:border-ink hover:text-ink transition-colors disabled:opacity-60"
            >
              {ending ? 'Ending…' : 'End this test (no score)'}
            </button>
            {endError && <p role="alert" className="text-ink-muted text-label text-center">{endError}</p>}
          </div>
        </div>
      )}

      {/* Submitting overlay */}
      {submitting && (
        <div role="status" className="fixed inset-0 z-[100] bg-card/90 flex items-center justify-center">
          <div className="text-center space-y-3">
            <div className="w-12 h-12 border-4 border-line border-t-action rounded-full animate-spin mx-auto" aria-hidden="true" />
            <p className="text-body font-extrabold text-ink">Grading your test…</p>
          </div>
        </div>
      )}
    </div>
  );
}
