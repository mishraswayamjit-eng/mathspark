'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { DashboardData } from '@/types';
import { TOPIC_ORDER } from '@/lib/sharedUtils';
import { logError } from '@/lib/logger';
import { masteryBand } from '@/lib/masteryBand';
import type { MasteryBandId } from '@/lib/masteryBand';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { StatusPill } from '@/components/ui/ListRow';
import type { RowTone } from '@/components/ui/ListRow';
import ExamGoalForm from './ExamGoalForm';

// ─── Constants ─────────────────────────────────────────────────────────────────

const TOPIC_SHORT: Record<string, string> = {
  'ch01-05': 'Numbers',      'ch06': 'Factors',       'ch07-08': 'Fractions',
  'ch09-10': 'Operations',   'ch11': 'Decimals',       'ch12': 'Measurement',
  'ch13': 'Algebra',         'ch14': 'Equations',      'ch15': 'Puzzles',
  'ch16': 'Sequences',       'ch17': 'Time',           'ch18': 'Angles',
  'ch19': 'Triangles',       'ch20': 'Quadrilaterals', 'ch21': 'Circle',
  'dh': 'Data Handling',
};

const ENCOURAGEMENTS = [
  "Excellent work! Keep it up! 🌟",
  "I'm so proud of how hard you're working! 💪",
  "You're doing amazing — every question makes you smarter! 🧠",
  "Maths is your superpower! Keep shining! ✨",
  "I believe in you! You've got this! 🎉",
  "Practice makes perfect — and you're getting there! 🚀",
  "You're getting better every single day! 📈",
  "Nothing can stop a kid who loves learning! 🏆",
];

/** The pill colour for each mastery band (the words come from masteryBand). */
const BAND_TONE: Record<MasteryBandId, RowTone> = {
  not_started: 'neutral',
  keep_practising: 'retry',
  getting_there: 'hint',
  strong: 'strong',
  mastered: 'success',
};

