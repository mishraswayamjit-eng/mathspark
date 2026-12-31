import type { ReactNode } from 'react';
import Sparky from '@/components/Sparky';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import Highlight from '@/components/ui/Highlight';
import MasteryDots from '@/components/ui/MasteryDots';
import { topicClasses } from '@/data/topicColors';
import {
  countInBand,
  groupTopicsByBand,
  progressFacts,
  readinessNote,
  readinessScore,
  rightPct,
  showsReadiness,
} from '@/lib/student/progressView';
import type { ProgressFact, ProgressTopic } from '@/lib/student/progressView';
import type { DashboardData } from '@/types';
import { ReadinessMeter, WeekChart } from '../progressParts';

// The report a child makes for a parent, without its data loading (page.tsx
// does that), so the dev story page can show it with sample numbers.
//
// Notebook look: one printable-feeling page (a taped sheet with an ink outline).
// Phone: one column. Tablet and laptop: the sheet grows to about 1000px and its
// sections sit in two columns (never a stretched phone column). Strengths come
// first, then what to practise. The share actions sit under the sheet and are
// left out when the page is printed.

/**
 * One topic as GET /api/dashboard reports it for a keyed grade (Grade 5 and
 * the other grades whose topics share one database topic). Same shape as on
 * the Progress page.
 */
interface NodeTopic {
  id: string;
  name: string;
  attempted: number;
  correct: number;
}

/** The dashboard response, with the per-topic rows keyed grades also get. */
export type ReportData = DashboardData & {
  nodeTopics?: NodeTopic[] | null;
  nodeTopicsMastered?: number | null;
};

const BACK_LABEL = 'Back to my progress';

/** The page frame: wide page, header with the back arrow, the sheet area. */
export function ReportFrame({
  title,
  subtitle,
  onBack,
  children,
}: {
  title: string;
  subtitle?: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <WidePage className="max-w-[1100px] min-h-screen pb-12">
      <PageHeader title={title} subtitle={subtitle} onBack={onBack} backLabel={BACK_LABEL} />
      <div className="px-4 pt-4 tab:pt-1">{children}</div>
    </WidePage>
  );
}

/** A section on the sheet. */
function Part({ label, children, className = '' }: { label?: string; children: ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={`min-w-0 ${className}`}>
      {children}
    </section>
  );
}

function QuickStat({ icon, tone, value, label }: { icon: IconName; tone: IconTone; value: string; label: string }) {
  return (
    <div className="bg-[color:var(--pill-surface)] border-2 border-[color:var(--card-line)] rounded-tile px-2 py-2.5 text-center min-w-0">
      <Icon name={icon} size={26} tone={tone} className="mx-auto" />
      <p className="font-display text-title text-ink leading-none mt-1.5">{value}</p>
      <p className="text-caption text-ink-muted mt-1">{label}</p>
    </div>
  );
}

/** A topic name with its family's colour mark (a small swatch). */
function TopicName({ id, name }: { id: string; name: string }) {
  return (
    <span className="flex items-center gap-2 min-w-0">
      <span className={`w-3 h-3 rounded-full border-2 border-line-strong shrink-0 ${topicClasses(id).bg}`} aria-hidden="true" />
      <span className="truncate">{name}</span>
    </span>
  );
}

const FACT_ICON: Record<ProgressFact['id'], IconName> = { started: 'book', strong: 'star', test: 'paper' };
const FACT_TONE: Record<ProgressFact['id'], IconTone> = { started: 'sparky', strong: 'star', test: 'action' };

export interface ReportViewProps {
  data: ReportData;
  /** Today, already written out ("29 December 2026"). */
  dateStr: string;
  shareUrl: string;
  copied: boolean;
  copyFailed: boolean;
  onCopy: () => void;
  onBack: () => void;
}

