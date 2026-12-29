'use client';

import { useState, type ReactNode } from 'react';
import type { DashboardData } from '@/types';
import { TOPIC_ORDER } from '@/lib/sharedUtils';
import { logError } from '@/lib/logger';
import { masteryBand } from '@/lib/masteryBand';
import { topicFamily, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import Panes from '@/components/ui/Panes';
import SectionTitle from '@/components/ui/SectionTitle';
import MasteryDots from '@/components/ui/MasteryDots';
import TopicSticker from '@/components/ui/TopicSticker';

// A child's progress report for their parent (Notebook look, calm: no tilt,
// no doodles). Presentational: page.tsx fetches the report and passes it in;
// the only state here is the "Copied" notes.
//
//   Phone     one column: at a glance, this week, strengths first and what to
//             encourage next, the topics by family, the exam goal, messages
//   Tablet    two panes: at a glance, week, strengths | the topics; then the
//             exam goal and the messages side by side below
//   Laptop    three areas: at a glance, week, strengths | topics | exam goal,
//             messages and the page link
//
// Every number comes from the report as before: accuracy and "Mastered" from
// the per-topic totals and masteryBand(), the rest from `stats` and `weeklyData`.

/** What the report API returns (src/app/api/parent/report/[studentId]/route.ts). */
export type ReportData = Pick<DashboardData, 'student' | 'stats' | 'topics' | 'weeklyData'>;

const TOPIC_SHORT: Record<string, string> = {
  'ch01-05': 'Numbers',      'ch06': 'Factors',       'ch07-08': 'Fractions',
  'ch09-10': 'Operations',   'ch11': 'Decimals',       'ch12': 'Measurement',
  'ch13': 'Algebra',         'ch14': 'Equations',      'ch15': 'Puzzles',
  'ch16': 'Sequences',       'ch17': 'Time',           'ch18': 'Angles',
  'ch19': 'Triangles',       'ch20': 'Quadrilaterals', 'ch21': 'Circle',
  'dh': 'Data Handling',
};

// Copied word for word by the parent and sent to the child, so they keep their emoji.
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

// The same words as FAMILY_TITLE in src/components/topics/TopicList.tsx (copied,
// not imported, so this page does not load the whole topic tree).
const FAMILY_TITLE: Record<TopicFamily, string> = {
  number: 'Number',
  algebra: 'Algebra',
  parts: 'Parts and percentages',
  comparing: 'Comparing',
  shape: 'Shape and data',
};

/** Right answers as a whole percentage; 0 when nothing has been tried. */
function rightPct(t: { attempted: number; correct: number }): number {
  return t.attempted > 0 ? Math.round((t.correct / t.attempted) * 100) : 0;
}

function topicName(t: { id: string; name: string }): string {
  return TOPIC_SHORT[t.id] ?? t.name;
}

// ─── Layout ──────────────────────────────────────────────────────────────────

/** The report's three areas. Shared with the loading state (ReportSkeleton). */
export function ReportLayout({ glance, topics, actions }: { glance: ReactNode; topics: ReactNode; actions: ReactNode }) {
  return (
    <Panes
      main={glance}
      side={topics}
      aside={actions}
      tab="minmax(0,1fr) minmax(0,1fr)"
      lap="minmax(0,1fr) minmax(0,1fr) 360px"
      className="lap:gap-10"
    />
  );
}

// ─── Pieces ──────────────────────────────────────────────────────────────────

function StatTile({ icon, tone, value, label }: { icon: IconName; tone: IconTone; value: string; label: string }) {
  return (
    <div className="bg-soft border-2 border-line rounded-tile px-2 py-2.5 flex flex-col items-center text-center">
      <Icon name={icon} size={26} tone={tone} className="text-ink" />
      <p className="font-display text-title text-ink leading-none mt-1">{value}</p>
      <p className="text-caption text-ink-muted mt-1">{label}</p>
    </div>
  );
}

function TopicPick({
  heading,
  icon,
  topic,
  line,
  lineClass,
  accent,
}: {
  heading: string;
  icon: IconName;
  topic: { id: string; name: string };
  line: string;
  lineClass: string;
  accent: 'success' | 'star';
}) {
  return (
    <Card as="section" accent={accent} aria-label={heading}>
      <p className="text-label font-bold text-ink-muted flex items-center gap-1.5">
        <Icon name={icon} size={20} tone="none" />
        {heading}
      </p>
      <div className="flex items-center gap-3 mt-2">
        <TopicSticker topic={topic.id} size="sm" tilt="none" />
        <div className="min-w-0">
          <p className="text-body font-extrabold text-ink [overflow-wrap:anywhere]">{topicName(topic)}</p>
          <p className={`text-label font-bold ${lineClass}`}>{line}</p>
        </div>
      </div>
    </Card>
  );
}

// ─── The report ──────────────────────────────────────────────────────────────

export interface ChildReportProps {
  data: ReportData;
  /** The exam goal form (page.tsx passes <ExamGoalForm />). */
  examGoal: ReactNode;
}

export default function ChildReport({ data, examGoal }: ChildReportProps) {
  const [copied,  setCopied]  = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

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
  // Counted from the same bands as the dots in the topic list below, so the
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

  // The topics in report order, grouped by family (a family's place is where its first topic is).
  const groups: { family: TopicFamily; topics: typeof sortedTopics }[] = [];
  for (const t of sortedTopics) {
    const family = topicFamily(t.id);
    let g = groups.find((x) => x.family === family);
    if (!g) {
      g = { family, topics: [] };
      groups.push(g);
    }
    g.topics.push(t);
  }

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

  const glance = (
    <div className="space-y-4">
      {/* ── At a glance ─────────────────────────────────────────────────── */}
      <Card as="section" pop pad="lg" aria-label="At a glance">
        <div className="flex items-center gap-4">
          <div
            className={`w-[72px] h-[72px] rounded-full bg-card flex items-center justify-center font-display text-title border-4 shrink-0 ${accuracyBand.border} ${accuracyBand.text}`}
          >
            {accuracy}%
          </div>
          <div className="min-w-0">
            <p className="font-display text-title text-ink">Overall accuracy</p>
            <p className="text-label text-ink-muted">
              {accuracy >= 80 ? 'Excellent: top of the class!' :
               accuracy >= 60 ? 'Good work: improving every day!' :
               'Keep practising: it gets easier!'}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-4">
          <StatTile icon="check" tone="success" value={`${stats.totalSolved}`} label="Solved" />
          <StatTile icon="streak" tone="sparky" value={`${stats.streakDays}d`} label="Streak" />
          <StatTile icon="star" tone="star" value={`${masteredCount}/${topics.length}`} label="Mastered" />
        </div>
      </Card>

      {/* ── This week ───────────────────────────────────────────────────── */}
      <Card as="section" pad="lg" aria-label="This week's activity">
        <SectionTitle as="h2" size="title">This week&apos;s activity</SectionTitle>
        <p className="text-label text-ink-muted">Questions practised per day</p>
        <div className="flex items-end gap-1.5 mt-3">
          {weeklyData.map(({ date, count }) => (
            <div key={date} className="flex-1 min-w-0 flex flex-col items-center gap-1">
              <span className="text-caption font-bold text-ink min-h-[18px]">{count > 0 ? count : ''}</span>
              <div className="w-full relative bg-soft rounded-note h-16 border-2 border-line overflow-hidden">
                <div
                  className={`absolute bottom-0 left-0 right-0 bg-action motion-safe:transition-[height] ${count > 0 ? 'border-t-2 border-ink' : ''}`}
                  style={{ height: count > 0 ? `${Math.max(4, Math.round((count / maxBar) * 64))}px` : '0px' }}
                />
              </div>
              <span className="text-caption text-ink-muted">{date}</span>
            </div>
          ))}
        </div>
      </Card>

      {/* ── Strengths first, then what to encourage next ────────────────── */}
      {(strongest || weakest) && (
        <div className="space-y-3">
          {strongest && (
            <TopicPick
              heading="Best at"
              icon="trophy"
              topic={strongest}
              line={`${rightPct(strongest)}% accurate`}
              lineClass="text-success"
              accent="success"
            />
          )}
          {weakest && (
            <TopicPick
              heading="Focus on"
              icon="target"
              topic={weakest}
              line={`${rightPct(weakest)}% accurate`}
              lineClass="text-hint-ink"
              accent="star"
            />
          )}
        </div>
      )}
    </div>
  );

  const topicList = (
    <Card as="section" pad="lg" aria-label={`Grade ${student.grade} topics`}>
      <SectionTitle as="h2" size="title">{`Grade ${student.grade} topics`}</SectionTitle>
      <div className="mt-1 space-y-4">
        {groups.map(({ family, topics: list }) => (
          <div key={family}>
            <h3 className={`text-label font-extrabold mt-3 mb-1 ${topicFamilyClasses(family).textDeep}`}>
              {FAMILY_TITLE[family]}
            </h3>
            <ul>
              {list.map((t) => {
                const pct = rightPct(t);
                return (
                  <li key={t.id} className="flex items-center gap-3 py-2 min-h-[56px] border-b-2 border-line last:border-b-0">
                    <TopicSticker topic={t.id} size="sm" tilt="none" quiet />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-label font-bold text-ink [overflow-wrap:anywhere]">{topicName(t)}</span>
                        {t.attempted > 0 && (
                          <span className="text-label font-extrabold text-ink shrink-0">{pct}%</span>
                        )}
                      </div>
                      <MasteryDots pct={pct} attempted={t.attempted > 0} topic={t.id} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </Card>
  );

  const actions = (
    <div className="grid grid-cols-1 gap-4 items-start tab:grid-cols-2 lap:grid-cols-1">
      {examGoal}

      <div className="space-y-4 min-w-0">
        {/* ── Encouragement messages ──────────────────────────────────── */}
        <Card as="section" pad="lg" aria-label="Encouragement messages">
          <SectionTitle as="h2" size="title">{`Send encouragement to ${student.name}`}</SectionTitle>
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
                className="w-full text-left flex items-center gap-3 bg-card hover:bg-soft border-2 border-line hover:border-ink rounded-control px-4 py-3 text-label text-ink transition-colors min-h-[48px]"
              >
                <span className="flex-1 min-w-0">{msg}</span>
                <Icon name="share" size={20} tone="none" className="text-ink-muted" />
              </button>
            ))}
          </div>
          <p className="text-label font-bold text-success mt-3 min-h-[24px] flex items-center justify-center gap-1.5" role="status">
            {copied ? <><Icon name="check" size={20} tone="none" />Copied to clipboard!</> : null}
          </p>
        </Card>

        {/* ── Share this page ─────────────────────────────────────────── */}
        <Button
          variant="secondary"
          full
          icon={linkCopied ? 'check' : 'share'}
          onClick={() => copy(pageUrl, () => {
            setLinkCopied(true);
            setTimeout(() => setLinkCopied(false), 2000);
          })}
        >
          {linkCopied ? 'Link copied' : 'Copy page link'}
        </Button>

        {/* ── Footer ──────────────────────────────────────────────────── */}
        <div className="pt-2 text-center">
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

  return <ReportLayout glance={glance} topics={topicList} actions={actions} />;
}
