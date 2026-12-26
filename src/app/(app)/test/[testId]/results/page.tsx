'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Confetti from '@/components/Confetti';
import DuoButton from '@/components/DuoButton';
import KatexRenderer from '@/components/KatexRenderer';
import ShareSheet from '@/components/ShareSheet';
import FigureView from '@/components/figures/FigureView';
import StepPlayer, { hasSolutionSteps } from '@/components/figures/StepPlayer';
import { TOPIC_TREE } from '@/data/topicTree';
import type { TopicNode } from '@/data/topicTree';
import { matchesSubTopicKey } from '@/lib/sharedUtils';
import type { MockTestDetail, MockTestResponse, TopicResult, Recommendation } from '@/types';

// ── Topic metadata ────────────────────────────────────────────────────────────

const TOPIC_NAMES: Record<string, string> = {
  'ch01-05': 'Number System & Place Value', 'ch06': 'Factors & Multiples',
  'ch07-08': 'Fractions',                  'ch09-10': 'Operations & BODMAS',
  'ch11':    'Decimal Fractions',          'ch12': 'Decimal Units',
  'ch13':    'Algebraic Expressions',      'ch14': 'Equations',
  'ch15':    'Puzzles & Magic Squares',    'ch16': 'Sequence & Series',
  'ch17':    'Time & Calendar',            'ch18': 'Angles',
  'ch19':    'Triangles',                  'ch20': 'Quadrilaterals',
  'ch21':    'Circle',                     'dh':   'Data Handling',
  // Grade pool topics
  'grade2':  'Grade 2 Practice',
  'grade3':  'Grade 3 Practice',
  'grade4':  'Grade 4 IPM Practice',
  'grade5':  'Grade 5 Practice',
  'grade6':  'Grade 6 Practice',
  'grade7':  'Grade 7 Practice',
  'grade8':  'Grade 8 Practice',
  'grade9':  'Grade 9 Practice',
};

