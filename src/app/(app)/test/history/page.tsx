'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import LoadFailed from '@/components/ui/LoadFailed';
import PageHeader from '@/components/ui/PageHeader';
import TestHistoryView, { type TestSummary } from './TestHistoryView';
import TestHistorySkeleton from './TestHistorySkeleton';

export default function TestHistoryPage() {
  const router = useRouter();
  const [tests,   setTests]   = useState<TestSummary[]>([]);
  const [loading, setLoading] = useState(true);
  // A request that did not come back: a kind "try again", never "No tests yet".
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const id = localStorage.getItem('mathspark_student_id');
    if (!id) { router.replace('/start'); return; }
    let live = true;
    setLoading(true);
    setFailed(false);
    fetch('/api/mock-tests/history')
      .then((r) => { if (!r.ok) throw new Error(`mock-tests/history ${r.status}`); return r.json(); })
      .then((data: TestSummary[]) => { if (live) setTests(data); })
      .catch((err) => {
        logError('[test/history] fetch', err);
        if (live) setFailed(true);
      })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [attempt]);  // eslint-disable-line react-hooks/exhaustive-deps

  const onBack = () => (window.history.length > 1 ? router.back() : router.push('/test'));

  if (loading) {
    return <TestHistorySkeleton />;
  }

  if (failed) {
    return (
      <LoadFailed
        layout="shell"
        header={<PageHeader title="Test history" onBack={onBack} backLabel="Back" />}
        onRetry={() => setAttempt((n) => n + 1)}
      />
    );
  }

  return (
    <TestHistoryView
      tests={tests}
      onBack={onBack}
    />
  );
}
