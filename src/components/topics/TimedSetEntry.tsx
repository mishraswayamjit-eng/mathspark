'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Button from '@/components/ui/Button';
import { logError } from '@/lib/logger';
import { testTypeLabel } from '@/lib/testTypeLabel';
import { usePastPapersEnabled } from '@/components/pastPapers/PastPapersSetting';
import type { TimedSetOffer } from '@/lib/timedSet';

// "Timed set" on a topic page (src/lib/timedSet.ts), beside Practise in both looks: ten
// exam-style questions of this topic, Medium and Hard, against the clock, with the score
// and the worked answers at the end. It starts a timed set (POST /api/mock-tests, type
// `timed`) and opens it on the test screen, which is calm: no hints, no Sparky.
//
// Drawn only when the server offers one (the topic has ten eligible questions); the
// server checks everything again. With a test already open the child chooses: carry on
// with it, or end it (no score) and start this set. No look is named here.

interface OpenTest {
  testId: string;
  type: string;
}

const START_FAILED = "We couldn't set up the timed set. Please try again.";

export default function TimedSetEntry({ offer }: { offer: TimedSetOffer }) {
  const router = useRouter();
  const pastPapersOn = usePastPapersEnabled();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [openTest, setOpenTest] = useState<OpenTest | null>(null);

  /** Stops with a kind line for the child. */
  function fail(line: string) {
    setError(line);
    setBusy(false);
  }

  async function start(replace: boolean) {
    if (busy) return;
    setBusy(true);
    setError('');
    let res: Response;
    try {
      res = await fetch('/api/mock-tests', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(replace ? { type: 'timed', topic: offer.nodeId, replace: true } : { type: 'timed', topic: offer.nodeId }),
      });
    } catch (err) {
      logError('[timed-set] start', err);
      fail("We couldn't reach the server. Please check your connection and try again.");
      return;
    }
    const data: { testId?: unknown; resumed?: unknown; type?: unknown; error?: unknown } | null = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 401) return fail('Please sign in again to start a timed set.');
      if (res.status === 429) return fail('Lots of tests started just now. Wait a few minutes and try again.');
      // Only the server's plain-language answer to a bad request reaches the child.
      return fail(res.status === 400 && data && typeof data.error === 'string' ? data.error : START_FAILED);
    }
    if (!data || typeof data.testId !== 'string') return fail(START_FAILED);
    // Another test is still open: ask before swapping it for this set.
    if (data.resumed === true && !replace) {
      setOpenTest({ testId: data.testId, type: typeof data.type === 'string' ? data.type : '' });
      setBusy(false);
      return;
    }
    router.push(`/test/${data.testId}`);
  }

  return (
    <section aria-labelledby="timed-set-heading" data-testid="topic-timed-set" className="scroll-mt-6">
      <h2 id="timed-set-heading" className="font-display text-title text-ink">Timed set</h2>
      <p className="mt-1 text-label text-ink-muted" data-testid="topic-timed-set-line">
        {`${offer.questions} exam-style questions, Medium and Hard, in ${offer.minutes} minutes. No hints while the clock runs. Your score and the worked answers come at the end.`}
      </p>

      {openTest ? (
        <div role="status" className="mt-3 bg-card border-2 border-line rounded-card p-4 grid gap-3" data-testid="topic-timed-set-open">
          <p className="text-body font-bold text-ink">
            {`You already have a ${testTypeLabel(openTest.type, pastPapersOn).toLowerCase()} open. Carry on with it, or end it (no score) and start this timed set.`}
          </p>
          <div className="grid gap-3 tab:grid-cols-2">
            <Button full href={`/test/${openTest.testId}`} iconEnd="arrow-right">
              Carry on with it
            </Button>
            <Button variant="secondary" full onClick={() => start(true)} loading={busy}>
              End it and start this set
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" full icon="clock" className="mt-3" onClick={() => start(false)} loading={busy}>
          Start timed set
        </Button>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-tile border-2 border-dashed border-hint-ink/50 bg-hint px-4 py-2.5 text-label font-bold text-hint-ink">
          {error}
        </p>
      )}
    </section>
  );
}
