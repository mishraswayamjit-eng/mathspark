'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import TestHistoryView, { type TestSummary } from './TestHistoryView';
import TestHistorySkeleton from './TestHistorySkeleton';

export default function TestHistoryPage() {
  const router = useRouter();
  const [tests,   setTests]   = useState<TestSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const id = localStorage.getItem('mathspark_student_id');
    if (!id) { router.replace('/start'); return; }
    fetch('/api/mock-tests/history')
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((data: TestSummary[]) => { setTests(data); setLoading(false); })
      .catch((err) => { logError('[test/history] fetch tests', err); setLoading(false); });
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) {
    return <TestHistorySkeleton />;
  }

  return (
    <TestHistoryView
      tests={tests}
      onBack={() => (window.history.length > 1 ? router.back() : router.push('/test'))}
    />
  );
}
