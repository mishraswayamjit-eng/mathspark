'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { usePastPapersEnabled } from '@/components/pastPapers/PastPapersSetting';
import TestHubView, { type OpenTest, type PastPaper, type StartBody, type Busy } from './TestHubView';

// Three kinds of test, and no more:
//   quick  a short check across many topics
//   ipm    a full mock built to the shape of the real paper
//   pyq    a real past paper for the child's grade, in the paper's own order

// ── What the server tells this page ───────────────────────────────────────────

interface TestsInfo {
  grade?: number;
  pastPapers?: PastPaper[];
  inProgress?: OpenTest | null;
}

// ── Component ──────────────────────────────────────────────────────────────────

export default function TestConfigPage() {
  const router = useRouter();
  const { student } = useStudent();
  const pastPapersOn = usePastPapersEnabled();

  const [grade,        setGrade]        = useState<number>(student ? student.grade : 4);
  const [pastPapers,   setPastPapers]   = useState<PastPaper[] | null>(null);
  const [openTest,     setOpenTest]     = useState<OpenTest | null>(null);
  const [pendingStart, setPendingStart] = useState<StartBody | null>(null);
  const [busy,         setBusy]         = useState<Busy>(null);
  const [ending,       setEnding]       = useState(false);
  const [error,        setError]        = useState('');

  // The child's grade, the real papers that grade can sit, and any test still open.
  useEffect(() => {
    if (!localStorage.getItem('mathspark_student_id')) { router.replace('/start'); return; }
    let alive = true;
    fetch('/api/mock-tests')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: TestsInfo | null) => {
        if (!alive) return;
        if (!data) { setPastPapers([]); return; }
        if (typeof data.grade === 'number') setGrade(data.grade);
        setPastPapers(Array.isArray(data.pastPapers) ? data.pastPapers : []);
        if (data.inProgress) setOpenTest(data.inProgress);
      })
      .catch((err) => {
        logError('[test] could not load the tests', err);
        if (alive) setPastPapers([]);
      });
    return () => { alive = false; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  // Creates a test and opens it. `replace` ends the open test first.
  async function createTest(body: StartBody, replace: boolean) {
    setError('');
    try {
      const res = await fetch('/api/mock-tests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(replace ? { type: body.type, year: body.year, replace: true } : body),
      });
      if (!res.ok) {
        const failure = await res.json().catch(() => null);
        if (res.status === 401) throw new Error('Session expired — please log in again.');
        if (res.status === 429) throw new Error('Too many tests created. Wait a minute and try again.');
        // Only the server's plain-language answers to a bad request (400) or a test that is
        // switched off (403, PAST_PAPERS_ENABLED) reach the child; anything else gets the
        // friendly message.
        const said = failure && typeof failure.error === 'string' ? failure.error : '';
        const plain = res.status === 400 || res.status === 403;
        throw new Error(plain && said ? said : "We couldn't set up that test. Please try again.");
      }
      const { testId } = await res.json();
      router.push(`/test/${testId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't finish that. Please try again!");
      setBusy(null);
    }
  }

  // A test is already open: ask before swapping it for a new one.
  function start(body: StartBody) {
    if (busy !== null) return;
    if (openTest) {
      setPendingStart(body);
      return;
    }
    setBusy(body.type === 'pyq' && body.year ? body.year : body.type === 'ipm' ? 'ipm' : 'quick');
    createTest(body, false);
  }

  // End the open test without a score.
  async function endOpenTest() {
    if (!openTest) return;
    setEnding(true);
    setError('');
    try {
      const res = await fetch(`/api/mock-tests/${openTest.testId}/abandon`, { method: 'POST' });
      if (!res.ok) throw new Error('abandon was not accepted');
      setOpenTest(null);
    } catch (err) {
      logError('[test] end open test', err);
      setError("We couldn't end that test just now. Please check your connection and try again.");
    }
    setEnding(false);
  }

  // From the dialog: end the open test and start the one that was asked for.
  async function endAndStartPending() {
    const body = pendingStart;
    if (!body) return;
    setEnding(true);
    setPendingStart(null);
    setOpenTest(null);
    await createTest(body, true);
    setEnding(false);
  }

  return (
    <TestHubView
      grade={grade}
      pastPapersOn={pastPapersOn}
      pastPapers={pastPapers}
      openTest={openTest}
      pendingStart={pendingStart}
      busy={busy}
      ending={ending}
      error={error}
      onStart={start}
      onCarryOn={(testId) => router.push(`/test/${testId}`)}
      onEndOpenTest={() => { endOpenTest(); }}
      onEndAndStartPending={() => { endAndStartPending(); }}
      onCancelPending={() => setPendingStart(null)}
    />
  );
}