const TOPIC_EMOJI: Record<string, string> = {
  'ch01-05': '🔢', 'ch06': '🔑', 'ch07-08': '🍕', 'ch09-10': '➗',
  'ch11': '📊', 'ch12': '📏', 'ch13': '🔤', 'ch14': '⚖️',
  'ch15': '🧩', 'ch16': '🔢', 'ch17': '🕐', 'ch18': '📐',
  'ch19': '🔺', 'ch20': '⬜', 'ch21': '⭕', 'dh': '📈',
  'grade2': '🌱', 'grade3': '🌿', 'grade4': '🎯',
  'grade5': '⭐', 'grade6': '🌟', 'grade7': '🏆',
  'grade8': '🔥', 'grade9': '💎',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function getGradeBand(pct: number): { label: string; color: string } {
  if (pct >= 90) return { label: 'Outstanding! 🏆', color: 'text-success' };
  if (pct >= 80) return { label: 'Excellent! ⭐',   color: 'text-success' };
  if (pct >= 70) return { label: 'Good work! 👍',   color: 'text-ink' };
  if (pct >= 60) return { label: 'Keep going! 💪',  color: 'text-hint-ink' };
  return { label: 'More practice needed 📚', color: 'text-retry' };
}

// ── Topic of a question ───────────────────────────────────────────────────────

type ResultQuestion = NonNullable<MockTestResponse['question']> & { nodeId?: string | null };

/** Where a question's result is counted, and where "practise this" goes. */
interface TopicBucket { key: string; name: string; emoji: string; href: string }

/** Practice link for a topic; keyed grades share one DB topic, so it carries the sub-topic. */
function practiceHref(dbTopicId: string, subTopicKey?: string): string {
  return subTopicKey
    ? `/practice/${dbTopicId}?subTopic=${encodeURIComponent(subTopicKey)}`
    : `/practice/${dbTopicId}`;
}

/**
 * Grades 2, 3 and 5-9 keep every question under one topicId (gradeN), so the
 * breakdown groups by the topic-tree node instead: the question's nodeId, or
 * else the node whose subTopicKey its sub-topic label matches. Grade 4's
 * chapter topics (ch06, ...) stay as they are.
 */
function topicBucketFor(q: ResultQuestion): TopicBucket {
  if (/^grade\d+$/.test(q.topicId)) {
    let node: TopicNode | undefined;
    if (q.nodeId) node = TOPIC_TREE.find((n) => n.id === q.nodeId);
    if (!node) {
      node = TOPIC_TREE.find((n) =>
        n.dbTopicId === q.topicId && !!n.subTopicKey && matchesSubTopicKey(q.subTopic, n.subTopicKey));
    }
    if (node) {
      return { key: node.id, name: node.name, emoji: node.emoji, href: practiceHref(node.dbTopicId, node.subTopicKey) };
    }
  }
  return {
    key: q.topicId,
    name: TOPIC_NAMES[q.topicId] ?? q.topicId,
    emoji: TOPIC_EMOJI[q.topicId] ?? '📚',
    href: practiceHref(q.topicId),
  };
}

// ── Analytics computation ─────────────────────────────────────────────────────

type TopicRow = TopicResult & { emoji: string; href: string };
type TopicRecommendation = Recommendation & { href: string };

function computeTopicResults(responses: MockTestResponse[]): TopicRow[] {
  const map = new Map<string, { bucket: TopicBucket; correct: number; total: number; timeMs: number }>();
  for (const r of responses) {
    if (!r.question) continue;
    const bucket = topicBucketFor(r.question);
    if (!map.has(bucket.key)) map.set(bucket.key, { bucket, correct: 0, total: 0, timeMs: 0 });
    const entry = map.get(bucket.key)!;
    entry.total++;
    if (r.isCorrect) entry.correct++;
    entry.timeMs += r.timeTakenMs ?? 0;
  }
  return Array.from(map.values()).map(({ bucket, correct, total, timeMs }) => ({
    topicId: bucket.key,
    topicName: bucket.name,
    emoji: bucket.emoji,
    href: bucket.href,
    correct,
    total,
    accuracy: total > 0 ? correct / total : 0,
    avgTimeMs: total > 0 ? timeMs / total : 0,
  })).sort((a, b) => a.accuracy - b.accuracy);
}

function computeRecommendations(topicResults: TopicRow[]): TopicRecommendation[] {
  const recs: TopicRecommendation[] = [];
  for (const t of topicResults) {
    if (t.accuracy < 0.6) {
      recs.push({ type: 'priority', topicId: t.topicId, topicName: t.topicName, href: t.href, reason: `${Math.round(t.accuracy * 100)}% this time. Some practice will help` });
    } else if (t.avgTimeMs > 90_000) {
      recs.push({ type: 'speed', topicId: t.topicId, topicName: t.topicName, href: t.href, reason: `Avg ${formatMs(t.avgTimeMs)} per question. Practise for speed` });
    } else if (t.accuracy >= 0.8) {
      recs.push({ type: 'strength', topicId: t.topicId, topicName: t.topicName, href: t.href, reason: `${Math.round(t.accuracy * 100)}%. Great work!` });
    }
  }
  // Sort: priority first, then speed, then strength
  return recs.sort((a, b) => {
    const order = { priority: 0, speed: 1, strength: 2 };
    return order[a.type] - order[b.type];
  });
}

// ── Score ring SVG ────────────────────────────────────────────────────────────

function ScoreRing({ pct, score, total }: { pct: number; score: number; total: number }) {
  const r = 54;
  const circ = 2 * Math.PI * r;
  const dash = circ * (pct / 100);
  const color = pct >= 70 ? '#12805c' : pct >= 40 ? '#f5a400' : '#c62f3d';
  const trackColor = pct >= 70 ? '#dff6ea' : pct >= 40 ? '#fff1b8' : '#fde8ea';

  return (
    <div className="relative inline-flex items-center justify-center">
      <svg width="140" height="140" className="-rotate-90">
        <circle cx="70" cy="70" r={r} fill="none" stroke={trackColor} strokeWidth="12" />
        <circle
          cx="70" cy="70" r={r} fill="none" stroke={color} strokeWidth="12"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 1.2s ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-3xl font-extrabold text-ink">{score}</span>
        <span className="text-ink-muted text-sm font-bold">/{total}</span>
      </div>
    </div>
  );
}

// ── Section: Accordion item for question playback ─────────────────────────────

function QuestionAccordion({ r, idx }: { r: MockTestResponse; idx: number }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  if (!r.question) return null;

  const q = r.question;
  const options: Array<{ key: string; text: string }> = [
    { key: 'A', text: q.option1 }, { key: 'B', text: q.option2 },
    { key: 'C', text: q.option3 }, { key: 'D', text: q.option4 },
  ];

  const misconception =
    r.selectedAnswer === 'A' ? q.misconceptionA :
    r.selectedAnswer === 'B' ? q.misconceptionB :
    r.selectedAnswer === 'C' ? q.misconceptionC :
    r.selectedAnswer === 'D' ? q.misconceptionD : '';

  return (
    <div className="bg-white border-2 border-line rounded-card overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-soft transition-colors"
      >
        <span className="text-xs font-extrabold text-ink-muted w-8 flex-shrink-0">Q{idx + 1}</span>
        <span className="flex-1 text-sm font-semibold text-ink line-clamp-1">{q.questionText}</span>
        <span className="text-xs text-ink-muted flex-shrink-0">{r.timeTakenMs ? formatMs(r.timeTakenMs) : '—'}</span>
        <span className="text-lg flex-shrink-0">{r.isCorrect ? '✅' : r.selectedAnswer ? '❌' : '⬜'}</span>
        <span className="text-ink-muted text-sm">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="px-4 pb-4 border-t-2 border-line pt-3 space-y-3">
          <p className="text-ink text-sm font-medium">{q.questionText}</p>
          {q.questionLatex && <KatexRenderer latex={q.questionLatex} />}
          {q.visual && q.visual.figure && <FigureView spec={q.visual.figure} />}

          <div className="space-y-2">
            {options.map(({ key, text }) => {
              const isSelected = r.selectedAnswer === key;
              const isCorrect  = q.correctAnswer === key;
              const cls =
                isCorrect  ? 'bg-success-soft border-success text-ink' :
                isSelected ? 'bg-retry-soft border-retry text-retry' :
                             'bg-white border-line text-ink-muted';
              return (
                <div key={key} className={`flex items-center gap-2 px-3 py-2 rounded-control border-2 text-sm font-bold ${cls}`}>
                  <span className="font-extrabold w-5 flex-shrink-0">{key}</span>
                  <span>{text}</span>
                  {isCorrect && <span className="ml-auto text-success">✓</span>}
                  {isSelected && !isCorrect && <span className="ml-auto text-retry">✗</span>}
                </div>
              );
            })}
          </div>

          {!r.isCorrect && misconception && (
            <div className="bg-hint border-2 border-dashed border-hint-ink rounded-control px-3 py-2">
              <p className="text-xs font-extrabold text-hint-ink mb-0.5">💡 Common mistake</p>
              <p className="text-xs text-hint-ink font-medium">{misconception}</p>
            </div>
          )}

          {/* The solution, one step at a time, with the figure for each step */}
          {hasSolutionSteps(q) && (
            <div className="bg-white border-2 border-line rounded-control p-3">
              <p className="text-sm font-extrabold text-ink mb-3">
                <span aria-hidden="true">📖</span> Step by step
              </p>
              <StepPlayer question={q} />
            </div>
          )}

          <button
            onClick={() => router.push(topicBucketFor(q).href)}
            className="w-full min-h-[40px] rounded-control bg-white border-2 border-ink shadow-hard-sm text-ink font-bold text-sm hover:bg-soft transition-colors"
          >
            Practice similar →
          </button>
        </div>
      )}
    </div>
  );
}

