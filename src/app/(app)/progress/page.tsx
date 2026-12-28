'use client';

import { useEffect, useState, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Sparky from '@/components/Sparky';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';
import type { DashboardData } from '@/types';
import type { HomeRecentActivity } from '@/lib/student/homeData';
import { logError } from '@/lib/logger';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import ListRow from '@/components/ui/ListRow';
import SectionTitle from '@/components/ui/SectionTitle';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import { masteryBand } from '@/lib/masteryBand';
import {
  countInBand,
  groupTopicsByBand,
  progressHero,
  readinessNote,
  readinessScore,
} from '@/lib/student/progressView';
import type { ProgressTopic, TopicBandGroup } from '@/lib/student/progressView';

// ── Data shapes ───────────────────────────────────────────────────────────────

/**
 * One topic as GET /api/dashboard reports it for a keyed grade (Grade 5 and
 * the other grades whose topics share one database topic): a topic-tree node
 * with the Brain Engine's stored numbers.
 */
interface NodeTopic {
  id: string;
  name: string;
  emoji: string;
  href: string;
  extra: boolean;
  attempted: number;
  correct: number;
  accuracy: number;
  mastery: number;
  status: string;
}

/** The dashboard response, with the per-topic rows keyed grades also get. */
type ProgressData = DashboardData & {
  nodeTopics?: NodeTopic[] | null;
  nodeTopicsMastered?: number | null;
};

/** Sign-in is gone: forget this device's child and ask them to log in again. */
function clearChildFromDevice(): void {
  try {
    // Only who is signed in is forgotten. Progress kept on this device (plan
    // ticks, drill unlocks, voice choice) stays for when the same child logs
    // back in; a real "Log out" from Profile clears everything.
    Object.keys(localStorage)
      .filter((k) =>
        k === 'mathspark_student_id' || k === 'mathspark_student_name' ||
        k === 'mathspark_student_grade' || k === 'mathspark_subscription_tier' ||
        k.indexOf('mathspark_dashboard_') === 0)
      .forEach((k) => localStorage.removeItem(k));
  } catch {
    // Storage blocked: nothing to forget.
  }
}

// ── Pieces ────────────────────────────────────────────────────────────────────

const RING_R = 46;
const RING_LENGTH = 2 * Math.PI * RING_R;

/** The ring in the hero: how much of the grade is mastered, with the count in the middle. */
function MasteredRing({ mastered, total, pct }: { mastered: number; total: number; pct: number }) {
  return (
    <div
      className="relative w-28 h-28 shrink-0"
      role="img"
      aria-label={`${mastered} of ${total} topics mastered`}
    >
      <svg width="112" height="112" viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={RING_R} strokeWidth="8" className="fill-none stroke-line" />
        {pct > 0 && (
          <circle
            cx="50" cy="50" r={RING_R}
            strokeWidth="8"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - pct / 100)}
            strokeLinecap="round"
            transform="rotate(-90 50 50)"
            className="fill-none stroke-success"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
        <span className="font-display text-display text-ink leading-none">{mastered}</span>
        <span className="text-caption text-ink-muted">{`of ${total}`}</span>
      </div>
    </div>
  );
}

function StatChip({ emoji, children }: { emoji: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-1.5 bg-card rounded-tile px-3 py-1.5 border-2 border-line min-h-[48px]">
      <span className="text-label" aria-hidden="true">{emoji}</span>
      <span className="text-label font-extrabold text-ink">{children}</span>
    </div>
  );
}

/** One mastery band: its name (which is also the key to the colours) and its topics. */
function BandGroup({ group }: { group: TopicBandGroup }) {
  const { band, topics } = group;
  return (
    <div>
      <h3
        className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-label font-extrabold ${band.soft} ${band.text} ${band.border}`}
      >
        <span aria-hidden="true">{band.emoji}</span>
        {band.label}
        <span className="sr-only">: </span>
        <span>{topics.length}</span>
      </h3>
      <ul className="grid grid-cols-2 gap-2 mt-2">
        {topics.map((t) => (
          <li key={t.id}>
            <Link
              href={t.href}
              className={`h-full min-h-[64px] rounded-tile border-2 px-3 py-2 flex flex-col justify-center hover:border-ink active:scale-[0.98] transition-[border-color,transform] ${band.soft} ${band.border}`}
            >
              <span className="text-label font-extrabold text-ink line-clamp-2 break-words">{t.name}</span>
              <span className={`text-caption ${band.text}`}>
                {t.attempted > 0 ? `${t.correct} of ${t.attempted} right` : 'Tap to start'}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function ProgressPage() {
  const router = useRouter();
  const { student: shellStudent } = useStudent();
  const [data, setData] = useState<ProgressData | null>(null);
  // "Lately" comes from the Home data, which names the topic inside a keyed
  // grade ("Fractions", not "Grade 5"). It arrives on its own and the section
  // simply stays away if it cannot be fetched.
  const [lately, setLately] = useState<HomeRecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first, and only send a truly signed-out visitor to /start.
    resolveStudentId(shellStudent).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }
      if (who.status === 'unknown') { setFetchError(true); setLoading(false); return; }
      loadProgress();
      loadLately();
    });

    function loadProgress(): void {
      fetch('/api/dashboard', { cache: 'no-store' })
        .then((r) => {
          // The sign-in has run out (or the account is gone). That is not a
          // connection problem: send the child to log in again, and keep the
          // loading screen up meanwhile.
          if (r.status === 401 || r.status === 404) {
            if (!cancelled) {
              clearChildFromDevice();
              router.replace('/student/login');
            }
            return null;
          }
          if (!r.ok) throw new Error('Dashboard fetch failed');
          return r.json();
        })
        .then((dashData: ProgressData | null) => {
          if (cancelled || !dashData) return;
          setData(dashData);
          setLoading(false);
        })
        .catch((err) => {
          if (cancelled) return;
          logError('[progress] fetch dashboard', err);
          setFetchError(true);
          setLoading(false);
        });
    }

    function loadLately(): void {
      fetch('/api/home', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((home: { recentActivity?: unknown } | null) => {
          if (cancelled || !home || !Array.isArray(home.recentActivity)) return;
          setLately(home.recentActivity as HomeRecentActivity[]);
        })
        .catch((err) => logError('[progress] fetch recent activity', err));
    }

    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const topics = data?.topics;
  const nodeTopics = data?.nodeTopics;

  // The topics this page lists. A keyed grade (Grade 5 …) keeps all its
  // questions under ONE database topic, so `topics` is a single row for the
  // whole grade; its real topics come as `nodeTopics`, each with its own link.
  const topicRows: ProgressTopic[] = useMemo(() => {
    if (Array.isArray(nodeTopics) && nodeTopics.length > 0) {
      return nodeTopics.map((t) => ({
        id: t.id,
        name: t.name,
        attempted: t.attempted,
        correct: t.correct,
        href: t.href,
      }));
    }
    return (topics ?? []).map((t) => ({
      id: t.id,
      name: t.name,
      attempted: t.attempted,
      correct: t.correct,
      href: `/practice/${t.id}`,
    }));
  }, [nodeTopics, topics]);

  // The bands are worked out once and used for the hero AND the list, so the
  // number at the top always matches what the child can count below.
  const groups = useMemo(() => groupTopicsByBand(topicRows), [topicRows]);

  const weeklyData = data?.weeklyData;
  const maxBar = useMemo(
    () => Math.max(...(weeklyData ?? []).map((d) => d.count), 1),
    [weeklyData],
  );

  if (!loading && (fetchError || !data)) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="My progress" avatar />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <EmptyState
            mood="thinking"
            title="Sparky could not find your progress"
            line="Check your connection and try again."
            action={{ label: 'Try again', onClick: () => window.location.reload() }}
          />
        </div>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen bg-paper pb-24">
        <PageHeader title="My progress" avatar />
        <div className="max-w-lg mx-auto px-4 pt-4">
          <LoadingState rows={4} shape="card" label="Getting your progress ready" />
        </div>
      </div>
    );
  }

  const { student, stats } = data;
  const week = Array.isArray(weeklyData) ? weeklyData : [];

  const totalAttempted = data.topics.reduce((s, t) => s + t.attempted, 0);
  const totalCorrect = data.topics.reduce((s, t) => s + t.correct, 0);
  const overallRightPct = totalAttempted > 0 ? Math.round((totalCorrect / totalAttempted) * 100) : 0;

  const totalTopics = topicRows.length;
  const startedCount = totalTopics - countInBand(groups, 'not_started');
  const masteredCount = countInBand(groups, 'mastered');
  const hero = progressHero(masteredCount, startedCount, totalTopics);
  const hasPractised = startedCount > 0;

  const readiness = readinessScore({
    rightPct: overallRightPct,
    streakDays: stats.streakDays,
    topicsStarted: startedCount,
    topicsTotal: totalTopics,
  });
  const readinessWords = readinessNote(readiness);

  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="My progress" subtitle={`${student.name} · Grade ${student.grade}`} avatar />

      <div className="max-w-lg mx-auto px-4 pt-4 space-y-4 animate-fade-in">

        {/* ── My progress | League ─────────────────────────────────── */}
        <nav aria-label="Progress sections" className="flex gap-1 bg-soft border-2 border-line rounded-control p-1">
          <span
            aria-current="page"
            className="flex-1 min-h-[48px] flex items-center justify-center rounded-note bg-card border-2 border-ink text-label font-extrabold text-ink"
          >
            My progress
          </span>
          <Link
            href="/leaderboard"
            className="flex-1 min-h-[48px] flex items-center justify-center rounded-note border-2 border-transparent text-label font-extrabold text-ink-muted hover:text-ink transition-colors"
          >
            <span aria-hidden="true">🏆&nbsp;</span>League
          </Link>
        </nav>

        {/* ── 1. Hero: how many topics are mastered ────────────────── */}
        <Card as="section" pop aria-label="Topics mastered">
          <div className="flex items-center gap-4">
            {hasPractised ? (
              <MasteredRing mastered={masteredCount} total={totalTopics} pct={hero.pct} />
            ) : (
              <div className="shrink-0">
                <Sparky mood="happy" size={88} />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h2 className="font-display text-heading text-ink leading-tight">{hero.title}</h2>
              <p className="text-label text-ink-muted mt-1">{hero.line}</p>
            </div>
          </div>
          {hasPractised ? (
            <div className="flex items-center gap-2 flex-wrap mt-3">
              <StatChip emoji="✅">{`${stats.totalSolved} solved`}</StatChip>
              <StatChip emoji="🔥">
                {stats.streakDays > 0
                  ? `${stats.streakDays} day streak`
                  : 'No streak yet'}
              </StatChip>
              <StatChip emoji="🎯">{`${overallRightPct}% right`}</StatChip>
            </div>
          ) : (
            <div className="mt-3">
              <Button href="/practice" full>
                Start practising <span aria-hidden="true">→</span>
              </Button>
            </div>
          )}
        </Card>

        {/* ── 2. Topics, by how well the child knows them ──────────── */}
        {groups.length > 0 && (
          <section className="space-y-3">
            <SectionTitle>My topics</SectionTitle>
            <p className="text-label text-ink-muted">Tap a topic to practise it.</p>
            {groups.map((group) => (
              <BandGroup key={group.band.id} group={group} />
            ))}
          </section>
        )}

        {/* ── 3. Lately ────────────────────────────────────────────── */}
        {lately.length > 0 && (
          <Card as="section">
            <SectionTitle>Lately</SectionTitle>
            <ul className="space-y-3 mt-2">
              {lately.slice(0, 3).map((act, i) => {
                const band = masteryBand(act.pct);
                return (
                  <li key={i} className="flex items-center gap-3">
                    <span className="w-12 h-12 rounded-tile bg-soft border-2 border-line flex items-center justify-center text-2xl shrink-0" aria-hidden="true">
                      📚
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-label font-extrabold text-ink truncate">{act.topicName}</span>
                      <span className="block text-caption text-ink-muted">{`${act.correct} of ${act.attempted} right · ${act.timeAgo}`}</span>
                    </span>
                    <span className={`text-label font-extrabold ${band.text}`}>{`${act.pct}%`}</span>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {/* ── 4. This week ─────────────────────────────────────────── */}
        {week.length > 0 && (
          <Card as="section">
            <SectionTitle>This week</SectionTitle>
            <p className="text-label text-ink-muted">Questions you answered each day</p>
            <div className="flex items-end gap-1.5 mt-3">
              {week.map(({ date, count }) => (
                <div key={date} className="flex-1 flex flex-col items-center gap-1">
                  <span className="text-caption text-ink-muted min-h-[18px]">
                    {count > 0 ? count : ''}
                  </span>
                  <div className="w-full relative bg-soft rounded-sm h-14">
                    <div
                      className="absolute bottom-0 left-0 right-0 rounded-sm transition-[height] duration-500 bg-action"
                      style={{
                        height: count > 0 ? `${Math.max(4, Math.round((count / maxBar) * 56))}px` : '0px',
                      }}
                    />
                  </div>
                  <span className="text-caption text-ink-muted">{date}</span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* ── 5. How ready am I for the exam? ──────────────────────── */}
        {hasPractised && (
          <Card as="section">
            <SectionTitle>How ready am I for the exam?</SectionTitle>
            <div
              className="ui-meter h-4 mt-2"
              role="img"
              aria-label={`${readiness} out of 100`}
            >
              <div className="h-full bg-action" style={{ width: `${readiness}%` }} />
            </div>
            <p className="text-label text-ink mt-2">
              <span className="font-extrabold">{`${readiness} out of 100. `}</span>
              <span aria-hidden="true">{readinessWords.emoji} </span>
              {readinessWords.text}
            </p>
          </Card>
        )}

        {/* ── More ─────────────────────────────────────────────────── */}
        <div className="space-y-3">
          <ListRow
            href="/learn/mistakes"
            emoji="🔍"
            title="Slips to watch for"
            sub="Common slips and how to dodge them"
          />
          <ListRow
            href="/progress/report"
            emoji="📨"
            title="Share with a parent"
            sub="Make a report a grown-up can read"
          />
        </div>
      </div>
    </div>
  );
}
