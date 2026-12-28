'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sparky from '@/components/Sparky';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { StatusPill } from '@/components/ui/ListRow';
import type { RowTone } from '@/components/ui/ListRow';
import type { MasteryBandId } from '@/lib/masteryBand';
import { countInBand, groupTopicsByBand, readinessNote, readinessScore, rightPct } from '@/lib/student/progressView';
import type { ProgressTopic } from '@/lib/student/progressView';
import type { DashboardData } from '@/types';
import { logError } from '@/lib/logger';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';

// ── Helpers ───────────────────────────────────────────────────────────────────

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
type ReportData = DashboardData & {
  nodeTopics?: NodeTopic[] | null;
  nodeTopicsMastered?: number | null;
};

/** The pill colour for each mastery band (the words come from masteryBand). */
const BAND_TONE: Record<MasteryBandId, RowTone> = {
  not_started: 'neutral',
  keep_practising: 'retry',
  getting_there: 'hint',
  strong: 'strong',
  mastered: 'success',
};

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ParentReportPage() {
  const router = useRouter();
  const { student: shellStudent } = useStudent();
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first, and only send a truly signed-out visitor to /start.
    resolveStudentId(shellStudent).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }
      if (who.status === 'unknown') { setLoadFailed(true); setLoading(false); return; }

      fetch('/api/dashboard', { cache: 'no-store' })
        .then((r) => {
          // Signed out (the session ran out): go and sign in again.
          if (r.status === 401 || r.status === 404) { router.replace('/student/login'); return null; }
          if (!r.ok) throw new Error('Fetch failed');
          return r.json();
        })
        .then((d: ReportData | null) => { if (d && !cancelled) { setData(d); setLoading(false); } })
        .catch((err) => {
          if (cancelled) return;
          logError('[progress/report] fetch dashboard', err);
          setLoadFailed(true);
          setLoading(false);
        });
    });
    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  function goBack(): void {
    if (window.history.length > 1) router.back();
    else router.push('/progress');
  }

  if (loadFailed) {
    return (
      <div className="min-h-screen bg-paper pb-12">
        <PageHeader title="Report for a parent" onBack={goBack} backLabel="Back to my progress" />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <EmptyState
            mood="thinking"
            title="We could not make the report just now"
            line="Check your connection and try again."
            action={{ label: 'Try again', onClick: () => window.location.reload() }}
          />
        </div>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-paper pb-12">
        <PageHeader title="Report for a parent" onBack={goBack} backLabel="Back to my progress" />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <LoadingState rows={4} shape="card" label="Making the report" />
        </div>
      </div>
    );
  }

  const { student, stats, topics, weeklyData } = data;
  const totalAttempted = topics.reduce((s, t) => s + t.attempted, 0);
  const totalCorrect = topics.reduce((s, t) => s + t.correct, 0);
  const overallRightPct = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
  const maxBar = Math.max(...weeklyData.map((d) => d.count), 1);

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

  // Share link
  const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/parent/${student.id}` : '';

  const today = new Date();
  const dateStr = today.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

  function copyLink(): void {
    // The clipboard is missing on some older browsers and on plain http; then
    // the link is shown so it can be copied by hand.
    const done = () => {
      setCopyFailed(false);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    };
    try {
      if (!navigator.clipboard) { setCopyFailed(true); return; }
      navigator.clipboard.writeText(shareUrl).then(done, () => setCopyFailed(true));
    } catch {
      setCopyFailed(true);
    }
  }

  const quickStats: Array<{ value: string; label: string; emoji: string }> = [
    { value: String(stats.totalSolved), label: 'Solved', emoji: '✅' },
    { value: `${overallRightPct}%`, label: 'Right', emoji: '🎯' },
    { value: String(stats.streakDays), label: 'Day streak', emoji: '🔥' },
    { value: String(masteredCount), label: 'Mastered', emoji: '⭐' },
  ];

  return (
    <div className="min-h-screen bg-paper pb-12" id="parent-report">
      <PageHeader
        title={`${student.name}'s report`}
        subtitle={`Grade ${student.grade} · ${dateStr}`}
        onBack={goBack}
        backLabel="Back to my progress"
      />

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">

        {/* ── At a glance ──────────────────────────────────────────── */}
        <Card as="section" pop aria-label="At a glance">
          <div className="flex items-start gap-3">
            <div className="shrink-0">
              <Sparky mood="happy" size={44} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display text-title text-ink">
                {overallRightPct >= 80
                  ? `${student.name} is doing brilliantly.`
                  : overallRightPct >= 50
                  ? `${student.name} is making steady progress.`
                  : `${student.name} is on the way. Every question helps.`}
              </p>
              <p className="text-caption text-ink-muted">From Sparky, {student.name}&apos;s maths buddy</p>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 mt-3">
            {quickStats.map((s) => (
              <div key={s.label} className="bg-soft border-2 border-line rounded-tile p-2 text-center">
                <span className="text-title" aria-hidden="true">{s.emoji}</span>
                <p className="font-display text-title text-ink leading-none mt-0.5">{s.value}</p>
                <p className="text-caption text-ink-muted mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* ── Exam readiness ───────────────────────────────────────── */}
        <Card as="section">
          <SectionTitle>Exam readiness</SectionTitle>
          <div className="ui-meter h-4 mt-2" role="img" aria-label={`${readiness} out of 100`}>
            <div className="h-full bg-action" style={{ width: `${readiness}%` }} />
          </div>
          <p className="text-label text-ink mt-2">
            <span className="font-extrabold">{`${readiness} out of 100. `}</span>
            <span aria-hidden="true">{readinessWords.emoji} </span>
            {readinessWords.text}
          </p>
        </Card>

        {/* ── Going well ───────────────────────────────────────────── */}
        {strengths.length > 0 && (
          <Card as="section" accent="success">
            <SectionTitle>{`What ${student.name} is great at`}</SectionTitle>
            <ul className="mt-2 space-y-2">
              {strengths.slice(0, 4).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-label font-extrabold text-ink truncate">{t.name}</span>
                    <span className="block text-caption text-ink-muted">{`${t.correct} of ${t.attempted} right`}</span>
                  </span>
                  <span className="text-label font-extrabold text-success shrink-0">{`${rightPct(t)}%`}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* ── Worth a little more practice ─────────────────────────── */}
        {toPractise.length > 0 && (
          <Card as="section" accent="star">
            <SectionTitle>Worth a little more practice</SectionTitle>
            <p className="text-label text-ink-muted">A few short sessions on these will make a big difference.</p>
            <ul className="mt-2 space-y-2">
              {toPractise.slice(0, 4).map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3">
                  <span className="block text-label font-extrabold text-ink truncate">{t.name}</span>
                  <span className="text-label text-ink-muted shrink-0">{`${rightPct(t)}% right`}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}

        {/* ── This week ────────────────────────────────────────────── */}
        <Card as="section">
          <SectionTitle>This week</SectionTitle>
          <p className="text-label text-ink-muted">Questions answered each day</p>
          <div className="flex items-end gap-1.5 mt-3">
            {weeklyData.map(({ date, count }) => (
              <div key={date} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-caption text-ink-muted min-h-[18px]">{count > 0 ? count : ''}</span>
                <div className="w-full relative bg-soft rounded-sm h-12">
                  <div
                    className="absolute bottom-0 left-0 right-0 rounded-sm bg-action"
                    style={{ height: count > 0 ? `${Math.max(4, Math.round((count / maxBar) * 48))}px` : '0px' }}
                  />
                </div>
                <span className="text-caption text-ink-muted">{date}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* ── Every topic, by band ─────────────────────────────────── */}
        {groups.length > 0 && (
          <Card as="section">
            <SectionTitle>All topics</SectionTitle>
            <div className="mt-2 space-y-4">
              {groups.map((group) => (
                <div key={group.band.id}>
                  <StatusPill
                    label={`${group.band.label}: ${group.topics.length}`}
                    tone={BAND_TONE[group.band.id]}
                  />
                  <ul className="mt-1">
                    {group.topics.map((t) => (
                      <li key={t.id} className="flex items-center justify-between gap-3 py-1.5 border-b-2 border-line last:border-b-0">
                        <span className="text-label text-ink min-w-0 truncate">{t.name}</span>
                        {t.attempted > 0 && (
                          <span className={`text-label font-extrabold shrink-0 ${group.band.text}`}>{`${t.pct}%`}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* ── What to do this week ─────────────────────────────────── */}
        <Card as="section">
          <SectionTitle>What to do this week</SectionTitle>
          <ol className="mt-2 space-y-2 list-decimal pl-5 text-label text-ink">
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
        </Card>

        {/* ── Share ────────────────────────────────────────────────── */}
        <div className="space-y-3">
          <Button full onClick={copyLink}>
            {copied
              ? <><span aria-hidden="true">✓ </span>Link copied</>
              : <><span aria-hidden="true">🔗 </span>Copy the link for your parent</>}
          </Button>
          {copyFailed && (
            <p className="text-label text-ink text-center break-all select-all bg-card border-2 border-line rounded-control px-3 py-2">
              {shareUrl}
            </p>
          )}
          <p className="text-caption text-ink-muted text-center">
            Your parent opens the link after signing in to their MathSpark parent account.
          </p>
          <Button variant="secondary" full onClick={goBack}>
            Back to my progress
          </Button>
        </div>

        <p className="text-caption text-ink-muted text-center pb-4">
          {`MathSpark · ${dateStr} · For the parents of ${student.name}`}
        </p>
      </div>
    </div>
  );
}