// ── Main results page ─────────────────────────────────────────────────────────

export default function TestResultsPage() {
  const router  = useRouter();
  const { testId } = useParams<{ testId: string }>();

  const [test,          setTest]         = useState<MockTestDetail | null>(null);
  const [loading,       setLoading]      = useState(true);
  const [showConfetti,  setShowConfetti] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('topics');
  const [showShare,     setShowShare]    = useState(false);
  const [shareInfo,     setShareInfo]    = useState({ studentId: '', studentName: '', parentEmail: '', parentWhatsApp: '' });

  useEffect(() => {
    setShareInfo({
      studentId:      localStorage.getItem('mathspark_student_id')      ?? '',
      studentName:    localStorage.getItem('mathspark_student_name')    ?? '',
      parentEmail:    localStorage.getItem('mathspark_parent_email')    ?? '',
      parentWhatsApp: localStorage.getItem('mathspark_parent_whatsapp') ?? '',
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
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-line border-t-action rounded-full animate-spin" />
      </div>
    );
  }

  const score    = test.score ?? 0;
  const total    = test.totalQuestions;
  const pct      = total > 0 ? Math.round((score / total) * 100) : 0;
  const grade    = getGradeBand(pct);
  const topicResults = computeTopicResults(test.responses);
  const recommendations = computeRecommendations(topicResults);

  // Difficulty breakdown
  const diffBreakdown = (['Easy', 'Medium', 'Hard'] as const).map((diff) => {
    const relevant = test.responses.filter((r) => r.question?.difficulty === diff);
    const correct  = relevant.filter((r) => r.isCorrect).length;
    return { diff, correct, total: relevant.length };
  });

  // Time used
  const timeUsedMs = test.completedAt && test.startedAt
    ? new Date(test.completedAt).getTime() - new Date(test.startedAt).getTime()
    : null;

  // Slowest questions for time analysis
  const slowest = [...test.responses]
    .filter((r) => r.timeTakenMs > 0)
    .sort((a, b) => b.timeTakenMs - a.timeTakenMs)
    .slice(0, 10);
  const avgTimeMs = test.responses.reduce((s, r) => s + (r.timeTakenMs ?? 0), 0) / total;

  const SECTIONS = [
    { id: 'topics',    label: '📊 Topics'    },
    { id: 'difficulty',label: '📈 Difficulty' },
    { id: 'time',      label: '⏱ Time'       },
    { id: 'playback',  label: '📋 All Qs'    },
    { id: 'plan',      label: '🗺 Study Plan' },
  ];

  return (
    <div className="min-h-screen bg-paper pb-8">
      {showConfetti && <Confetti onDone={() => setShowConfetti(false)} />}

      {/* ── Share sheet ───────────────────────────────────────────────────── */}
      {showShare && shareInfo.studentId && (
        <ShareSheet
          card={{ type: 'mocktest', data: {
            studentName: shareInfo.studentName || 'Student',
            score,
            totalQ: total,
            pct,
            gradeLabel: grade.label,
            strongTopic: topicResults.length > 0 ? topicResults[topicResults.length - 1].topicName : 'Mixed',
            weakTopic:   topicResults.length > 0 ? topicResults[0].topicName : 'Mixed',
            timeUsedMs:  timeUsedMs ?? 0,
            timeLimitMs: test.timeLimitMs,
          }}}
          studentId={shareInfo.studentId}
          parentEmail={shareInfo.parentEmail || undefined}
          parentWhatsApp={shareInfo.parentWhatsApp || undefined}
          onClose={() => setShowShare(false)}
        />
      )}

      {/* ── Score header ─────────────────────────────────────────────────── */}
      <div className="bg-white border-b-2 border-ink px-4 pt-8 pb-6 text-center">
        <ScoreRing pct={pct} score={score} total={total} />
        <h1 className={`text-display mt-3 ${grade.color}`}>{grade.label}</h1>
        <p className="text-ink-muted text-sm font-semibold mt-1">
          {pct}% accuracy
          {timeUsedMs != null && ` · ${formatTime(timeUsedMs)} used`}
        </p>
        <div className="mt-2 flex items-center justify-center gap-2">
          <span className="inline-block bg-soft text-ink border-2 border-line text-xs font-extrabold px-3 py-1 rounded-full">
            {test.type === 'quick' ? 'Quick Test' : test.type === 'half' ? 'Half Paper' : test.type === 'ipm' ? 'IPM Blueprint' : test.type === 'pyq' ? 'Past Year Paper' : test.type === 'mega' ? 'Mega Final' : 'Full Paper'}
          </span>
          <button
            onClick={() => setShowShare(true)}
            style={{ minHeight: 0 }}
            className="bg-white hover:bg-soft text-ink border-2 border-ink text-xs font-extrabold px-3 py-1 rounded-full transition-colors"
          >
            📤 Share
          </button>
        </div>
      </div>

      {/* ── Section tabs ─────────────────────────────────────────────────── */}
      <div className="sticky top-0 z-40 bg-white border-b-2 border-line overflow-x-auto">
        <div className="flex px-2 py-2 gap-1 min-w-max">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSection(s.id)}
              className={`px-4 py-2 rounded-full text-xs font-extrabold whitespace-nowrap transition-colors ${
                activeSection === s.id
                  ? 'bg-action text-white'
                  : 'text-ink-muted hover:text-ink hover:bg-soft'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 pt-4 space-y-4">

        {/* ── Topics section ────────────────────────────────────────────── */}
        {activeSection === 'topics' && (
          <div className="space-y-3">
            <h2 className="text-title text-ink">Topic Performance</h2>
            {topicResults.map((t) => (
              <div key={t.topicId} className="bg-white border-2 border-line rounded-card p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xl" aria-hidden="true">{t.emoji}</span>
                    <div>
                      <p className="font-extrabold text-gray-800 text-sm">{t.topicName}</p>
                      <p className="text-xs text-gray-500 font-semibold">{t.correct}/{t.total} correct · avg {formatMs(t.avgTimeMs)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {t.accuracy < 0.5 && (
                      <span className="text-xs font-extrabold px-2 py-0.5 bg-retry-soft text-retry rounded-full">Focus 🎯</span>
                    )}
                    <span className={`text-sm font-extrabold ${
                      t.accuracy >= 0.8 ? 'text-success' :
                      t.accuracy >= 0.5 ? 'text-hint-ink' : 'text-retry'
                    }`}>
                      {Math.round(t.accuracy * 100)}%
                    </span>
                  </div>
                </div>
                <div className="w-full h-2 bg-soft rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-[width] ${
                      t.accuracy >= 0.8 ? 'bg-success' :
                      t.accuracy >= 0.5 ? 'bg-star' : 'bg-retry'
                    }`}
                    style={{ width: `${t.accuracy * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Difficulty section ────────────────────────────────────────── */}
        {activeSection === 'difficulty' && (
          <div className="space-y-3">
            <h2 className="text-title text-ink">Difficulty Breakdown</h2>
            {diffBreakdown.map(({ diff, correct, total: t }) => {
              const pct = t > 0 ? correct / t : 0;
              const insight =
                pct >= 0.8 ? 'Excellent!' :
                pct >= 0.6 ? 'Good'       :
                pct >= 0.4 ? 'Needs work' : 'Focus here';
              const color =
                diff === 'Easy'   ? 'bg-action' :
                diff === 'Medium' ? 'bg-action' : 'bg-action';
              return (
                <div key={diff} className="bg-white border-2 border-line rounded-card p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-extrabold text-gray-800">{diff}</span>
                    <span className="text-sm font-bold text-gray-500">{correct}/{t} · {insight}</span>
                  </div>
                  <div className="w-full h-3 ui-meter">
                    <div className={`h-full rounded-full transition-[width] ${color}`} style={{ width: `${pct * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Time section ─────────────────────────────────────────────── */}
        {activeSection === 'time' && (
          <div className="space-y-4">
            <h2 className="text-title text-ink">Time Analysis</h2>
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white border-2 border-line rounded-card p-4 text-center">
                <p className="text-2xl font-extrabold text-gray-800">{formatMs(avgTimeMs)}</p>
                <p className="text-xs text-gray-500 font-semibold mt-1">avg per question</p>
              </div>
              {timeUsedMs != null && (
                <div className="bg-white border-2 border-line rounded-card p-4 text-center">
                  <p className="text-2xl font-extrabold text-gray-800">{formatTime(timeUsedMs)}</p>
                  <p className="text-xs text-gray-500 font-semibold mt-1">total time used</p>
                </div>
              )}
            </div>

            {slowest.length > 0 && (
              <div>
                <p className="font-extrabold text-gray-700 text-sm mb-2">Slowest questions</p>
                <div className="space-y-2">
                  {slowest.map((r) => (
                    <div key={r.id} className="flex items-center gap-3 py-2 border-b border-line">
                      <span className="text-xs font-extrabold text-gray-500 w-8 flex-shrink-0">Q{r.questionNumber}</span>
                      <p className="flex-1 text-xs text-gray-600 line-clamp-1">{r.question?.questionText}</p>
                      <span className="text-xs font-extrabold text-hint-ink flex-shrink-0">{formatMs(r.timeTakenMs)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── Question playback ─────────────────────────────────────────── */}
        {activeSection === 'playback' && (
          <div className="space-y-2">
            <h2 className="text-title text-ink mb-3">All Questions</h2>
            {test.responses.map((r, idx) => (
              <QuestionAccordion key={r.id} r={r} idx={idx} />
            ))}
          </div>
        )}

        {/* ── Study plan ───────────────────────────────────────────────── */}
        {activeSection === 'plan' && (
          <div className="space-y-3">
            <h2 className="text-title text-ink">Personalised Study Plan</h2>

            {recommendations.filter((r) => r.type === 'priority').length > 0 && (
              <div>
                <p className="text-caption text-retry mb-2">🔴 Priority — Practice These First</p>
                <div className="space-y-2">
                  {recommendations.filter((r) => r.type === 'priority').map((rec) => (
                    <div key={rec.topicId} className="bg-retry-soft border-2 border-retry rounded-card p-4 flex items-center gap-3">
                      <div className="flex-1">
                        <p className="font-extrabold text-gray-800 text-sm">{rec.topicName}</p>
                        <p className="text-xs text-gray-500 font-medium">{rec.reason}</p>
                      </div>
                      <DuoButton variant="red" onClick={() => router.push(rec.href)}>
                        Practice →
                      </DuoButton>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {recommendations.filter((r) => r.type === 'speed').length > 0 && (
              <div>
                <p className="text-caption text-hint-ink mb-2">🟡 Speed Up — You Know This But Need To Be Faster</p>
                <div className="space-y-2">
                  {recommendations.filter((r) => r.type === 'speed').map((rec) => (
                    <div key={rec.topicId} className="bg-hint border-2 border-hint-ink rounded-card p-4 flex items-center gap-3">
                      <div className="flex-1">
                        <p className="font-extrabold text-ink text-sm">{rec.topicName}</p>
                        <p className="text-xs text-hint-ink font-medium">{rec.reason}</p>
                      </div>
                      <DuoButton variant="orange" onClick={() => router.push(`${rec.href}${rec.href.indexOf('?') === -1 ? '?' : '&'}mode=speed`)}>
                        ⚡ Speed
                      </DuoButton>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {recommendations.filter((r) => r.type === 'strength').length > 0 && (
              <div>
                <p className="text-caption text-success mb-2">🟢 Strengths — Keep It Up!</p>
                <div className="space-y-2">
                  {recommendations.filter((r) => r.type === 'strength').map((rec) => (
                    <div key={rec.topicId} className="bg-success-soft border-2 border-success rounded-card p-4">
                      <p className="font-extrabold text-gray-800 text-sm">{rec.topicName}</p>
                      <p className="text-xs text-gray-500 font-medium">{rec.reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {recommendations.length === 0 && (
              <div className="bg-success-soft border-2 border-success rounded-card p-6 text-center">
                <p className="text-2xl mb-2">🎉</p>
                <p className="font-extrabold text-gray-800">Everything looks balanced!</p>
                <p className="text-sm text-gray-500 mt-1">Keep practicing to maintain your performance.</p>
              </div>
            )}
          </div>
        )}

      </div>

      {/* ── Footer actions ────────────────────────────────────────────────── */}
      <div className="px-4 mt-8 space-y-3">
        <DuoButton variant="green" fullWidth onClick={() => router.push('/test')}>
          Take Another Test 📝
        </DuoButton>
        <button
          onClick={() => router.push('/test/history')}
          className="w-full min-h-[48px] rounded-control border-2 border-ink bg-white shadow-hard-sm font-extrabold text-ink text-sm hover:bg-soft transition-colors"
        >
          View All Tests
        </button>
        <button
          onClick={() => router.push('/chapters')}
          className="w-full text-action text-sm font-semibold text-center py-2 hover:text-action-dark transition-colors"
        >
          Back to Learning 📚
        </button>
      </div>
    </div>
  );
}
