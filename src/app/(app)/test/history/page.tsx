'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { logError } from '@/lib/logger';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import { masteryBand } from '@/lib/masteryBand';
import TestHistoryLoading from './loading';

interface TestSummary {
  id: string;
  type: string;
  totalQuestions: number;
  timeLimitMs: number;
  startedAt: string;
  completedAt?: string | null;
  score?: number | null;
  accuracy?: number | null;
  status: string;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** The kind of test, in the words the Tests screen uses. */
function typeLabel(type: string): string {
  if (type === 'quick') return 'Quick test';
  if (type === 'half') return 'Half paper';
  if (type === 'ipm') return 'Full mock';
  if (type === 'pyq') return 'Past paper';
  if (type === 'mega') return 'Mega final';
  return 'Full paper';
}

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

  const completed = tests.filter((t) => t.status === 'completed');
  // The list comes newest first; the trend shows the newest 8, oldest on the left.
  const trend = completed.slice(0, 8).reverse();

  if (loading) {
    return <TestHistoryLoading />;
  }

  return (
    <div className="min-h-screen bg-paper pb-8">
      <PageHeader
        title="Test history"
        subtitle={`${completed.length} test${completed.length !== 1 ? 's' : ''} completed`}
        onBack={() => (window.history.length > 1 ? router.back() : router.push('/test'))}
        backLabel="Back"
      />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-6">
        {/* Trend chart (≥ 2 completed tests) */}
        {completed.length >= 2 && (
          <Card as="section">
            <h2 className="text-title text-ink mb-3">Score trend</h2>
            <div className="flex items-end gap-2 h-24">
              {trend.map((t) => {
                const h = t.totalQuestions > 0 ? ((t.score ?? 0) / t.totalQuestions) * 100 : 0;
                return (
                  <div key={t.id} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      className={`w-full rounded-t-lg transition-[height] ${masteryBand(h).bar}`}
                      style={{ height: `${Math.max(4, h * 0.72)}px` }}
                    />
                    <span className="text-caption text-ink-muted">{Math.round(h)}%</span>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {/* Tests list */}
        {tests.length === 0 ? (
          <EmptyState
            title="No tests yet"
            line="Take your first test to see your results here!"
            action={{ label: 'Take a test', href: '/test' }}
          />
        ) : (
          <ul className="space-y-3">
            {tests.map((t) => {
              const pct = t.totalQuestions > 0 ? Math.round(((t.score ?? 0) / t.totalQuestions) * 100) : null;
              const isCompleted = t.status === 'completed';
              const inProgress = t.status === 'in_progress';
              const scored = isCompleted && pct != null;
              const band = masteryBand(pct ?? 0, scored);
              const date = formatDate(t.startedAt);
              return (
                <li key={t.id}>
                  <ListRow
                    href={isCompleted ? `/test/${t.id}/results` : inProgress ? `/test/${t.id}` : undefined}
                    title={typeLabel(t.type)}
                    sub={
                      isCompleted && t.score != null
                        ? `${date} · ${t.score}/${t.totalQuestions} · View results`
                        : inProgress
                          ? `${date} · Resume`
                          : date
                    }
                    status={
                      scored
                        ? undefined
                        : { label: inProgress ? 'In progress' : 'Ended (no score)', tone: inProgress ? 'hint' : 'neutral' }
                    }
                    end={
                      scored ? (
                        <span className={`shrink-0 w-14 h-12 rounded-tile border-2 flex items-center justify-center text-label font-extrabold ${band.soft} ${band.border} ${band.text}`}>
                          {`${pct}%`}
                        </span>
                      ) : undefined
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}

        {/* CTA */}
        {tests.length > 0 && (
          <Button full href="/test">
            Take a new test <span aria-hidden="true">📝</span>
          </Button>
        )}
      </div>
    </div>
  );
}
