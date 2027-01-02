'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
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
import Icon, { type IconName } from '@/components/ui/Icon';
import Panes from '@/components/ui/Panes';
import SectionTitle from '@/components/ui/SectionTitle';
import TopicSticker from '@/components/ui/TopicSticker';
import MasteryDots from '@/components/ui/MasteryDots';
import { WidePage } from '@/components/ui/PageColumn';
import ScoreStamp from '@/components/tests/ScoreStamp';
import { masteryBand } from '@/lib/masteryBand';
import { optionNote } from '@/lib/kindNote';
import type { MockTestDetail, MockTestResponse, TopicResult, Recommendation } from '@/types';
import { testTypeLabel } from '@/lib/testTypeLabel';
import { usePastPapersEnabled } from '@/components/pastPapers/PastPapersSetting';
import NoSolutionNote from '@/components/practice/NoSolutionNote';
import { realSteps } from '@/lib/drillHelp';
import AskSparkyButton from '@/components/shell/AskSparkyButton';
import { publishScreenContext, clearScreenContext } from '@/lib/sparkyContext';
import { reviewScreenContext } from '@/lib/screenNotes';
import { TIMED_SET_TYPE, timedSetTopic } from '@/lib/timedSet';

// Test results, drawn (Notebook look). The page (results/page.tsx) loads the
// test and decides where to send a child whose test is not graded; this file
// works out the breakdown from the graded responses and lays it out. The
// developer story (/dev/tests-story) renders it with sample tests.
//
// Order, at every width: the score and "What went well", then the one "Next
// step", then the details ("A closer look"), then the other ways on.
//   Phone: one column.
//   From `tab`: two panes. Left: the score and the next step. Right: the details.
//
// Every question in "All Qs" shows its verified steps where it has real ones, and
// otherwise the "no worked solution yet" note with Ask Sparky (the test is graded, so
// Sparky may help here; the chat sees the question opened last, never while a test runs).
//
// A timed set (src/lib/timedSet.ts: ten questions on one topic) opens on "All Qs", is
// titled with its topic, and its ways on lead back to that topic.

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
export function getGradeBand(pct: number): { label: string } {
  if (pct >= 90) return { label: 'Outstanding! 🏆' };
  if (pct >= 80) return { label: 'Excellent! ⭐' };
  if (pct >= 70) return { label: 'Good work! 👍' };
  if (pct >= 60) return { label: 'Keep going! 💪' };
  return { label: 'Good effort! 🌱' };
}

// ── Topic of a question ───────────────────────────────────────────────────────

type ResultQuestion = NonNullable<MockTestResponse['question']> & { nodeId?: string | null };

/** Where a question's result is counted, and where "practise this" goes. */
interface TopicBucket { key: string; name: string; href: string }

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
      return { key: node.id, name: node.name, href: practiceHref(node.dbTopicId, node.subTopicKey) };
    }
  }
  return {
    key: q.topicId,
    name: TOPIC_NAMES[q.topicId] ?? q.topicId,
    href: practiceHref(q.topicId),
  };
}

// ── Analytics computation ─────────────────────────────────────────────────────

type TopicRow = TopicResult & { href: string };
type TopicRecommendation = Recommendation & { href: string };

