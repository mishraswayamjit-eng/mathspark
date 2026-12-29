'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Confetti from '@/components/Confetti';
import ResultsView, { type ShareInfo } from './ResultsView';
import ResultsSkeleton from './ResultsSkeleton';
import type { MockTestDetail } from '@/types';

// Test results. This page loads the graded test and sends a child whose test
// is not graded back where they belong; ResultsView works out the breakdown
// and draws it.

export default function TestResultsPage() {
  const router  = useRouter();
  const { testId } = useParams<{ testId: string }>();

  const [test,          setTest]         = useState<MockTestDetail | null>(null);
  const [loading,       setLoading]      = useState(true);
  const [showConfetti,  setShowConfetti] = useState(false);
  const [showShare,     setShowShare]    = useState(false);
  const [shareInfo,     setShareInfo]    = useState<ShareInfo>({ studentId: '', studentName: '', parentEmail: '' });

  useEffect(() => {
    setShareInfo({
      studentId:      localStorage.getItem('mathspark_student_id')      ?? '',
      studentName:    localStorage.getItem('mathspark_student_name')    ?? '',
      parentEmail:    localStorage.getItem('mathspark_parent_email')    ?? '',
    });

    async function load() {
      try {
        const res = await fetch(`/api/mock-tests/${testId}`, { cache: 'no-store' });
        if (!res.ok) { router.replace('/test'); return; }
        const data: MockTestDetail = await res.json();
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
      } catch {
        router.replace('/test');
      }
    }
    load();
  }, [testId]); // eslint-disable-line react-hooks/exhaustive-deps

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