/** Right answers as a whole percentage; 0 when nothing has been tried. */
function rightPct(t: { attempted: number; correct: number }): number {
  return t.attempted > 0 ? Math.round((t.correct / t.attempted) * 100) : 0;
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function ParentDashboardPage() {
  const params = useParams<{ studentId: string }>();
  const studentId = params?.studentId ?? '';

  const [data,    setData]    = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied,  setCopied]  = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  useEffect(() => {
    if (!studentId) return;
    fetch(`/api/parent/report/${studentId}`)
      .then((r) => { if (!r.ok) throw new Error("Fetch failed"); return r.json(); })
      .then((d: DashboardData) => { setData(d); setLoading(false); })
      .catch((err) => { logError('[parent/report] fetch report', err); setLoading(false); });
  }, [studentId]);

  // Same placeholder as parent/[studentId]/loading.tsx. Keep the two in step.
  if (loading) {
    return (
      <div className="min-h-screen bg-paper pb-12">
        <PageHeader title="Progress report" />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <LoadingState rows={4} shape="card" label="Getting the progress report ready" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-paper pb-12">
        <PageHeader title="Progress report" />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <EmptyState
            mood="thinking"
            title="Sign in to see this report"
            line="This report opens for the parent account that the child was added to."
            action={{ label: 'Parent sign in', href: '/auth/login' }}
          />
        </div>
      </div>
    );
  }

  const { student, stats, topics, weeklyData } = data;
  // Both numbers come from the same per-topic totals, so the ratio is always a
  // true percentage (the "Solved" stat counts every grade the child has tried).
  const totalAttempted = topics.reduce((s, t) => s + t.attempted, 0);
  const totalCorrect   = topics.reduce((s, t) => s + t.correct, 0);
  const accuracy = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;
  const accuracyBand = masteryBand(accuracy, totalAttempted > 0);
  const maxBar = Math.max(...weeklyData.map((d) => d.count), 1);

  const sortedTopics = [...topics].sort(
    (a, b) => TOPIC_ORDER.indexOf(a.id) - TOPIC_ORDER.indexOf(b.id),
  );
  const attemptedTopics = sortedTopics.filter((t) => t.attempted > 0);
  // Counted from the same bands as the pills in the topic list below, so the
  // number at the top always agrees with the list (as on the child's Progress page).
  const masteredCount = sortedTopics.filter(
    (t) => masteryBand(rightPct(t), t.attempted > 0).id === 'mastered',
  ).length;
  const strongest = [...attemptedTopics].sort(
    (a, b) => (b.correct / (b.attempted || 1)) - (a.correct / (a.attempted || 1)),
  )[0];
  const weakest = attemptedTopics
    .filter((t) => t.mastery !== 'Mastered')
    .sort((a, b) => (a.correct / (a.attempted || 1)) - (b.correct / (b.attempted || 1)))[0];

  const pageUrl = typeof window !== 'undefined' ? window.location.href : '';

  /** Copies text, then runs `done`. The clipboard is missing on some older browsers and on plain http. */
  function copy(text: string, done: () => void): void {
    try {
      if (!navigator.clipboard) return;
      navigator.clipboard.writeText(text).then(done, (err) => logError('[parent/report] copy', err));
    } catch (err) {
      logError('[parent/report] copy', err);
    }
  }

  const quickStats: Array<{ emoji: string; value: string; label: string }> = [
    { emoji: '✅', value: `${stats.totalSolved}`, label: 'Solved' },
    { emoji: '🔥', value: `${stats.streakDays}d`, label: 'Streak' },
    { emoji: '⭐', value: `${masteredCount}/${topics.length}`, label: 'Mastered' },
  ];

  return (
    <div className="min-h-screen bg-paper pb-12 animate-fade-in">
      <PageHeader
        title={`${student.name}'s progress report`}
        subtitle={`Grade ${student.grade} · MathSpark`}
        backHref="/parent/dashboard"
        backLabel="Back to the parent dashboard"
      />

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4">

        {/* ── At a glance ───────────────────────────────────────────────── */}
        <Card as="section" pop aria-label="At a glance">
          <div className="flex items-center gap-4">
            <div
              className={`w-16 h-16 rounded-full flex items-center justify-center font-display text-title border-4 shrink-0 ${accuracyBand.border} ${accuracyBand.text}`}
            >
              {accuracy}%
            </div>
            <div className="min-w-0">
              <p className="font-display text-title text-ink">Overall accuracy</p>
              <p className="text-label text-ink-muted">
                {accuracy >= 80 ? 'Excellent: top of the class! 🏆' :
                 accuracy >= 60 ? 'Good work: improving every day! 📈' :
                 'Keep practising: it gets easier! 💪'}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-3">
            {quickStats.map(({ emoji, value, label }) => (
              <div key={label} className="bg-soft border-2 border-line rounded-tile p-2 text-center">
                <span className="text-title" aria-hidden="true">{emoji}</span>
                <p className="font-display text-title text-ink leading-none mt-0.5">{value}</p>
                <p className="text-caption text-ink-muted mt-0.5">{label}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* ── Weekly chart ──────────────────────────────────────────────── */}
        <Card as="section">
          <SectionTitle>This week&apos;s activity</SectionTitle>
          <p className="text-label text-ink-muted">Questions practised per day</p>
          <div className="flex items-end gap-1.5 mt-3">
            {weeklyData.map(({ date, count }) => (
              <div key={date} className="flex-1 flex flex-col items-center gap-1">
                <span className="text-caption text-ink-muted min-h-[18px]">{count > 0 ? count : ''}</span>
                <div className="w-full relative bg-soft rounded-sm h-16">
                  <div
                    className="absolute bottom-0 left-0 right-0 rounded-sm bg-action transition-[height]"
                    style={{ height: count > 0 ? `${Math.max(4, Math.round((count / maxBar) * 64))}px` : '0px' }}
                  />
                </div>
                <span className="text-caption text-ink-muted">{date}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* ── Strongest & Weakest ───────────────────────────────────────── */}
        {(strongest || weakest) && (
          <div className="grid grid-cols-2 gap-3">
            {strongest && (
              <Card as="section" accent="success">
                <p className="text-caption text-ink-muted"><span aria-hidden="true">💪 </span>Best at</p>
                <p className="text-label font-extrabold text-ink mt-1">{TOPIC_SHORT[strongest.id] ?? strongest.name}</p>
                <p className="text-label text-success font-bold mt-0.5">{rightPct(strongest)}% accurate</p>
              </Card>
            )}
            {weakest && (
              <Card as="section" accent="star">
                <p className="text-caption text-ink-muted"><span aria-hidden="true">📈 </span>Focus on</p>
                <p className="text-label font-extrabold text-ink mt-1">{TOPIC_SHORT[weakest.id] ?? weakest.name}</p>
                <p className="text-label text-hint-ink font-bold mt-0.5">{rightPct(weakest)}% accurate</p>
              </Card>
            )}
          </div>
        )}

        {/* ── All topics ────────────────────────────────────────────────── */}
        <Card as="section">
          <SectionTitle>{`Grade ${student.grade} topics`}</SectionTitle>
          <ul className="mt-2">
            {sortedTopics.map((t) => {
              const pct = rightPct(t);
              const band = masteryBand(pct, t.attempted > 0);
              return (
                <li key={t.id} className="flex items-center gap-3 py-2 min-h-[48px] border-b-2 border-line last:border-b-0">
                  <span className="flex-1 min-w-0 text-label font-bold text-ink truncate">
                    {TOPIC_SHORT[t.id] ?? t.name}
                  </span>
                  {t.attempted > 0 && (
                    <span className={`text-label font-extrabold shrink-0 ${band.text}`}>{pct}%</span>
                  )}
                  <StatusPill label={band.label} tone={BAND_TONE[band.id]} />
                </li>
              );
            })}
          </ul>
        </Card>

        <ExamGoalForm studentId={studentId} childName={student.name} />

        {/* ── Encouragement messages ────────────────────────────────────── */}
        <Card as="section">
          <SectionTitle>{`Send encouragement to ${student.name}`}</SectionTitle>
          <p className="text-label text-ink-muted mb-3">
            Copy a message and share it with your child!
          </p>
          <div className="space-y-2">
            {ENCOURAGEMENTS.map((msg, i) => (
              <button
                key={i}
                type="button"
                onClick={() => copy(msg, () => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                })}
                className="w-full text-left bg-card hover:bg-soft border-2 border-line hover:border-ink rounded-control px-4 py-3 text-label text-ink transition-colors min-h-[48px]"
              >
                {msg}
              </button>
            ))}
          </div>
          <p className="text-center text-label font-bold text-success mt-3 min-h-[24px]" role="status">
            {copied ? <><span aria-hidden="true">✓ </span>Copied to clipboard!</> : null}
          </p>
        </Card>

        {/* ── Share this page ───────────────────────────────────────────── */}
        <Button
          variant="secondary"
          full
          onClick={() => copy(pageUrl, () => {
            setLinkCopied(true);
            setTimeout(() => setLinkCopied(false), 2000);
          })}
        >
          {linkCopied
            ? <><span aria-hidden="true">✓ </span>Link copied</>
            : <><span aria-hidden="true">🔗 </span>Copy page link</>}
        </Button>

        {/* ── Footer ───────────────────────────────────────────────────── */}
        <div className="pt-4 text-center">
          <p className="text-caption text-ink-muted">
            MathSpark · Grade {student.grade} maths · India
          </p>
          <p className="text-caption text-ink-muted mt-1">
            This is a read-only progress view for parents.
          </p>
        </div>

      </div>
    </div>
  );
}
