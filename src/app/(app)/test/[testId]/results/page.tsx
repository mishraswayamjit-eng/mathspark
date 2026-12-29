'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Confetti from '@/components/Confetti';
import KatexRenderer from '@/components/KatexRenderer';
import ShareSheet from '@/components/ShareSheet';
import FigureView from '@/components/figures/FigureView';
import StepPlayer, { hasSolutionSteps } from '@/components/figures/StepPlayer';
import { TOPIC_TREE } from '@/data/topicTree';
import type { TopicNode } from '@/data/topicTree';
import { matchesSubTopicKey } from '@/lib/sharedUtils';
import PageHeader from '@/components/ui/PageHeader';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import SectionTitle from '@/components/ui/SectionTitle';
import { StatusPill } from '@/components/ui/ListRow';
import type { RowTone } from '@/components/ui/ListRow';
import { masteryBand } from '@/lib/masteryBand';
import type { MasteryBandId } from '@/lib/masteryBand';
import TestResultsLoading from './loading';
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

/** The headline for the score. Always kind: it cheers the effort, never judges the child. */
function getGradeBand(pct: number): { label: string } {
  if (pct >= 90) return { label: 'Outstanding! 🏆' };
  if (pct >= 80) return { label: 'Excellent! ⭐' };
  if (pct >= 70) return { label: 'Good work! 👍' };
  if (pct >= 60) return { label: 'Keep going! 💪' };
  return { label: 'Good effort! 🌱' };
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

/** The pill colour for each mastery band (the words and colours come from masteryBand()). */
const BAND_TONE: Record<MasteryBandId, RowTone> = {
  not_started: 'neutral',
  keep_practising: 'retry',
  getting_there: 'hint',
  strong: 'strong',
  mastered: 'success',
};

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
  // The ring takes its colour from the mastery band (drawn in the current text colour).
  const band = masteryBand(pct);

  return (
    <div className="relative inline-flex items-center justify-center" role="img" aria-label={`${score} out of ${total}`}>
      <svg width="140" height="140" className={`-rotate-90 ${band.text}`} aria-hidden="true">
        <circle cx="70" cy="70" r={r} fill="none" className="stroke-line" strokeWidth="12" />
        <circle
          cx="70" cy="70" r={r} fill="none" stroke="currentColor" strokeWidth="12"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 1.2s ease-out' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
        <span className="font-display text-display text-ink">{score}</span>
        <span className="text-ink-muted text-label">/{total}</span>
      </div>
    </div>
  );
}

/** A thin bar for "how much of this was right", coloured by the mastery band. */
function BandMeter({ fraction, barClass }: { fraction: number; barClass: string }) {
  return (
    <div className="ui-meter h-2.5" aria-hidden="true">
      <div className={`h-full transition-[width] ${barClass}`} style={{ width: `${fraction * 100}%` }} />
    </div>
  );
}

// ── Section: Accordion item for question playback ─────────────────────────────

