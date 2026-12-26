'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import { logError } from '@/lib/logger';
import { useRouter } from 'next/navigation';
import type { DashboardData, TopicWithProgress } from '@/types';
import Sparky from '@/components/Sparky';
import NudgeBubble from '@/components/NudgeBubble';
import { computeNudge, markMasteryShown, type Nudge } from '@/lib/nudges';
import { getAccessibleGrades, isGradeAccessible } from '@/lib/gradeAccess';
import { MONETIZATION_ENABLED, UNLIMITED_TIER } from '@/lib/monetization';
import { TOPIC_ORDER } from '@/lib/sharedUtils';
import TopicList, { getListedTopics } from '@/components/topics/TopicList';
import { progressByTopicId } from '@/components/topics/useTopicProgress';
import ChaptersSkeleton from './ChaptersSkeleton';
import { useStudent } from '@/components/shell/StudentProvider';
import { resolveStudentId } from '@/components/shell/restoreStudentId';

// ── Topic metadata ─────────────────────────────────────────────────────────────

const GRADE_EMOJI: Record<number, string> = {
  2: '🌱', 3: '🌿', 4: '🌳', 5: '🍀', 6: '⭐', 7: '🌟', 8: '🏆', 9: '🎯',
};

const TOPIC_EMOJI: Record<string, string> = {
  'ch01-05': '🔢', 'ch06':    '🔑', 'ch07-08': '🍕', 'ch09-10': '➗',
  'ch11':    '📊', 'ch12':    '📏', 'ch13':    '🔤', 'ch14':    '⚖️',
  'ch15':    '🧩', 'ch16':    '🔢', 'ch17':    '🕐', 'ch18':    '📐',
  'ch19':    '🔺', 'ch20':    '⬜', 'ch21':    '⭕', 'dh':      '📈',
};

const DAILY_GOAL = 10;

function getHearts(): number {
  if (typeof window === 'undefined') return 5;
  const today     = new Date().toDateString();
  const savedDate = localStorage.getItem('mathspark_hearts_date');
  if (savedDate !== today) {
    localStorage.setItem('mathspark_hearts', '5');
    localStorage.setItem('mathspark_hearts_date', today);
    return 5;
  }
  return parseInt(localStorage.getItem('mathspark_hearts') ?? '5', 10);
}

