import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import ListRow from '@/components/ui/ListRow';
import EmptyState from '@/components/ui/EmptyState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';
import ScoreStamp from '@/components/tests/ScoreStamp';
import { masteryBand } from '@/lib/masteryBand';

// The list of past tests, drawn (every look). The page (history/page.tsx)
// loads the list; this file lays it out. The developer story renders it too.
//
//   Phone: the score trend, then the tests, then "Take a new test".
//   From `tab`: the tests on the left, the trend beside them.

export interface TestSummary {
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

/**
 * A bar's outline and edge: ink outline in Notebook; no outline (same width) and a
 * darker bottom edge in Adventure, like the chart bars on the progress page.
 */
const BAR_OUTLINE = 'border-[color:var(--card-line-strong)] ui-edge-soft [--btn-edge:rgb(var(--color-ink-rgb)_/_0.2)]';

/** Scores of the newest tests as bars on graph paper, oldest on the left, with the same numbers as text. */
function ScoreTrend({ trend }: { trend: TestSummary[] }) {
  const points = trend.map((t) => {
    const h = t.totalQuestions > 0 ? ((t.score ?? 0) / t.totalQuestions) * 100 : 0;
    return { id: t.id, h };
  });
  const said = points.map((p) => `${Math.round(p.h)}%`).join(', ');

  return (
    <Card as="section" aria-labelledby="trend-title" className="grid gap-3">
      <h2 id="trend-title" className="font-display text-title text-ink">Score trend</h2>
      <figure className="m-0 grid gap-2">
        <div className="bg-paper border-2 border-line rounded-tile px-3 pt-3" aria-hidden="true">
          <div className="h-32 flex items-end gap-2 border-b-2 border-line-strong">
            {points.map((p) => (
              <div key={p.id} className="flex-1 h-full flex items-end justify-center min-w-0">
                <div
                  className={`w-full max-w-[44px] rounded-t-note border-2 border-b-0 ${BAR_OUTLINE} transition-[height] ${masteryBand(p.h).bar}`}
                  style={{ height: `${Math.max(3, p.h)}%` }}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-2 py-1.5">
            {points.map((p) => (
              <span key={p.id} className="flex-1 min-w-0 text-center text-caption font-extrabold text-ink-muted tabular-nums">
                {Math.round(p.h)}%
              </span>
            ))}
          </div>
        </div>
        <figcaption className="sr-only">{`Your last ${points.length} test scores, oldest first: ${said}.`}</figcaption>
      </figure>
    </Card>
  );
}

export default function TestHistoryView({ tests, onBack }: { tests: TestSummary[]; onBack: () => void }) {
  const completed = tests.filter((t) => t.status === 'completed');
  // The list comes newest first; the trend shows the newest 8, oldest on the left.
  const trend = completed.slice(0, 8).reverse();

  const list = tests.length === 0 ? (
    <EmptyState
      title="No tests yet"
      line="Take your first test to see your results here!"
      action={{ label: 'Take a test', href: '/test' }}
    />
  ) : (
    <div className="grid gap-5">
      <ul className="grid gap-3">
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
                icon="paper"
                tileClass={scored ? 'bg-card' : 'bg-soft'}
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
                    <span className="shrink-0 px-1">
                      <ScoreStamp band={band.id} size="sm">{`${pct}%`}</ScoreStamp>
                    </span>
                  ) : undefined
                }
              />
            </li>
          );
        })}
      </ul>
      <Button full icon="paper" href="/test" className="tab:w-auto tab:justify-self-start">
        Take a new test
      </Button>
    </div>
  );

  return (
    <WidePage className="min-h-screen bg-paper pb-10">
      <PageHeader
        title="Test history"
        subtitle={`${completed.length} test${completed.length !== 1 ? 's' : ''} completed`}
        onBack={onBack}
        backLabel="Back"
        column="max-w-[1100px]"
      />

      <div className="px-4 pt-5 tab:px-8 tab:pt-3 lap:px-12">
        <div className="mx-auto w-full max-w-[1100px]">
          {completed.length >= 2 ? (
            <Panes
              tab="minmax(0,1.2fr) minmax(0,1fr)"
              lap="minmax(0,1fr) 420px"
              phoneOrder={['side', 'main']}
              main={list}
              side={<ScoreTrend trend={trend} />}
            />
          ) : (
            <div className="max-w-[720px]">{list}</div>
          )}
        </div>
      </div>
    </WidePage>
  );
}