export default function ReportView({ data, dateStr, shareUrl, copied, copyFailed, onCopy, onBack }: ReportViewProps) {
  const { student, stats, topics, weeklyData } = data;
  const totalAttempted = topics.reduce((s, t) => s + t.attempted, 0);
  const totalCorrect = topics.reduce((s, t) => s + t.correct, 0);
  const overallRightPct = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;

  // The topics this report lists, the same way the Progress page picks them. A
  // keyed grade (Grade 5 …) keeps all its questions under ONE database topic,
  // so `topics` is a single "Grade N" row; its real topics come as `nodeTopics`.
  const nodeTopics = data.nodeTopics;
  const topicRows: ProgressTopic[] = Array.isArray(nodeTopics) && nodeTopics.length > 0
    ? nodeTopics.map((t) => ({ id: t.id, name: t.name, attempted: t.attempted, correct: t.correct, href: '' }))
    : topics.map((t) => ({ id: t.id, name: t.name, attempted: t.attempted, correct: t.correct, href: '' }));

  // Same bands, words and count as the child's own Progress page.
  const groups = groupTopicsByBand(topicRows);
  const masteredCount = countInBand(groups, 'mastered');
  const startedCount = topicRows.length - countInBand(groups, 'not_started');

  const attemptedTopics = topicRows.filter((t) => t.attempted > 0);
  const strengths = attemptedTopics
    .filter((t) => t.attempted >= 5 && rightPct(t) >= 80)
    .sort((a, b) => rightPct(b) - rightPct(a));
  const toPractise = attemptedTopics
    .filter((t) => t.attempted >= 3 && rightPct(t) < 60)
    .sort((a, b) => rightPct(a) - rightPct(b));

  const readiness = readinessScore({
    rightPct: overallRightPct,
    streakDays: stats.streakDays,
    topicsStarted: startedCount,
    topicsTotal: topicRows.length,
  });
  const readinessWords = readinessNote(readiness);
  // The readiness score is hidden until it is rebuilt (src/lib/examReadiness.ts):
  // plain facts stand in its place.
  const readinessShown = showsReadiness(data);
  const facts = progressFacts(groups, data.lastMockTest);

  return (
    <ReportFrame title={`${student.name}'s report`} subtitle={`Grade ${student.grade} · ${dateStr}`} onBack={onBack}>
      <div id="parent-report" className="animate-fade-in">
        {/* ── The sheet ── */}
        <Card as="article" pop tape pad="none" className="px-4 pt-7 pb-5 tab:px-8 tab:pt-9 tab:pb-8 lap:px-10">
          {/* ── At a glance ── */}
          <Part label="At a glance">
            <div className="flex items-start gap-3">
              <div className="shrink-0">
                <Sparky mood="hello" size={56} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-display text-title text-ink tab:text-heading">
                  {overallRightPct >= 80 ? (
                    <><Highlight>{student.name}</Highlight> is doing brilliantly.</>
                  ) : overallRightPct >= 50 ? (
                    <><Highlight>{student.name}</Highlight> is making steady progress.</>
                  ) : (
                    <><Highlight>{student.name}</Highlight> is on the way. Every question helps.</>
                  )}
                </p>
                <p className="text-caption text-ink-muted mt-1">From Sparky, {student.name}&apos;s maths buddy</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4 tab:grid-cols-4 tab:gap-3">
              <QuickStat icon="check" tone="success" value={String(stats.totalSolved)} label="Solved" />
              <QuickStat icon="target" tone="action" value={`${overallRightPct}%`} label="Right" />
              <QuickStat icon="streak" tone="sparky" value={String(stats.streakDays)} label="Day streak" />
              <QuickStat icon="star" tone="star" value={String(masteredCount)} label="Mastered" />
            </div>
          </Part>

          <div className="grid grid-cols-1 gap-7 mt-7 pt-6 border-t-2 border-dashed border-line tab:grid-cols-2 tab:gap-x-10">
            {/* ── Left: going well, then worth more practice ── */}
            <div className="space-y-7 min-w-0">
              {strengths.length > 0 && (
                <Part>
                  <SectionTitle size="title">{`What ${student.name} is great at`}</SectionTitle>
                  <ul className="mt-2">
                    {strengths.slice(0, 4).map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-3 py-2 border-b-2 border-line last:border-b-0">
                        <span className="min-w-0">
                          <span className="block text-label font-extrabold text-ink">
                            <TopicName id={t.id} name={t.name} />
                          </span>
                          <span className="block text-caption text-ink-muted pl-5">{`${t.correct} of ${t.attempted} right`}</span>
                        </span>
                        <span className="text-label font-extrabold text-success shrink-0">{`${rightPct(t)}%`}</span>
                      </li>
                    ))}
                  </ul>
                </Part>
              )}

              {toPractise.length > 0 && (
                <Part>
                  <SectionTitle size="title">Worth a little more practice</SectionTitle>
                  <p className="text-label text-ink-muted">A few short sessions on these will make a big difference.</p>
                  <ul className="mt-2">
                    {toPractise.slice(0, 4).map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-3 py-2 border-b-2 border-line last:border-b-0">
                        <span className="block text-label font-extrabold text-ink min-w-0">
                          <TopicName id={t.id} name={t.name} />
                        </span>
                        <span className="text-label text-ink-muted shrink-0">{`${rightPct(t)}% right`}</span>
                      </li>
                    ))}
                  </ul>
                </Part>
              )}

              {/* ── What to do this week ── */}
              <Part>
                <SectionTitle size="title">What to do this week</SectionTitle>
                <ol className="mt-2 space-y-2 list-decimal pl-5 text-label text-ink marker:font-extrabold">
                  {toPractise.length > 0 && (
                    <li>
                      Spend 10 minutes on <strong>{toPractise[0].name}</strong>. A few short sessions will make a big difference.
                    </li>
                  )}
                  {strengths.length > 0 && (
                    <li>
                      Keep <strong>{strengths[0].name}</strong> sharp with a quick 5-minute review.
                    </li>
                  )}
                  <li>Try a practice paper together. Even 15 minutes helps.</li>
                </ol>
              </Part>
            </div>

            {/* ── Right: topics and tests (or readiness, only when EXAM_READINESS=on), then the week ── */}
            <div className="space-y-7 min-w-0">
              {readinessShown ? (
                <Part>
                  <SectionTitle size="title">Exam readiness</SectionTitle>
                  <ReadinessMeter score={readiness} words={readinessWords.text} />
                </Part>
              ) : (
                <Part label="Topics and tests">
                  <SectionTitle size="title">Topics and tests</SectionTitle>
                  <ul className="mt-2" data-testid="report-facts">
                    {facts.map((f) => (
                      <li key={f.id} className="flex items-center gap-2 py-2 border-b-2 border-line last:border-b-0 text-label text-ink">
                        <Icon name={FACT_ICON[f.id]} size={24} tone={FACT_TONE[f.id]} />
                        <span className="min-w-0">{f.text}</span>
                      </li>
                    ))}
                  </ul>
                </Part>
              )}

              <Part>
                <SectionTitle size="title">This week</SectionTitle>
                <p className="text-label text-ink-muted">Questions answered each day</p>
                <WeekChart week={weeklyData} label="Questions answered each day" height={80} />
              </Part>
            </div>
          </div>

          {/* ── Every topic, by band ── */}
          {groups.length > 0 && (
            <Part className="mt-7 pt-6 border-t-2 border-dashed border-line">
              <SectionTitle size="title">All topics</SectionTitle>
              <div className="mt-3 grid grid-cols-1 gap-x-10 gap-y-5 tab:grid-cols-2">
                {groups.map((group) => (
                  <div key={group.band.id} className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <MasteryDots band={group.band.id} />
                      <span className="text-caption font-extrabold text-ink-muted">{`(${group.topics.length})`}</span>
                    </p>
                    <ul className="mt-1">
                      {group.topics.map((t) => (
                        <li key={t.id} className="flex items-center justify-between gap-3 py-1.5 border-b-2 border-line last:border-b-0">
                          <span className="text-label text-ink min-w-0">
                            <TopicName id={t.id} name={t.name} />
                          </span>
                          {t.attempted > 0 && (
                            <span className={`text-label font-extrabold shrink-0 ${group.band.text}`}>{`${t.pct}%`}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </Part>
          )}

          <p className="text-caption text-ink-muted text-center mt-7">
            {`MathSpark · ${dateStr} · For the parents of ${student.name}`}
          </p>
        </Card>

        {/* ── Share ── */}
        <div className="mt-6 print:hidden">
          <div className="flex flex-col gap-3 tab:flex-row tab:items-center">
            <Button onClick={onCopy} icon={copied ? 'check' : 'share'} className="tab:min-w-[320px]">
              {copied ? 'Link copied' : 'Copy the link for your parent'}
            </Button>
            <Button variant="secondary" onClick={onBack}>
              {BACK_LABEL}
            </Button>
          </div>
          {copyFailed && (
            <p className="mt-3 text-label text-ink break-all select-all bg-card border-2 border-line rounded-control px-3 py-2 max-w-[640px]">
              {shareUrl}
            </p>
          )}
          <p className="text-caption text-ink-muted mt-3">
            Your parent opens the link after signing in to their MathSpark parent account.
          </p>
        </div>
      </div>
    </ReportFrame>
  );
}

/** Could not make the report: the same frame, with Sparky and a way to try again. */
export function ReportMessage({ onBack, onRetry }: { onBack: () => void; onRetry: () => void }) {
  return (
    <ReportFrame title="Report for a parent" onBack={onBack}>
      <div className="max-w-[560px]">
        <EmptyState
          mood="thinking"
          title="We could not make the report just now"
          line="Check your connection and try again."
          action={{ label: 'Try again', onClick: onRetry }}
        />
      </div>
    </ReportFrame>
  );
}

/** Making the report: the header, then a sheet of placeholder lines in the real page's shape. */
export function ReportSkeleton({ onBack }: { onBack: () => void }) {
  const block = 'bg-soft motion-safe:animate-pulse rounded-full';
  return (
    <ReportFrame title="Report for a parent" onBack={onBack}>
      <div role="status" aria-live="polite">
        <span className="sr-only">Making the report</span>
        <div aria-hidden="true" className="bg-card rounded-card border-2 border-line px-4 pt-7 pb-5 tab:px-8 tab:pt-9 tab:pb-8 lap:px-10">
          <div className="flex items-start gap-3">
            <div className="w-14 h-14 rounded-tile bg-soft motion-safe:animate-pulse shrink-0" />
            <div className="flex-1 space-y-2.5 pt-1">
              <div className={`h-5 w-3/4 ${block}`} />
              <div className={`h-3.5 w-1/3 ${block}`} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4 tab:grid-cols-4 tab:gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[92px] rounded-tile bg-soft motion-safe:animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-7 mt-7 pt-6 border-t-2 border-dashed border-line tab:grid-cols-2 tab:gap-x-10">
            {[0, 1].map((col) => (
              <div key={col} className="space-y-3">
                <div className={`h-5 w-2/5 ${block}`} />
                <div className={`h-3.5 w-full ${block}`} />
                <div className={`h-3.5 w-5/6 ${block}`} />
                <div className={`h-3.5 w-2/3 ${block}`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </ReportFrame>
  );
}