/** Sign-in is gone: forget this device's child (same keys as the Progress page). */
function clearChildFromDevice(): void {
  try {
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

// ── Loading skeleton ───────────────────────────────────────────────────────────

// Lives in ./ChaptersSkeleton.tsx so loading.tsx shows the very same placeholder.

// ── Main component ─────────────────────────────────────────────────────────────

export default function ChaptersPage() {
  const router = useRouter();

  const [data,          setData]          = useState<DashboardData | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [fetchError,    setFetchError]    = useState(false);
  const [hearts,        setHearts]        = useState(5);
  const [nudge,         setNudge]         = useState<Nudge | null>(null);
  // Start on the child's own grade, from the student the app shell loaded on the
  // server: the same on the server and in the browser, so no Grade 4 flash.
  const { student: shellStudent } = useStudent();
  const [selectedGrade, setSelectedGrade] = useState<number>(
    shellStudent && shellStudent.grade >= 2 && shellStudent.grade <= 9 ? shellStudent.grade : 4,
  );
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [lockedGradeTarget, setLockedGradeTarget] = useState<number | null>(null);
  const gradeTabsRef = useRef<HTMLDivElement>(null);
  // The grade last taken from the dashboard, and whether the child has put a
  // nudge away (see applyDashboard below).
  const syncedGradeRef = useRef<number | null>(null);
  const nudgeDismissedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setHearts(getHearts());

    // Show the dashboard (from this device's copy or the server).
    // `fresh` is true for the server's answer, which may replace the copy.
    function applyDashboard(d: DashboardData, fresh: boolean): void {
      setData(d);
      setLoading(false);
      // Sync grade from server (source of truth). The same grade arriving a
      // second time (copy, then server) must not move a tab the child has
      // already switched to; only a different grade does.
      const serverGrade = d.student.grade;
      if (serverGrade >= 2 && serverGrade <= 9) {
        if (syncedGradeRef.current !== serverGrade) {
          setSelectedGrade(serverGrade);
          syncedGradeRef.current = serverGrade;
        }
        try { localStorage.setItem('mathspark_student_grade', String(serverGrade)); } catch { /* storage unavailable */ }
      }
      try { localStorage.setItem('mathspark_subscription_tier', String(d.subscriptionTier ?? 0)); } catch { /* storage unavailable */ }
      // A nudge the child has put away stays away when the fresh answer lands.
      if (fresh && nudgeDismissedRef.current) return;
      const n = computeNudge({
        streakDays:     d.stats.streakDays,
        topicsMastered: d.stats.topicsMastered,
        topics:         d.topics,
      });
      if (n || fresh) setNudge(n);
    }

    // An empty localStorage (iOS clears it) is not "signed out": ask the
    // session first, and only send a truly signed-out visitor to /start.
    resolveStudentId(shellStudent).then((who) => {
      if (cancelled) return;
      if (who.status === 'signed-out') { router.replace('/start'); return; }
      if (who.status === 'unknown') { setFetchError(true); setLoading(false); return; }

      const CACHE_KEY = `mathspark_dashboard_${who.id}`;
      const CACHE_TTL = 5 * 60 * 1000;

      // This device's copy shows at once, but it is never the last word: the
      // server is always asked as well, so mastery colours are up to date
      // straight after a practice session (the copy is not cleared then).
      let showedCopy = false;
      try {
        const cached = localStorage.getItem(CACHE_KEY);
        if (cached) {
          const { data: cachedData, ts } = JSON.parse(cached) as { data: DashboardData; ts: number };
          const usable = !!cachedData && !!cachedData.student && !!cachedData.stats && Array.isArray(cachedData.topics);
          if (usable && Date.now() - ts < CACHE_TTL) {
            applyDashboard(cachedData, false);
            showedCopy = true;
          }
        }
      } catch { /* unreadable copy: wait for the server */ }

      // The sign-in has run out (or the account is gone): not a connection problem.
      let signedOut = false;
      fetch('/api/dashboard', { cache: 'no-store' })
        .then((r) => {
          if (r.status === 401 || r.status === 404) {
            signedOut = true;
            throw new Error('Signed out');
          }
          if (!r.ok) throw new Error('Fetch failed');
          return r.json();
        })
        .then((d: DashboardData) => {
          if (cancelled) return;
          applyDashboard(d, true);
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify({ data: d, ts: Date.now() }));
          } catch { /* ignore storage errors */ }
        })
        .catch((err) => {
          if (cancelled) return;
          if (signedOut) {
            // Send the child to log in again; Retry here would only loop.
            clearChildFromDevice();
            router.replace('/student/login');
            return;
          }
          logError('[chapters] fetch topics', err);
          // With the copy on screen, a failed refresh changes nothing.
          if (!showedCopy) { setFetchError(true); setLoading(false); }
        });
    });

    return () => { cancelled = true; };
  }, []);  // eslint-disable-line react-hooks/exhaustive-deps

  const studentGrade     = data?.student.grade ?? 4;
  const subscriptionTier = MONETIZATION_ENABLED ? (data?.subscriptionTier ?? 0) : UNLIMITED_TIER;

  // Accessible grade sets
  const { fullAccess, sampleOnly } = getAccessibleGrades(studentGrade, subscriptionTier);

  // Topics for the selected grade
  const topicsForGrade = useMemo<TopicWithProgress[]>(() => {
    const allT = data?.topics ?? [];
    if (selectedGrade === 4) {
      return allT.filter((t) => TOPIC_ORDER.includes(t.id));
    }
    return allT.filter((t) => t.id === `grade${selectedGrade}`);
  }, [data?.topics, selectedGrade]);

  // "Also accessible" lower grades (only shown for non-grade-4 selected tabs)
  const lowerGrades = useMemo(
    () => selectedGrade !== 4 ? fullAccess.filter((g) => g < selectedGrade).sort((a, b) => b - a) : [],
    [fullAccess, selectedGrade],
  );

  // Progress by database topic id, for the shared topic list. The dashboard
  // only reports the child's own grade, so another grade's tab shows no numbers.
  const topicProgress = useMemo(() => progressByTopicId(data?.topics), [data?.topics]);

  // Syllabus coverage stats (used by the coverage bar)
  const syllabusCoverage = useMemo(() => {
    const started = topicsForGrade.filter((t) => t.attempted >= 5).length;
    const total = topicsForGrade.length || 1;
    const pct = Math.round(started / total * 100);
    return { started, total, pct };
  }, [topicsForGrade]);

  // Weak topics for recommendations
  const weakTopics = useMemo(() => {
    return [...topicsForGrade]
      .filter((t) => t.attempted > 0 && t.mastery !== 'Mastered')
      .sort((a, b) => (a.correct / Math.max(a.attempted, 1)) - (b.correct / Math.max(b.attempted, 1)))
      .slice(0, 2);
  }, [topicsForGrade]);

  if (loading) return <ChaptersSkeleton />;
  if (fetchError || !data) return (
    <div className="min-h-screen bg-paper flex flex-col items-center justify-center gap-4 pb-24">
      <p className="text-ink font-extrabold text-lg">Oops! Sparky tripped over a number</p>
      <p className="text-ink-muted text-sm">Could not load chapters. Check your connection.</p>
      <button onClick={() => window.location.reload()} className="min-h-[48px] bg-action hover:bg-action-dark text-white font-extrabold px-6 py-2.5 rounded-control border-2 border-ink shadow-hard-sm text-sm active:scale-95 transition-transform">
        Retry
      </button>
    </div>
  );

  const studentName      = data.student.name;
  const streakDays       = data.stats.streakDays;
  const xp               = data.stats.totalLifetimeXP;
  const todayCorrect     = data.weeklyData?.[data.weeklyData.length - 1]?.count ?? 0;
  const goalMet          = todayCorrect >= DAILY_GOAL;

  // In a keyed grade (Grade 5 and the like) every topic shares ONE progress
  // record, for the whole grade. A count of "topics started" worked out from it
  // would say 1 of 1 after five questions, so it is not shown for such a grade,
  // and "Recommended for You" must name one topic, not the whole grade.
  // (Grade 4 has both kinds: chapters with their own record, and a few added topics that
  // share one. Its chapters still count, so this is true only when EVERY topic shares.)
  const sharesProgress = getListedTopics(selectedGrade).every((n) => Boolean(n.subTopicKey));
  // The weakest single topic, as the dashboard already works it out: a link
  // that opens exactly that topic (it carries `subTopic=`), and its name.
  const weakest = data as unknown as { weakestTopicHref?: string | null; weakestTopicLabel?: string | null };
  const weakTopicHref =
    typeof weakest.weakestTopicHref === 'string' && weakest.weakestTopicHref.indexOf('subTopic=') !== -1
      ? weakest.weakestTopicHref
      : null;
  const weakTopicLabel = typeof weakest.weakestTopicLabel === 'string' ? weakest.weakestTopicLabel : '';

  function handleGradeTabClick(g: number) {
    const access = isGradeAccessible(g, studentGrade, subscriptionTier);
    if (access.locked) {
      setLockedGradeTarget(g);
      setShowUpgradeModal(true);
      return;
    }
    setSelectedGrade(g);
  }

  return (
    <div className="min-h-screen bg-paper pb-24">
      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-50 h-14 bg-ink flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="animate-sparky-bounce">
            <Sparky mood="happy" size={30} />
          </div>
          <span className="font-display text-title text-white">MathSpark</span>
        </div>
        <div className="flex items-center gap-3">
          {/* Streak */}
          <div className="flex items-center gap-1 bg-white/15 rounded-full px-2.5 py-1">
            <span className="text-sm" aria-hidden="true">🔥</span>
            <span className="text-white text-xs font-extrabold">{streakDays}<span className="sr-only"> day streak</span></span>
          </div>
          {/* XP */}
          <div className="flex items-center gap-1 bg-white/15 rounded-full px-2.5 py-1">
            <span className="text-sm" aria-hidden="true">💎</span>
            <span className="text-white text-xs font-extrabold">{xp}<span className="sr-only"> XP</span></span>
          </div>
          {/* Hearts */}
          <div className="flex items-center gap-0.5">
            {[1,2,3,4,5].map((h) => (
              <span
                key={h}
                className="text-sm transition-opacity duration-300"
                style={{ opacity: h <= hearts ? 1 : 0.2 }}
                aria-hidden="true"
              >❤️</span>
            ))}
          </div>
          {/* Avatar */}
          <div className="w-8 h-8 rounded-full bg-star flex items-center justify-center font-extrabold text-sm text-ink border-2 border-white" aria-hidden="true">
            {studentName ? studentName[0].toUpperCase() : '?'}
          </div>
        </div>
      </div>

      {/* ── Nudge ───────────────────────────────────────────────────────── */}
      {nudge && (
        <NudgeBubble
          nudge={nudge}
          onDismiss={() => {
            if (nudge.mood === 'celebrating') {
              const topic = data.topics.find(
                (t) => t.mastery === 'Mastered' && nudge.message.includes(t.name),
              );
              if (topic) markMasteryShown(topic.id);
            }
            nudgeDismissedRef.current = true;
            setNudge(null);
          }}
        />
      )}

      {/* ── Greeting ────────────────────────────────────────────────────── */}
      <div className="px-4 pt-5 pb-2">
        <h1 className="text-heading text-ink">
          Hi {studentName}! What shall we practice today? <span aria-hidden="true">🌟</span>
        </h1>
        <p className="text-sm text-ink-muted font-semibold mt-0.5">
          {goalMet
            ? <>Daily goal met! <span aria-hidden="true">🎯</span> {todayCorrect} correct today</>
            : `${todayCorrect} / ${DAILY_GOAL} questions correct today`}
        </p>
      </div>

      {/* ── Grade switcher tabs ──────────────────────────────────────────── */}
      <div
        ref={gradeTabsRef}
        className="flex gap-2 px-4 pb-3 overflow-x-auto no-scrollbar"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {[2, 3, 4, 5, 6, 7, 8, 9].map((g) => {
          const access = isGradeAccessible(g, studentGrade, subscriptionTier);
          const isSelected = selectedGrade === g;
          const isEnrolled = g === studentGrade;

          let tabCls = 'flex-shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-extrabold border-2 transition-colors min-h-[48px] ';
          if (isSelected) {
            tabCls += 'bg-action border-action text-white';
          } else if (access.full) {
            tabCls += 'bg-white border-line text-ink hover:border-ink';
          } else if (access.sample) {
            tabCls += 'bg-white border-line text-ink-muted hover:border-ink';
          } else {
            tabCls += 'bg-gray-50 border-line text-ink-muted opacity-75';
          }

          return (
            <button
              key={g}
              onClick={() => handleGradeTabClick(g)}
              aria-pressed={isSelected}
              className={tabCls}
            >
              <span aria-hidden="true">{GRADE_EMOJI[g]}</span>
              <span>Gr {g}</span>
              {isEnrolled && !isSelected && (
                <span className="w-1.5 h-1.5 rounded-full bg-action" aria-hidden="true" />
              )}
              {isEnrolled && <span className="sr-only"> (your grade)</span>}
              {access.sample && <><span className="text-xs" aria-hidden="true">🔓</span><span className="sr-only"> (sample questions)</span></>}
              {access.locked && <><span className="text-xs" aria-hidden="true">🔒</span><span className="sr-only"> (locked)</span></>}
            </button>
          );
        })}
      </div>

      {/* ── Syllabus Coverage Bar ────────────────────────────────────────── */}
      {/* Only where each topic has its own progress record (see `sharesProgress`). */}
      {!sharesProgress && (
      <div className="px-4 pb-3">
        <div className="flex items-center justify-between text-xs font-extrabold text-ink-muted mb-1.5">
          <span>Syllabus Coverage</span>
          <span>{syllabusCoverage.started} / {syllabusCoverage.total} topics started</span>
        </div>
        <div className="h-2 bg-soft rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-[width] duration-700"
            style={{
              width: `${syllabusCoverage.pct}%`,
              background: '#4f46e5',
            }}
          />
        </div>
      </div>
      )}

      {/* ── Recommended topic, keyed grade: the one weakest topic, by name ── */}
      {selectedGrade === (data.student.grade ?? 4) && sharesProgress && weakTopicHref && weakTopicLabel && (
        <div className="px-4 pb-3">
          <p className="text-xs font-extrabold mb-2 text-ink-muted">
            <span aria-hidden="true">🎯 </span>Recommended for You
          </p>
          <button
            onClick={() => router.push(weakTopicHref)}
            className="w-full min-h-[48px] flex items-center gap-3 bg-white rounded-card px-3 py-3 border-2 border-line border-l-[10px] border-l-action active:scale-[0.98] transition-transform text-left"
          >
            <span className="text-xl shrink-0" aria-hidden="true">📚</span>
            <div className="flex-1 min-w-0">
              <p className="text-ink font-extrabold text-sm truncate">{weakTopicLabel}</p>
              <p className="text-ink-muted text-xs font-medium">A little more practice will help here</p>
            </div>
            <span className="text-action text-xs font-extrabold shrink-0">Practice →</span>
          </button>
        </div>
      )}

      {/* ── Recommended Topics (from weak + low-coverage topics) ──────────── */}
      {selectedGrade === (data.student.grade ?? 4) && !sharesProgress && weakTopics.length > 0 && (
        <div className="px-4 pb-3">
          <p className="text-xs font-extrabold mb-2 text-ink-muted">
            <span aria-hidden="true">🎯 </span>Recommended for You
          </p>
          <div className="space-y-2">
            {weakTopics.map((t) => {
              const pct = t.attempted > 0 ? Math.round(t.correct / t.attempted * 100) : 0;
              const emoji = TOPIC_EMOJI[t.id] ?? '📚';
              return (
                <button
                  key={t.id}
                  onClick={() => router.push(`/practice/${t.id}`)}
                  className="w-full flex items-center gap-3 bg-white rounded-card px-3 py-3 border-2 border-line border-l-[10px] border-l-action active:scale-[0.98] transition-transform text-left"
                >
                  <span className="text-xl shrink-0" aria-hidden="true">{emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-ink font-extrabold text-sm truncate">{t.name}</p>
                    <p className="text-ink-muted text-xs font-medium">
                      {pct}% accuracy · {t.attempted} attempts
                    </p>
                  </div>
                  <span className="text-action text-xs font-extrabold shrink-0">Practice →</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Mock test entry card ────────────────────────────────────────── */}
      <div className="px-4 pt-1">
        <button
          onClick={() => router.push('/test')}
          className="w-full bg-white border-2 border-line rounded-card px-4 py-3.5 flex items-center gap-3 mb-3 active:scale-[0.98] transition-transform"
        >
          <span className="text-2xl" aria-hidden="true">📝</span>
          <div className="text-left flex-1">
            <p className="text-ink font-extrabold text-sm leading-tight">IPM Mock Test</p>
            <p className="text-ink-muted text-xs">Timed · No hints · Full paper simulation</p>
          </div>
          <span className="text-ink-muted text-sm" aria-hidden="true">→</span>
        </button>
      </div>

      {/* ── Topics for the selected grade ───────────────────────────────── */}
      {/* The same list as the Learn tab. A topic opens its own page, where
          Practise comes first and its lesson, drill, flashcards and the rest
          follow (so this page no longer links to lessons or flashcards itself). */}
      <div className="px-4 pt-1">
        <TopicList
          grade={selectedGrade}
          from="practice"
          progress={selectedGrade === studentGrade ? topicProgress : null}
          sample={isGradeAccessible(selectedGrade, studentGrade, subscriptionTier).sample}
        />

        {selectedGrade === 4 ? (
          <>
            {/* Past papers are taken as tests. Their questions are also filed under the
                topic each one tests, so every topic above ends on real exam questions. */}
            <div className="mt-6">
              <p className="text-xs font-extrabold mb-2 text-ink-muted">
                <span aria-hidden="true">📄 </span>IPM Past Papers
              </p>
              <button
                onClick={() => router.push('/test')}
                className="w-full text-left bg-white border-2 border-line rounded-card p-4 min-h-[48px] flex items-center gap-4 active:scale-[0.98] transition-transform"
              >
                <span className="text-3xl" aria-hidden="true">🏆</span>
                <div className="flex-1">
                  <p className="text-ink font-extrabold text-sm">Try a real IPM paper</p>
                  <p className="text-ink-muted text-xs mt-0.5">Past papers, timed like the real exam</p>
                </div>
                <span className="text-ink-muted text-sm" aria-hidden="true">→</span>
              </button>
            </div>
          </>
        ) : (
          // Other grades: lower-grade tiles
          <>
            {/* Also accessible: lower grades */}
            {lowerGrades.length > 0 && (
              <div className="mt-6">
                <p className="text-xs font-extrabold mb-2 text-ink-muted">
                  Also accessible
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {lowerGrades.map((g) => {
                    const t = data.topics.find((x) => x.id === `grade${g}`);
                    return (
                      <button
                        key={g}
                        onClick={() => { setSelectedGrade(g); }}
                        className="bg-white border-2 border-line rounded-control p-3 flex items-center gap-2 active:scale-[0.97] transition-transform text-left min-h-[48px]"
                      >
                        <span className="text-xl" aria-hidden="true">{GRADE_EMOJI[g]}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-extrabold text-ink truncate">Grade {g}</p>
                          <p className="text-xs text-ink-muted">
                            {t ? `${t.correct} solved` : 'Not started'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* ── Upgrade modal for locked grades ────────────────────────────── */}
      {showUpgradeModal && lockedGradeTarget && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="chapters-locked-title"
            className="bg-white rounded-card border-2 border-ink p-6 w-full max-w-sm shadow-hard-lg space-y-4 animate-slide-up"
          >
            <div className="text-center">
              <span className="text-5xl" aria-hidden="true">🔒</span>
              <h3 id="chapters-locked-title" className="text-heading text-ink mt-2">
                Grade {lockedGradeTarget} is locked
              </h3>
              <p className="text-ink-muted text-sm mt-1">
                Upgrade your plan to access Grade {lockedGradeTarget} <span aria-hidden="true">{GRADE_EMOJI[lockedGradeTarget]}</span> questions
              </p>
            </div>
            <button
              onClick={() => { setShowUpgradeModal(false); router.push('/pricing'); }}
              className="w-full min-h-[48px] bg-action hover:bg-action-dark text-white font-extrabold rounded-control border-2 border-ink shadow-hard-sm text-sm"
            >
              Upgrade Plan <span aria-hidden="true">🚀</span>
            </button>
            <button
              onClick={() => setShowUpgradeModal(false)}
              className="w-full min-h-[48px] text-center text-ink-muted text-sm font-semibold py-2"
            >
              Not now
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
