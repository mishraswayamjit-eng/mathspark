'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Confetti from '@/components/Confetti';
import ResultsView, { type ShareInfo } from './ResultsView';
import ResultsSkeleton from './ResultsSkeleton';
import type { MockTestDetail } from '@/types';
import { logError } from '@/lib/logger';
import LoadFailed from '@/components/ui/LoadFailed';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';

// Test results. This page loads the graded test and sends a child whose test
// is not graded back where they belong; ResultsView works out the breakdown
// and draws it. A test that is not this child's to open (401/403/404) goes back to
// Tests; a request that does not come back shows the kind "try again" state.

const GO_BACK_STATUSES = [401, 403, 404];

export default function TestResultsPage() {
  const router  = useRouter();
  const { testId } = useParams<{ testId: string }>();

  const [test,          setTest]         = useState<MockTestDetail | null>(null);
  const [loading,       setLoading]      = useState(true);
  const [showConfetti,  setShowConfetti] = useState(false);
  const [showShare,     setShowShare]    = useState(false);
  const [shareInfo,     setShareInfo]    = useState<ShareInfo>({ studentId: '', studentName: '' });
  const [loadFailed,    setLoadFailed]   = useState(false);
  const [loadAttempt,   setLoadAttempt]  = useState(0);

  useEffect(() => {
    setShareInfo({
      studentId:      localStorage.getItem('mathspark_student_id')      ?? '',
      studentName:    localStorage.getItem('mathspark_student_name')    ?? '',
    });

    let live = true;
    async function load() {
      setLoadFailed(false);
      try {
        const res = await fetch(`/api/mock-tests/${testId}`, { cache: 'no-store' });
        if (GO_BACK_STATUSES.includes(res.status)) { router.replace('/test'); return; }
        if (!res.ok) throw new Error(`mock-tests ${res.status}`);
        const data: MockTestDetail = await res.json();
        if (!live) return;
        // Results exist only for a graded test: one still open goes back to it,
        // one ended without a score goes back to the Tests screen.
        if (data.status !== 'completed') {
          router.replace(data.status === 'in_progress' ? `/test/${testId}` : '/test');
          return;
        }
        setTest(data);
        if (data.totalQuestions > 0 && (data.score ?? 0) / data.totalQuestions >= 0.8) {
          setShowConfetti(true);
        }
        setLoading(false);
      } catch (err) {
        logError('[test/results] fetch', err);
        if (live) setLoadFailed(true);
      }
    }
    load();
    return () => { live = false; };
  }, [testId, loadAttempt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadFailed) {
    return (
      <LoadFailed
        layout="shell"
        header={<PageHeader title="Your results" backHref="/test" backLabel="Back to tests" />}
        onRetry={() => setLoadAttempt((n) => n + 1)}
      >
        <Button variant="secondary" full href="/test">Back to Tests</Button>
      </LoadFailed>
    );
  }

  if (loading || !test) {
    return <ResultsSkeleton />;
  }

  return (
    <>
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}
      <ResultsView
        test={test}
        shareInfo={shareInfo}
        showShare={showShare}
        onOpenShare={() => setShowShare(true)}
        onCloseShare={() => setShowShare(false)}
      />
    </>
  );
}
