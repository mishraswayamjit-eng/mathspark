'use client';

import { useState, type ReactNode } from 'react';
import type { ParentReportData, ParentReportTopic } from '@/lib/parentReport/buildReport';
import { logError } from '@/lib/logger';
import { masteryBand } from '@/lib/masteryBand';
import { topicFamilyClasses } from '@/data/topicColors';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import Panes from '@/components/ui/Panes';
import SectionTitle from '@/components/ui/SectionTitle';
import MasteryDots from '@/components/ui/MasteryDots';
import TopicSticker from '@/components/ui/TopicSticker';
import { CHATS_TITLE, REPORT_CHATS_BUTTON, reportChatsLine } from '@/lib/parent/childChats';
import ExamReadyParent from '@/components/examReady/ExamReadyParent';
import { examReadyFrom } from '@/lib/examReady';

// A child's progress report for their parent (Notebook look, calm: no tilt,
// no doodles). Presentational: page.tsx fetches the report and passes it in;
// the only state here is the "Copied" notes.
//
//   Phone     one column: at a glance, exam readiness (Grade 5), this week,
//             what is going well and what is worth more practice, the topics by
//             family, tests, lessons and revision, the exam goal, messages
//   Tablet    two panes: at a glance, week, strengths | the topics; then tests,
//             lessons, the exam goal and the messages side by side below
//   Laptop    three areas: at a glance, week, strengths | topics | tests,
//             lessons, exam goal, messages and the page link
//
// Every number is worked out on the server from stored rows, with the same code
// as the child's own Progress page (src/lib/parentReport/buildReport.ts). This
// file only lays it out. It claims nothing the data cannot show: no comparison
// with other children.

/** What the report API returns (src/app/api/parent/report/[studentId]/route.ts). */
export type ReportData = ParentReportData;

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

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** "29 Dec", in India time. */
function shortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
}