export function computeTopicResults(responses: MockTestResponse[]): TopicRow[] {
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

// ── Small parts ───────────────────────────────────────────────────────────────

/** A thin bar for "how much of this was right", coloured by the mastery band. */
function BandMeter({ fraction, barClass }: { fraction: number; barClass: string }) {
  return (
    <div className="ui-meter h-3" aria-hidden="true">
      <div className={`h-full transition-[width] ${barClass}`} style={{ width: `${fraction * 100}%` }} />
    </div>
  );
}

/**
 * True when a graded question has a worked solution to show: real steps (not only a
 * letter or filler, see realSteps) or the figure steps worked out for it.
 */
export function reviewHasSolution(q: ResultQuestion): boolean {
  if (!hasSolutionSteps(q)) return false;
  if (realSteps(q.stepByStep).length > 0) return true;
  return !!(q.visual && q.visual.steps && q.visual.steps.length > 0);
}

/** One question of the test, opened to show the answers, the common mistake and the steps. */
function QuestionAccordion({ r, idx }: { r: MockTestResponse; idx: number }) {
  const [open, setOpen] = useState(false);

  // An opened question is what Sparky sees (the same note practice sends after an
  // answer: the question, the choices, the child's pick and how it was marked). The
  // test is marked, so the chat may use the verified steps. Closed: nothing.
  const question = r.question;
  const sparkyContext = () =>
    question ? reviewScreenContext(question, r.selectedAnswer, r.isCorrect === true, topicBucketFor(question).name) : null;
  useEffect(() => {
    if (!open || !question) return undefined;
    const ctx = sparkyContext();
    if (ctx) publishScreenContext(ctx);
    return () => clearScreenContext();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!r.question) return null;

  const q = r.question;
  const options: Array<{ key: string; text: string }> = [
    { key: 'A', text: q.option1 }, { key: 'B', text: q.option2 },
    { key: 'C', text: q.option3 }, { key: 'D', text: q.option4 },
  ];

  // The right answer is marked just above, so the note is gated as revealed.
  const misconception = optionNote(q, r.selectedAnswer, true);

  // Right in green, "not yet" in quiet hint yellow, skipped as a dashed blank: never red.
  const mark = r.isCorrect
    ? { word: 'Right', cls: 'bg-success text-card border-success', icon: <Icon name="check" size={18} /> }
    : r.selectedAnswer
      ? { word: 'Not yet', cls: 'bg-hint text-hint-ink border-hint-ink', icon: <span className="w-2 h-2 rounded-full bg-hint-ink" /> }
      : { word: 'Skipped', cls: 'bg-card text-ink-muted border-line border-dashed', icon: <span className="w-2.5 h-0.5 rounded-full bg-ink-muted" /> };

  return (
    <div className="bg-card border-2 border-line rounded-card overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full min-h-[56px] text-left px-4 py-3 flex items-center gap-3 hover:bg-soft transition-colors"
      >
        <span className="text-label font-extrabold text-ink-muted w-9 flex-shrink-0 tabular-nums">Q{idx + 1}</span>
        <span className="flex-1 min-w-0 text-label font-bold text-ink line-clamp-1">{q.questionText}</span>
        <span className="text-caption font-bold text-ink-muted flex-shrink-0 tabular-nums">{r.timeTakenMs ? formatMs(r.timeTakenMs) : '—'}</span>
        <span className={`w-7 h-7 rounded-full border-2 grid place-items-center flex-shrink-0 [--icon-fill:transparent] ${mark.cls}`}>
          <span aria-hidden="true" className="grid place-items-center">{mark.icon}</span>
          <span className="sr-only">{mark.word}</span>
        </span>
        <Icon name="chevron-down" size={20} className={`text-ink-muted flex-shrink-0 transition-transform [--icon-fill:transparent] ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="px-4 pb-4 border-t-2 border-line pt-3 space-y-3">
          <p className="text-ink text-body font-bold">{q.questionText}</p>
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
                <div key={key} className={`flex items-center gap-2 px-3 py-2 min-h-[48px] rounded-control border-2 text-label font-bold ${cls}`}>
                  <span className="font-extrabold w-5 flex-shrink-0">{key}</span>
                  <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">{text}</span>
                  {isCorrect && (
                    <span className="flex-shrink-0 inline-flex items-center gap-1 text-caption font-extrabold text-success [--icon-fill:transparent]">
                      <Icon name="check" size={16} /> {isSelected ? 'Your answer' : 'Right answer'}
                    </span>
                  )}
                  {isSelected && !isCorrect && <span className="flex-shrink-0 text-caption font-extrabold text-retry">Your answer</span>}
                </div>
              );
            })}
          </div>

          {!r.isCorrect && misconception && (
            <div className="ui-hint">
              <p className="text-caption font-extrabold mb-0.5 inline-flex items-center gap-1"><Icon name="hint" size={16} tone="hint" /> Common mistake</p>
              <p className="text-label">{misconception}</p>
            </div>
          )}

          {/* The solution, one step at a time, with the figure for each step; with no
              worked solution, a kind line and the way to Sparky instead. */}
          {reviewHasSolution(q) ? (
            <div className="bg-card border-2 border-line rounded-control p-3">
              <p className="text-label font-extrabold text-ink mb-3 inline-flex items-center gap-1.5">
                <Icon name="book" size={20} tone="action" /> Step by step
              </p>
              <StepPlayer question={q} />
            </div>
          ) : (
            <div data-testid="review-no-solution">
              <NoSolutionNote />
            </div>
          )}

          {/* With no worked solution, the note above already carries Ask Sparky. */}
          <div className={reviewHasSolution(q) ? 'grid gap-2 tab:grid-cols-2' : 'grid gap-2'}>
            <Button variant="secondary" full iconEnd="arrow-right" href={topicBucketFor(q).href}>
              Practise similar
            </Button>
            {reviewHasSolution(q) ? (
              <AskSparkyButton
                full
                onBeforeOpen={() => {
                  const ctx = sparkyContext();
                  if (ctx) publishScreenContext(ctx);
                }}
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

/** A heading inside the study plan, with its drawn icon. */
function PlanHeading({ icon, tone, children }: { icon: IconName; tone: 'star' | 'action' | 'hint'; children: string }) {
  return (
    <p className="text-label font-extrabold text-ink mb-2 inline-flex items-center gap-1.5">
      <Icon name={icon} size={20} tone={tone} /> {children}
    </p>
  );
}

// ── The screen ────────────────────────────────────────────────────────────────

const SECTIONS: Array<{ id: string; label: string; icon: IconName }> = [
  { id: 'topics',     label: 'Topics',     icon: 'data' },
  { id: 'difficulty', label: 'Difficulty', icon: 'target' },
  { id: 'time',       label: 'Time',       icon: 'clock' },
  { id: 'playback',   label: 'All Qs',     icon: 'paper' },
  { id: 'plan',       label: 'Study plan', icon: 'calendar' },
];

export interface ShareInfo {
  studentId: string;
  studentName: string;
  /** Not used: the share sheet asks the server for the parent email on record. */
  parentEmail?: string;
}

export interface ResultsViewProps {
  test: MockTestDetail;
  shareInfo: ShareInfo;
  showShare: boolean;
  onOpenShare: () => void;
  onCloseShare: () => void;
}

export default function ResultsView({ test, shareInfo, showShare, onOpenShare, onCloseShare }: ResultsViewProps) {
  // A timed set is one topic: its review opens on the questions themselves.
  const isTimed = test.type === TIMED_SET_TYPE;
  const timedTopic = isTimed ? timedSetTopic(test.responses.map((r) => r.question)) : null;
  const [activeSection, setActiveSection] = useState<string>(isTimed ? 'playback' : 'topics');
  // The kind of test, in the words the Tests screen uses (PAST_PAPERS_ENABLED decides "Past paper").
  const pastPapersOn = usePastPapersEnabled();
  const typeLabel = testTypeLabel(test.type, pastPapersOn);
  const subtitle = timedTopic ? `${typeLabel} · ${timedTopic.name}` : typeLabel;
  // Where "another" goes: the topic page for a timed set, the Tests screen otherwise.
  const another = timedTopic
    ? { href: `/topic/${timedTopic.id}`, label: 'Another timed set' }
    : { href: '/test', label: 'Take another test' };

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
    : isTimed ? 'You took on a whole timed set. That takes courage!' : 'You sat a whole test. That takes courage!');
  // Not when that topic is also the one to practise next: the two lines would pull against each other.
  // Not on a timed set either: it has one topic.
  if (!isTimed && strongestTopic && strongestTopic.correct > 0 && strongestTopic !== nextTopic) {
    wentWell.push(`Your best topic was ${strongestTopic.topicName}: ${strongestTopic.correct} of ${strongestTopic.total} right.`);
  }
  if (hardRight > 0) {
    wentWell.push(`You cracked ${hardRight} hard question${hardRight !== 1 ? 's' : ''}.`);
  }

  const priorityRecs = recommendations.filter((r) => r.type === 'priority');
  const speedRecs    = recommendations.filter((r) => r.type === 'speed');
  const strengthRecs = recommendations.filter((r) => r.type === 'strength');

  // ── Left pane: the score, what went well, the next step ──
  const scoreCard = (
    <Card pop pad="lg" as="section" aria-label="Your score" className="grid gap-5">
      <div className="flex flex-col items-center text-center gap-3 lap:flex-row lap:text-left lap:items-center lap:gap-5">
        <div className="py-1 shrink-0">
          <ScoreStamp band={masteryBand(pct).id} label={`${score} out of ${total}`}>
            {score}/{total}
          </ScoreStamp>
        </div>
        <div className="min-w-0">
          <h2 className="font-display text-display text-ink leading-tight">{grade.label}</h2>
          <p className="text-ink-muted text-label font-bold mt-1">
            {pct}% accuracy
            {timeUsedMs != null && ` · ${formatTime(timeUsedMs)} used`}
          </p>
        </div>
      </div>
      <div className="pt-4 border-t-2 border-line">
        <h3 className="font-display text-title text-ink inline-flex items-center gap-2">
          <Icon name="star" size={24} tone="star" /> What went well
        </h3>
        <ul className="mt-2 space-y-2">
          {wentWell.map((line) => (
            <li key={line} className="text-body font-bold text-ink flex items-start gap-2.5">
              <span className="mt-0.5 w-6 h-6 rounded-full bg-success text-card grid place-items-center shrink-0 [--icon-fill:transparent]" aria-hidden="true">
                <Icon name="check" size={16} />
              </span>
              <span className="min-w-0">{line}</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );

  const nextStep = (
    <section className="grid gap-3" aria-labelledby="results-next-title">
      <SectionTitle>
        <span id="results-next-title">Next step</span>
      </SectionTitle>
      {nextTopic ? (
        <div className="bg-card border-2 border-line rounded-card p-4 grid gap-4">
          <div className="flex items-center gap-3">
            <TopicSticker topic={nextTopic.topicId} size="md" />
            <p className="text-body font-bold text-ink min-w-0">
              A little practice on {nextTopic.topicName} will help you most.
            </p>
          </div>
          <Button full iconEnd="arrow-right" href={nextTopic.href}>
            Practise {nextTopic.topicName}
          </Button>
        </div>
      ) : (
        <div className="bg-card border-2 border-line rounded-card p-4 grid gap-4">
          <p className="text-body font-bold text-ink">
            {isTimed ? 'You got every question right! Try another timed set when you are ready.' : 'You got every topic right! Try another test when you are ready.'}
          </p>
          <Button full icon={isTimed ? 'clock' : 'paper'} href={another.href}>
            {another.label}
          </Button>
        </div>
      )}
    </section>
  );

  // ── Right pane: a closer look, and the other ways on ──
  const closerLook = (
    <section className="grid gap-4" aria-labelledby="results-closer-title">
      <SectionTitle>
        <span id="results-closer-title">A closer look</span>
      </SectionTitle>
      <div className="flex flex-wrap gap-2">
        {SECTIONS.map((s) => {
          const on = activeSection === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveSection(s.id)}
              aria-pressed={on}
              className={`min-h-[48px] inline-flex items-center gap-1.5 px-4 rounded-full border-2 text-label font-extrabold whitespace-nowrap transition-colors [--icon-fill:transparent] ${
                on ? 'bg-action text-card border-[color:var(--fill-outline)] shadow-hard-xs' : 'bg-card text-ink border-line hover:border-line-strong'
              }`}
            >
              <Icon name={s.icon} size={20} />
              {s.label}
            </button>
          );
        })}
      </div>

      {/* ── Topics ── */}
      {activeSection === 'topics' && (
        <div className="space-y-3">
          <h3 className="font-display text-title text-ink">How each topic went</h3>
          <ul className="grid gap-3">
            {topicsStrongestFirst.map((t) => {
              // This test's answers in the topic only: with fewer than 5 the best shown is "Strong" (masteryRule.ts).
              const band = masteryBand(t.accuracy * 100, t.total);
              return (
                <li key={t.topicId} className="bg-card border-2 border-line rounded-card px-4 py-3 flex items-start gap-3">
                  <TopicSticker topic={t.topicId} size="sm" className="mt-1" />
                  <div className="flex-1 min-w-0 grid gap-1.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 font-display text-title text-ink leading-tight">{t.topicName}</p>
                      <span className={`text-label font-extrabold flex-shrink-0 tabular-nums ${band.text}`}>
                        {Math.round(t.accuracy * 100)}%
                      </span>
                    </div>
                    <BandMeter fraction={t.accuracy} barClass={band.bar} />
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      {/* Mastery in ink: topic colours never mark a result */}
                      <MasteryDots pct={t.accuracy * 100} attempted={t.total} />
                      <p className="text-caption font-bold text-ink-muted">{t.correct}/{t.total} correct · avg {formatMs(t.avgTimeMs)}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* ── Difficulty ── */}
      {activeSection === 'difficulty' && (
        <div className="space-y-3">
          <h3 className="font-display text-title text-ink">Easy, medium and hard</h3>
          {diffBreakdown.map(({ diff, correct, total: t }) => {
            const fraction = t > 0 ? correct / t : 0;
            const band = masteryBand(fraction * 100, t);
            return (
              <Card key={diff}>
                <div className="flex justify-between items-center gap-2 mb-2">
                  <span className="text-label font-extrabold text-ink">{diff}</span>
                  <span className="text-label font-bold text-ink-muted">
                    {t > 0 ? `${correct}/${t} · ${band.label}` : 'None in this test'}
                  </span>
                </div>
                <BandMeter fraction={fraction} barClass={band.bar} />
              </Card>
            );
          })}
        </div>
      )}

      {/* ── Time ── */}
      {activeSection === 'time' && (
        <div className="space-y-4">
          <h3 className="font-display text-title text-ink">Your time</h3>
          <div className="grid grid-cols-2 gap-3">
            <Card className="text-center">
              <p className="font-display text-heading text-ink tabular-nums">{formatMs(avgTimeMs)}</p>
              <p className="text-caption font-bold text-ink-muted mt-1">avg per question</p>
            </Card>
            {timeUsedMs != null && (
              <Card className="text-center">
                <p className="font-display text-heading text-ink tabular-nums">{formatTime(timeUsedMs)}</p>
                <p className="text-caption font-bold text-ink-muted mt-1">total time used</p>
              </Card>
            )}
          </div>

          {slowest.length > 0 && (
            <Card>
              <p className="text-label font-extrabold text-ink">Questions that took a while</p>
              <p className="text-caption font-bold text-ink-muted mb-2">Taking your time on a tricky one is fine.</p>
              <ul>
                {slowest.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 py-2 border-t-2 border-line">
                    <span className="text-caption font-extrabold text-ink-muted w-9 flex-shrink-0 tabular-nums">Q{r.questionNumber}</span>
                    <p className="flex-1 min-w-0 text-label text-ink line-clamp-1">{r.question?.questionText}</p>
                    <span className="text-caption font-extrabold text-ink flex-shrink-0 tabular-nums">{formatMs(r.timeTakenMs)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {/* ── Every question ── */}
      {activeSection === 'playback' && (
        <div className="space-y-2">
          <h3 className="font-display text-title text-ink mb-3">All questions</h3>
          {test.responses.map((r, idx) => (
            <QuestionAccordion key={r.id} r={r} idx={idx} />
          ))}
        </div>
      )}

      {/* ── Study plan ── */}
      {activeSection === 'plan' && (
        <div className="space-y-4">
          <h3 className="font-display text-title text-ink">Your study plan</h3>

          {strengthRecs.length > 0 && (
            <div>
              <PlanHeading icon="star" tone="star">Your strengths. Keep it up!</PlanHeading>
              <div className="space-y-2">
                {strengthRecs.map((rec) => (
                  <Card key={rec.topicId} accent="success">
                    <p className="text-label font-extrabold text-ink">{rec.topicName}</p>
                    <p className="text-caption font-bold text-ink-muted">{rec.reason}</p>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {priorityRecs.length > 0 && (
            <div>
              <PlanHeading icon="target" tone="action">Practise these first</PlanHeading>
              <div className="space-y-2">
                {priorityRecs.map((rec) => (
                  <Card key={rec.topicId} accent="action" className="flex flex-wrap items-center gap-3">
                    <div className="flex-1 min-w-[10rem]">
                      <p className="text-label font-extrabold text-ink">{rec.topicName}</p>
                      <p className="text-caption font-bold text-ink-muted">{rec.reason}</p>
                    </div>
                    <Button variant="secondary" iconEnd="arrow-right" href={rec.href} aria-label={`Practise ${rec.topicName}`}>
                      Practise
                    </Button>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {speedRecs.length > 0 && (
            <div>
              <PlanHeading icon="speed" tone="hint">You know these. Now get quicker</PlanHeading>
              <div className="space-y-2">
                {speedRecs.map((rec) => (
                  <Card key={rec.topicId} accent="star" className="flex flex-wrap items-center gap-3">
                    <div className="flex-1 min-w-[10rem]">
                      <p className="text-label font-extrabold text-ink">{rec.topicName}</p>
                      <p className="text-caption font-bold text-ink-muted">{rec.reason}</p>
                    </div>
                    <Button
                      variant="secondary"
                      icon="speed"
                      href={`${rec.href}${rec.href.indexOf('?') === -1 ? '?' : '&'}mode=speed`}
                      aria-label={`Speed practice for ${rec.topicName}`}
                    >
                      Speed
                    </Button>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {recommendations.length === 0 && (
            <Card accent="success" className="text-center grid justify-items-center gap-1">
              <Icon name="sparkle" size={36} tone="star" />
              <p className="text-label font-extrabold text-ink">Everything looks balanced!</p>
              <p className="text-label text-ink-muted">Keep practising to stay this sharp.</p>
            </Card>
          )}
        </div>
      )}
    </section>
  );

  const otherWays = (
    <div className="grid gap-3 tab:grid-cols-2">
      {nextTopic && (
        <Button variant="secondary" full icon={isTimed ? 'clock' : 'paper'} href={another.href}>
          {another.label}
        </Button>
      )}
      <Button variant="secondary" full icon="calendar" href="/test/history">
        View all tests
      </Button>
      {shareInfo.studentId && (
        <Button variant="secondary" full icon="share" onClick={onOpenShare}>
          Share with parents
        </Button>
      )}
      <Link
        href="/chapters"
        className="flex w-full items-center justify-center gap-1.5 min-h-[48px] text-action text-label font-extrabold [--icon-fill:transparent] tab:col-span-2"
      >
        <Icon name="book" size={20} /> Back to learning
      </Link>
    </div>
  );

  return (
    <WidePage className="min-h-screen bg-paper pb-10">
      {/* ── Share sheet ── */}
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
          onClose={onCloseShare}
        />
      )}

      <PageHeader
        title="Your results"
        subtitle={subtitle}
        backHref={timedTopic ? `/topic/${timedTopic.id}` : '/test'}
        backLabel={timedTopic ? 'Back to the topic' : 'Back to tests'}
        column="max-w-[1240px]"
      />

      <div className="px-4 pt-5 tab:px-8 tab:pt-3 lap:px-12">
        <div className="mx-auto w-full max-w-[1240px]">
          <Panes
            tab="minmax(0,1fr) minmax(0,1.1fr)"
            lap="minmax(0,0.9fr) minmax(0,1.1fr)"
            main={<div className="grid gap-7">{scoreCard}{nextStep}</div>}
            side={<div className="grid gap-7">{closerLook}{otherWays}</div>}
          />
        </div>
      </div>
    </WidePage>
  );
}
