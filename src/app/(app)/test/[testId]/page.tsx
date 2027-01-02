'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { logError } from '@/lib/logger';
import { useParams, useRouter } from 'next/navigation';
import TestSessionView from './TestSessionView';
import TestSessionSkeleton from './TestSessionSkeleton';
import LoadFailed from '@/components/ui/LoadFailed';
import Button from '@/components/ui/Button';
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

/** The test is not this child's to open (signed out, someone else's, no such test): back to Tests. */
const GO_BACK_STATUSES = [401, 403, 404];

/** Saves are retried this many times before a submit gives up and asks the child to try again. */
const SAVE_RETRIES = 4;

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
  // The test did not come back (network, server): a kind "try again", not a silent bounce.
  const [loadFailed,     setLoadFailed]     = useState(false);
  const [loadAttempt,    setLoadAttempt]    = useState(0);

  const questionStartRef = useRef<number>(Date.now());
  const currentNumRef    = useRef(1);
  const patchQueueRef    = useRef<Array<() => Promise<void>>>([]);
  const flushPromiseRef  = useRef<Promise<void> | null>(null);

  // Load test data
  useEffect(() => {
    let live = true;
    async function load() {
      setLoadFailed(false);
      try {
        const res = await fetch(`/api/mock-tests/${testId}`, { cache: 'no-store' });
        if (GO_BACK_STATUSES.includes(res.status)) { router.replace('/test'); return; }
        if (!res.ok) throw new Error(`mock-tests ${res.status}`);
        const data: LoadedTest = await res.json();
        if (!live) return;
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
      } catch (err) {
        logError('[test] fetch', err);
        if (live) setLoadFailed(true);
      }
    }
    load();
    return () => { live = false; };
  }, [testId, loadAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Calm, like the test itself: no header, the way on and the way back.
  if (loadFailed) {
    return (
      <LoadFailed layout="shell" onRetry={() => setLoadAttempt((n) => n + 1)}>
        <Button variant="secondary" full href="/test">Back to Tests</Button>
      </LoadFailed>
    );
  }

  if (loading || !test) {
    return <TestSessionSkeleton />;
  }

  const currentResponse = responses.find((r) => r.questionNumber === currentNum);
  const currentQuestion = currentResponse?.question;
  if (!currentResponse || !currentQuestion) return null;

  return (
    <TestSessionView
      type={test.type}
      responses={responses}
      totalQuestions={test.totalQuestions}
      currentNum={currentNum}
      remaining={remaining}
      isOffline={isOffline}
      submitError={submitError}
      submitting={submitting}
      ending={ending}
      endError={endError}
      showNavigator={showNavigator}
      showSubmitModal={showSubmitModal}
      showQuitModal={showQuitModal}
      onExit={() => setShowQuitModal(true)}
      onSelect={selectAnswer}
      onToggleFlag={toggleFlag}
      onNavigate={navigateTo}
      onOpenNavigator={() => setShowNavigator(true)}
      onCloseNavigator={() => setShowNavigator(false)}
      onOpenSubmit={() => setShowSubmitModal(true)}
      onCancelSubmit={() => setShowSubmitModal(false)}
      onSubmit={() => { handleSubmit(); }}
      onKeepGoing={() => setShowQuitModal(false)}
      onLeave={() => router.push('/test')}
      onEndTest={handleEndTest}
    />
  );
}