/** "45 min" or "1 h 20 min". */
function minutesText(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} h ${m} min` : `${h} h`;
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
    <div className="bg-soft border-2 border-line rounded-tile px-2 py-2.5 flex flex-col items-center text-center min-w-0">
      <Icon name={icon} size={26} tone={tone} className="text-ink" />
      <p className="font-display text-title text-ink leading-none mt-1">{value}</p>
      <p className="text-caption text-ink-muted mt-1">{label}</p>
    </div>
  );
}

/** One fact with its icon: "5 of 7 days practised". */
function Fact({ icon, tone, children }: { icon: IconName; tone: IconTone; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2 text-label text-ink min-w-0">
      <Icon name={icon} size={22} tone={tone} className="text-ink shrink-0" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** A topic with its sticker, how many answers were right, its score and dots. */
function TopicRow({ t }: { t: ParentReportTopic }) {
  return (
    <li className="flex items-center gap-3 py-2 min-h-[56px] border-b-2 border-line last:border-b-0">
      <TopicSticker topic={t.id} size="sm" tilt="none" quiet />
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-label font-bold text-ink [overflow-wrap:anywhere]">{t.name}</span>
          <span className="text-label font-extrabold text-ink shrink-0">{t.pct}%</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <MasteryDots pct={t.pct} attempted={t.attempted} topic={t.id} />
          <span className="text-caption text-ink-muted">{`${t.correct} of ${t.attempted} right`}</span>
        </div>
      </div>
    </li>
  );
}

/** "Going well" or "Worth more practice": a short list of topics. */
function TopicPicks({
  heading,
  icon,
  accent,
  topics,
}: {
  heading: string;
  icon: IconName;
  accent: 'success' | 'star';
  topics: ParentReportTopic[];
}) {
  return (
    <Card as="section" accent={accent} aria-label={heading}>
      <SectionTitle as="h2" size="title" icon={icon}>
        {heading}
      </SectionTitle>
      <ul className="mt-1">
        {topics.map((t) => (
          <TopicRow key={t.id} t={t} />
        ))}
      </ul>
    </Card>
  );
}

// ─── The report ──────────────────────────────────────────────────────────────

export interface ChildReportProps {
  data: ReportData;
  /** The exam goal form (page.tsx passes <ExamGoalForm />). */
  examGoal: ReactNode;
  /** Where the child's Sparky chats are read (src/lib/parent/childChats.ts); no card without it. */
  chatsLink?: string;
}

export default function ChildReport({ data, examGoal, chatsLink }: ChildReportProps) {
  const [copied,  setCopied]  = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  const { student, overall, stats, families, strengths, toPractise, weeklyData, week, tests, learning } = data;
  const accuracyBand = masteryBand(overall.pct, overall.attempted);
  const maxBar = Math.max(...weeklyData.map((d) => d.count), 1);
  const hasPractised = stats.started > 0 || overall.attempted > 0;
  const examReady = examReadyFrom(data.examReady);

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

  const learningRows: Array<{ icon: IconName; tone: IconTone; text: string }> = [];
  if (learning.lessonLevels > 0) {
    learningRows.push({ icon: 'book', tone: 'action', text: `${plural(learning.lessonLevels, 'lesson level', 'lesson levels')} finished` });
  }
  if (learning.walkthroughs > 0) {
    learningRows.push({
      icon: 'lightbulb',
      tone: 'hint',
      text: `${plural(learning.walkthroughs, 'step-by-step walk-through', 'step-by-step walk-throughs')} watched (Explain it to me and Living Maths)`,
    });
  }
  if (learning.handsOn > 0) {
    learningRows.push({ icon: 'pencil-pad', tone: 'sparky', text: `${plural(learning.handsOn, 'hands-on lesson', 'hands-on lessons')} finished` });
  }
  if (learning.drills > 0) {
    learningRows.push({ icon: 'target', tone: 'action', text: `${plural(learning.drills, 'skill drill level', 'skill drill levels')} finished` });
  }
  if (learning.dailyChallenges > 0) {
    learningRows.push({ icon: 'calendar', tone: 'star', text: `${plural(learning.dailyChallenges, 'Daily Challenge', 'Daily Challenges')} finished` });
  }
  if (learning.flashcardSessions > 0) {
    learningRows.push({
      icon: 'cards',
      tone: 'success',
      text: `${plural(learning.flashcardSessions, 'flashcard round', 'flashcard rounds')} (${plural(learning.flashcardCards, 'card', 'cards')})`,
    });
  }

  const glance = (
    <div className="space-y-4">
      {/* ── At a glance ─────────────────────────────────────────────────── */}
      <Card as="section" pop pad="lg" aria-label="At a glance">
        <div className="flex items-center gap-4">
          <div
            className={`w-[72px] h-[72px] rounded-full bg-card flex items-center justify-center font-display text-title border-4 shrink-0 ${accuracyBand.border} ${accuracyBand.text}`}
          >
            {overall.pct}%
          </div>
          <div className="min-w-0">
            <p className="font-display text-title text-ink">Overall accuracy</p>
            <p className="text-label text-ink-muted">
              {overall.attempted > 0
                ? `${overall.correct} of ${overall.attempted} practice answers right in Grade ${student.grade}`
                : `No Grade ${student.grade} practice answers yet`}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <StatTile icon="check" tone="success" value={`${stats.totalSolved}`} label="Solved" />
          <StatTile icon="streak" tone="sparky" value={`${stats.streakDays}d`} label="Streak" />
          <StatTile icon="star" tone="star" value={`${stats.mastered}/${stats.topicsTotal}`} label="Topics mastered" />
          <StatTile icon="paper" tone="action" value={`${tests.finished}`} label="Tests finished" />
        </div>
      </Card>

      {/* ── Exam readiness (src/lib/examReady; Grade 5) ─────────────────── */}
      {examReady && <ExamReadyParent view={examReady} childName={student.name} />}

      {/* ── This week ───────────────────────────────────────────────────── */}
      <Card as="section" pad="lg" aria-label="This week's activity">
        <SectionTitle as="h2" size="title" aside={week.questions > 0 ? `${week.questions} in all` : undefined}>
          This week&apos;s activity
        </SectionTitle>
        <p className="text-label text-ink-muted">Questions practised per day (India time)</p>
        <div className="flex items-end gap-1.5 mt-3">
          {weeklyData.map(({ date, count }, i) => (
            <div key={`${date}-${i}`} className="flex-1 min-w-0 flex flex-col items-center gap-1">
              <span className="text-caption font-bold text-ink min-h-[18px]">{count > 0 ? count : ''}</span>
              <div className="w-full relative bg-soft rounded-note h-16 border-2 border-line overflow-hidden">
                <div
                  className={`absolute bottom-0 left-0 right-0 bg-action motion-safe:transition-[height] ${count > 0 ? 'border-t-2 border-line-strong' : ''}`}
                  style={{ height: count > 0 ? `${Math.max(4, Math.round((count / maxBar) * 64))}px` : '0px' }}
                />
              </div>
              <span className="text-caption text-ink-muted">{date}</span>
            </div>
          ))}
        </div>
        <ul className="mt-4 space-y-2" aria-label="This week in numbers">
          <Fact icon="calendar" tone="action">{`${week.activeDays} of 7 days practised`}</Fact>
          {week.minutes !== null && (
            <Fact icon="clock" tone="sparky">{`About ${minutesText(week.minutes)} on questions, tests, lessons and flashcards`}</Fact>
          )}
          {week.testsFinished > 0 && (
            <Fact icon="paper" tone="action">{`${plural(week.testsFinished, 'practice test', 'practice tests')} finished`}</Fact>
          )}
          {week.lessonsFinished > 0 && (
            <Fact icon="book" tone="action">{`${plural(week.lessonsFinished, 'lesson level', 'lesson levels')} finished`}</Fact>
          )}
          {week.flashcardSessions > 0 && (
            <Fact icon="cards" tone="success">{plural(week.flashcardSessions, 'flashcard round', 'flashcard rounds')}</Fact>
          )}
        </ul>
      </Card>

      {/* ── Strengths first, then what is worth more practice ───────────── */}
      {strengths.length > 0 && (
        <TopicPicks heading="Going well" icon="trophy" accent="success" topics={strengths} />
      )}
      {hasPractised && strengths.length === 0 && (
        <Card as="section" accent="success" aria-label="Going well">
          <SectionTitle as="h2" size="title" icon="trophy">Going well</SectionTitle>
          <p className="text-label text-ink-muted mt-1">
            {`A topic shows here once ${student.name} has answered at least 5 questions in it with 80% or more right.`}
          </p>
        </Card>
      )}
      {toPractise.length > 0 && (
        <TopicPicks heading="Worth more practice" icon="target" accent="star" topics={toPractise} />
      )}
    </div>
  );

  const topicList = (
    <Card as="section" pad="lg" aria-label={`Grade ${student.grade} topics`}>
      <SectionTitle as="h2" size="title" aside={`${stats.started} of ${stats.topicsTotal} started`}>
        {`Grade ${student.grade} topics`}
      </SectionTitle>
      {!hasPractised && (
        <p className="text-label text-ink-muted mt-1">
          {`Topics fill in here as ${student.name} practises.`}
        </p>
      )}
      <div className="mt-1 space-y-4">
        {families.map(({ family, title, started, notStarted }) => (
          <div key={family}>
            <h3 className={`text-label font-extrabold mt-3 mb-1 ${topicFamilyClasses(family).textDeep}`}>
              {title}
            </h3>
            {started.length > 0 && (
              <ul>
                {started.map((t) => (
                  <TopicRow key={t.id} t={t} />
                ))}
              </ul>
            )}
            {notStarted.length > 0 && (
              <p className="text-caption text-ink-muted mt-1">
                {`Not started yet: ${notStarted.join(', ')}`}
              </p>
            )}
          </div>
        ))}
      </div>
    </Card>
  );

  const actions = (
    <div className="grid grid-cols-1 gap-4 items-start tab:grid-cols-2 lap:grid-cols-1">
      {/* ── Practice tests ──────────────────────────────────────────────── */}
      <Card as="section" pad="lg" aria-label="Practice tests" className="min-w-0">
        <SectionTitle as="h2" size="title" aside={tests.finished > 0 ? `${tests.finished} finished` : undefined}>
          Practice tests
        </SectionTitle>
        {tests.recent.length === 0 ? (
          <p className="text-label text-ink-muted mt-1">No practice tests finished yet.</p>
        ) : (
          <ul className="mt-1">
            {tests.recent.map((t, i) => (
              <li key={`${t.completedAt}-${i}`} className="flex items-center gap-3 py-2 min-h-[56px] border-b-2 border-line last:border-b-0">
                <Icon name="paper" size={26} tone="action" className="text-ink shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-label font-bold text-ink">{t.label}</p>
                  <p className="text-caption text-ink-muted">{`${shortDate(t.completedAt)} · ${t.score} of ${t.totalQuestions} right`}</p>
                </div>
                <span className={`text-label font-extrabold shrink-0 ${masteryBand(t.pct, true).text}`}>{`${t.pct}%`}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* ── Lessons and revision ────────────────────────────────────────── */}
      <Card as="section" pad="lg" aria-label="Lessons and revision" className="min-w-0">
        <SectionTitle as="h2" size="title">Lessons and revision</SectionTitle>
        {learningRows.length === 0 ? (
          <p className="text-label text-ink-muted mt-1">No lessons or flashcards finished yet.</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {learningRows.map((r) => (
              <Fact key={r.text} icon={r.icon} tone={r.tone}>{r.text}</Fact>
            ))}
          </ul>
        )}
      </Card>

      {/* ── Sparky chats (read only) ─────────────────────────────────────── */}
      {chatsLink ? (
        <Card as="section" pad="lg" aria-label={CHATS_TITLE} className="min-w-0">
          <SectionTitle as="h2" size="title" icon="chat">{CHATS_TITLE}</SectionTitle>
          <p className="text-label text-ink-muted mt-1">{reportChatsLine(student.name)}</p>
          <div className="mt-3">
            <Button variant="secondary" full href={chatsLink} icon="chat" iconEnd="arrow-right">
              {REPORT_CHATS_BUTTON}
            </Button>
          </div>
        </Card>
      ) : null}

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
                className="w-full text-left flex items-center gap-3 bg-card hover:bg-soft border-2 border-line hover:border-line-strong rounded-control px-4 py-3 text-label text-ink transition-colors min-h-[48px]"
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
            This is a read-only progress view for parents. Topic numbers match {student.name}&apos;s own Progress page.
          </p>
        </div>
      </div>
    </div>
  );

  return <ReportLayout glance={glance} topics={topicList} actions={actions} />;
}