function QuestionAccordion({ r, idx }: { r: MockTestResponse; idx: number }) {
  const [open, setOpen] = useState(false);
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

  const mark = r.isCorrect
    ? { icon: '✅', word: 'Right' }
    : r.selectedAnswer
      ? { icon: '🟡', word: 'Not yet' }
      : { icon: '⬜', word: 'Skipped' };

  return (
    <Card pad="none" className="overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full min-h-[56px] text-left px-4 py-3 flex items-center gap-3 hover:bg-soft transition-colors"
      >
        <span className="text-caption text-ink-muted w-8 flex-shrink-0">Q{idx + 1}</span>
        <span className="flex-1 min-w-0 text-label text-ink line-clamp-1">{q.questionText}</span>
        <span className="text-caption text-ink-muted flex-shrink-0">{r.timeTakenMs ? formatMs(r.timeTakenMs) : '—'}</span>
        <span className="text-title flex-shrink-0">
          <span aria-hidden="true">{mark.icon}</span>
          <span className="sr-only">{mark.word}</span>
        </span>
        <span className="text-ink-muted text-caption flex-shrink-0" aria-hidden="true">{open ? '▲' : '▼'}</span>
      </button>

      {open && (
        <div className="px-4 pb-4 border-t-2 border-line pt-3 space-y-3">
          <p className="text-ink text-body">{q.questionText}</p>
          {q.questionLatex && <KatexRenderer latex={q.questionLatex} />}
          {q.visual && q.visual.figure && <FigureView spec={q.visual.figure} />}

          <div className="space-y-2">
            {options.map(({ key, text }) => {
              const isSelected = r.selectedAnswer === key;
              const isCorrect  = q.correctAnswer === key;
              const cls =
                isCorrect  ? 'bg-success-soft border-success text-ink' :
                isSelected ? 'bg-retry-soft border-retry text-ink' :
                             'bg-card border-line text-ink-muted';
              return (
                <div key={key} className={`flex items-center gap-2 px-3 py-2 min-h-[48px] rounded-control border-2 text-label ${cls}`}>
                  <span className="font-extrabold w-5 flex-shrink-0">{key}</span>
                  <span className="flex-1 min-w-0">{text}</span>
                  {isCorrect && (
                    <span className="flex-shrink-0 text-caption text-success">
                      ✓ {isSelected ? 'Your answer' : 'Right answer'}
                    </span>
                  )}
                  {isSelected && !isCorrect && <span className="flex-shrink-0 text-caption text-retry">Your answer</span>}
                </div>
              );
            })}
          </div>

          {!r.isCorrect && misconception && (
            <div className="ui-hint">
              <p className="text-caption mb-0.5"><span aria-hidden="true">💡</span> Common mistake</p>
              <p className="text-label">{misconception}</p>
            </div>
          )}

          {/* The solution, one step at a time, with the figure for each step */}
          {hasSolutionSteps(q) && (
            <div className="bg-card border-2 border-line rounded-control p-3">
              <p className="text-label font-extrabold text-ink mb-3">
                <span aria-hidden="true">📖</span> Step by step
              </p>
              <StepPlayer question={q} />
            </div>
          )}

          <Button variant="secondary" full href={topicBucketFor(q).href}>
            Practise similar →
          </Button>
        </div>
      )}
    </Card>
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
    return <TestResultsLoading />;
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

  // The questions that took the longest, for the time section
  const slowest = [...test.responses]
    .filter((r) => r.timeTakenMs > 0)
    .sort((a, b) => b.timeTakenMs - a.timeTakenMs)
    .slice(0, 10);
  const avgTimeMs = test.responses.reduce((s, r) => s + (r.timeTakenMs ?? 0), 0) / total;

  // topicResults runs from the topic that needs most practice to the strongest.
  const strongestTopic = topicResults.length > 0 ? topicResults[topicResults.length - 1] : null;
  // The one next step: the topic where practice helps most (none when every topic was all right).
  const nextTopic = topicResults.length > 0 && topicResults[0].accuracy < 1 ? topicResults[0] : null;
  // Shown strongest first, so the list opens with what went well.
  const topicsStrongestFirst = [...topicResults].reverse();

  // What went well: always at least one true, kind line.
  const hardRight = diffBreakdown[2].correct;
  const wentWell: string[] = [];
  wentWell.push(score > 0
    ? `You got ${score} of ${total} right.`
    : 'You sat a whole test. That takes courage!');
  // Not when that topic is also the one to practise next: the two lines would pull against each other.
  if (strongestTopic && strongestTopic.correct > 0 && strongestTopic !== nextTopic) {
    wentWell.push(`Your best topic was ${strongestTopic.topicName}: ${strongestTopic.correct} of ${strongestTopic.total} right.`);
  }
  if (hardRight > 0) {
    wentWell.push(`You cracked ${hardRight} hard question${hardRight !== 1 ? 's' : ''}.`);
  }

  const SECTIONS = [
    { id: 'topics',    label: '📊 Topics'    },
    { id: 'difficulty',label: '📈 Difficulty' },
    { id: 'time',      label: '⏱ Time'       },
    { id: 'playback',  label: '📋 All Qs'    },
    { id: 'plan',      label: '🗺 Study plan' },
  ];

  const priorityRecs = recommendations.filter((r) => r.type === 'priority');
  const speedRecs    = recommendations.filter((r) => r.type === 'speed');
  const strengthRecs = recommendations.filter((r) => r.type === 'strength');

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

      <PageHeader title="Your results" subtitle={typeLabel(test.type)} backHref="/test" backLabel="Back to tests" />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-6">

        {/* ── The score, and what went well ────────────────────────────────── */}
        <Card pop pad="lg" className="text-center">
          <ScoreRing pct={pct} score={score} total={total} />
          <h2 className="text-display text-ink mt-3">{grade.label}</h2>
          <p className="text-ink-muted text-label mt-1">
            {pct}% accuracy
            {timeUsedMs != null && ` · ${formatTime(timeUsedMs)} used`}
          </p>
          <div className="mt-4 pt-4 border-t-2 border-line text-left">
            <h3 className="text-title text-ink"><span aria-hidden="true">🌟</span> What went well</h3>
            <ul className="mt-2 space-y-1">
              {wentWell.map((line) => (
                <li key={line} className="text-body text-ink flex items-start gap-2">
                  <span className="text-success" aria-hidden="true">✓</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        {/* ── The one next step ────────────────────────────────────────────── */}
        <section className="space-y-3">
          <SectionTitle>Next step</SectionTitle>
          {nextTopic ? (
            <>
              <p className="text-body text-ink">
                <span aria-hidden="true">{nextTopic.emoji} </span>
                A little practice on {nextTopic.topicName} will help you most.
              </p>
              <Button full href={nextTopic.href}>
                Practise {nextTopic.topicName}
              </Button>
            </>
          ) : (
            <>
              <p className="text-body text-ink">You got every topic right! Try another test when you are ready.</p>
              <Button full href="/test">
                Take another test <span aria-hidden="true">📝</span>
              </Button>
            </>
          )}
        </section>

        {/* ── A closer look: five views of the same test ───────────────────── */}
        <section className="space-y-4">
          <SectionTitle>A closer look</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setActiveSection(s.id)}
                aria-pressed={activeSection === s.id}
                className={`min-h-[48px] px-4 rounded-full border-2 text-label font-extrabold whitespace-nowrap transition-colors ${
                  activeSection === s.id
                    ? 'bg-action text-card border-ink'
                    : 'bg-card text-ink border-line hover:border-ink'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {/* ── Topics section ────────────────────────────────────────────── */}
          {activeSection === 'topics' && (
            <div className="space-y-3">
              <h3 className="text-title text-ink">How each topic went</h3>
              {topicsStrongestFirst.map((t) => {
                const band = masteryBand(t.accuracy * 100);
                return (
                  <Card key={t.topicId}>
                    <div className="flex items-center gap-3 mb-2">
                      <span className="text-2xl" aria-hidden="true">{t.emoji}</span>
                      <p className="flex-1 min-w-0 text-label font-extrabold text-ink">{t.topicName}</p>
                      <span className={`text-label font-extrabold flex-shrink-0 ${band.text}`}>
                        {Math.round(t.accuracy * 100)}%
                      </span>
                    </div>
                    <BandMeter fraction={t.accuracy} barClass={band.bar} />
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <p className="text-caption text-ink-muted">{t.correct}/{t.total} correct · avg {formatMs(t.avgTimeMs)}</p>
                      <StatusPill label={band.label} tone={BAND_TONE[band.id]} />
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {/* ── Difficulty section ────────────────────────────────────────── */}
          {activeSection === 'difficulty' && (
            <div className="space-y-3">
              <h3 className="text-title text-ink">Easy, medium and hard</h3>
              {diffBreakdown.map(({ diff, correct, total: t }) => {
                const fraction = t > 0 ? correct / t : 0;
                const band = masteryBand(fraction * 100, t > 0);
                return (
                  <Card key={diff}>
                    <div className="flex justify-between items-center gap-2 mb-2">
                      <span className="text-label font-extrabold text-ink">{diff}</span>
                      <span className="text-label text-ink-muted">
                        {t > 0 ? `${correct}/${t} · ${band.label}` : 'None in this test'}
                      </span>
                    </div>
                    <BandMeter fraction={fraction} barClass={band.bar} />
                  </Card>
                );
              })}
            </div>
          )}

          {/* ── Time section ─────────────────────────────────────────────── */}
          {activeSection === 'time' && (
            <div className="space-y-4">
              <h3 className="text-title text-ink">Your time</h3>
              <div className="grid grid-cols-2 gap-3">
                <Card className="text-center">
                  <p className="font-display text-heading text-ink">{formatMs(avgTimeMs)}</p>
                  <p className="text-caption text-ink-muted mt-1">avg per question</p>
                </Card>
                {timeUsedMs != null && (
                  <Card className="text-center">
                    <p className="font-display text-heading text-ink">{formatTime(timeUsedMs)}</p>
                    <p className="text-caption text-ink-muted mt-1">total time used</p>
                  </Card>
                )}
              </div>

              {slowest.length > 0 && (
                <Card>
                  <p className="text-label font-extrabold text-ink">Questions that took a while</p>
                  <p className="text-caption text-ink-muted mb-2">Taking your time on a tricky one is fine.</p>
                  <ul>
                    {slowest.map((r) => (
                      <li key={r.id} className="flex items-center gap-3 py-2 border-t-2 border-line">
                        <span className="text-caption text-ink-muted w-8 flex-shrink-0">Q{r.questionNumber}</span>
                        <p className="flex-1 min-w-0 text-label text-ink line-clamp-1">{r.question?.questionText}</p>
                        <span className="text-caption text-ink flex-shrink-0">{formatMs(r.timeTakenMs)}</span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          )}

          {/* ── Question playback ─────────────────────────────────────────── */}
          {activeSection === 'playback' && (
            <div className="space-y-2">
              <h3 className="text-title text-ink mb-3">All questions</h3>
              {test.responses.map((r, idx) => (
                <QuestionAccordion key={r.id} r={r} idx={idx} />
              ))}
            </div>
          )}

          {/* ── Study plan ───────────────────────────────────────────────── */}
          {activeSection === 'plan' && (
            <div className="space-y-4">
              <h3 className="text-title text-ink">Your study plan</h3>

              {strengthRecs.length > 0 && (
                <div>
                  <p className="text-label font-extrabold text-ink mb-2"><span aria-hidden="true">🌟</span> Your strengths. Keep it up!</p>
                  <div className="space-y-2">
                    {strengthRecs.map((rec) => (
                      <Card key={rec.topicId} accent="success">
                        <p className="text-label font-extrabold text-ink">{rec.topicName}</p>
                        <p className="text-caption text-ink-muted">{rec.reason}</p>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {priorityRecs.length > 0 && (
                <div>
                  <p className="text-label font-extrabold text-ink mb-2"><span aria-hidden="true">🎯</span> Practise these first</p>
                  <div className="space-y-2">
                    {priorityRecs.map((rec) => (
                      <Card key={rec.topicId} accent="action" className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-label font-extrabold text-ink">{rec.topicName}</p>
                          <p className="text-caption text-ink-muted">{rec.reason}</p>
                        </div>
                        <Button variant="secondary" href={rec.href} aria-label={`Practise ${rec.topicName}`}>
                          Practise →
                        </Button>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {speedRecs.length > 0 && (
                <div>
                  <p className="text-label font-extrabold text-ink mb-2"><span aria-hidden="true">⚡</span> You know these. Now get quicker</p>
                  <div className="space-y-2">
                    {speedRecs.map((rec) => (
                      <Card key={rec.topicId} accent="star" className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-label font-extrabold text-ink">{rec.topicName}</p>
                          <p className="text-caption text-ink-muted">{rec.reason}</p>
                        </div>
                        <Button
                          variant="secondary"
                          href={`${rec.href}${rec.href.indexOf('?') === -1 ? '?' : '&'}mode=speed`}
                          aria-label={`Speed practice for ${rec.topicName}`}
                        >
                          ⚡ Speed
                        </Button>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {recommendations.length === 0 && (
                <Card accent="success" className="text-center">
                  <p className="text-2xl mb-2" aria-hidden="true">🎉</p>
                  <p className="text-label font-extrabold text-ink">Everything looks balanced!</p>
                  <p className="text-label text-ink-muted mt-1">Keep practising to stay this sharp.</p>
                </Card>
              )}
            </div>
          )}
        </section>

        {/* ── Other ways on ─────────────────────────────────────────────────── */}
        <div className="space-y-3">
          {nextTopic && (
            <Button variant="secondary" full href="/test">
              Take another test <span aria-hidden="true">📝</span>
            </Button>
          )}
          <Button variant="secondary" full href="/test/history">
            View all tests
          </Button>
          {shareInfo.studentId && (
            <Button variant="secondary" full onClick={() => setShowShare(true)}>
              <span aria-hidden="true">📤</span> Share with parents
            </Button>
          )}
          <Link
            href="/chapters"
            className="flex w-full items-center justify-center min-h-[48px] text-action text-label font-extrabold"
          >
            Back to learning <span aria-hidden="true">&nbsp;📚</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
