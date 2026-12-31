'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { renderToStaticMarkup } from 'react-dom/server';

import ParentFrame from '../../parent/_parts/ParentFrame';
import {
  ChildCard,
  ChildGrid,
  DashboardLayout,
  DashboardSide,
  DashboardSkeleton,
  type Child,
  type ChildCardProps,
} from '../../parent/dashboard/parts';
import { Picker, PickerSkeleton } from '../../parent/dashboard/Picker';
import EditChildDialog from '../../parent/dashboard/EditChildDialog';
import ChildReport, { type ReportData } from '../../parent/[studentId]/ChildReport';
import ReportSkeleton from '../../parent/[studentId]/ReportSkeleton';
import ExamGoalForm from '../../parent/[studentId]/ExamGoalForm';
import EmptyState from '@/components/ui/EmptyState';
import ParentError from '../../parent/error';
import PricingView from '../../../(marketing)/pricing/PricingView';

import RootError from '../../../error';
import NotFound from '../../../not-found';
import GlobalError from '../../../global-error';
import ChaptersError from '../../chapters/error';
import ChatError from '../../chat/error';
import FlashcardsError from '../../flashcards/error';
import HomeError from '../../home/error';
import LeaderboardError from '../../leaderboard/error';
import LearnError from '../../learn/error';
import DailyError from '../../practice/daily/error';
import PracticeError from '../../practice/[topicId]/error';
import ProfileError from '../../profile/error';
import ProgressError from '../../progress/error';
import StartError from '../../start/error';
import TestError from '../../test/error';

import FlashcardsSkeleton from '../../flashcards/FlashcardsSkeleton';
import LeaderboardSkeleton from '../../leaderboard/LeaderboardSkeleton';
import ExampleSkeleton from '../../learn/examples/[exampleId]/ExampleSkeleton';
import LessonsLoading from '../../learn/lessons/loading';
import LessonTopicLoading from '../../learn/lessons/[topicSlug]/loading';
import LessonLevelSkeleton from '../../learn/lessons/[topicSlug]/[levelId]/LessonLevelSkeleton';
import DailySkeleton from '../../practice/daily/DailySkeleton';
import SkillDrillTopicsSkeleton from '../../practice/skill-drill/SkillDrillTopicsSkeleton';
import SkillDrillLevelSkeleton from '../../practice/skill-drill/[topicId]/SkillDrillLevelSkeleton';
import ProfileLoading from '../../profile/loading';
import PublicProfileLoading from '../../profile/[studentId]/loading';
import ProgressLoading from '../../progress/loading';
import TestLoading from '../../test/loading';
import TestHistoryLoading from '../../test/history/loading';
import TestSessionLoading from '../../test/[testId]/loading';
import TestResultsLoading from '../../test/[testId]/results/loading';

/**
 * Developer story for R5 (parents and edges), Notebook look, with fixed sample
 * data: no database, no sign-in. `?view=<name>` shows one screen; no `view`
 * lists them. Screens that are chrome-free in the app (the parent area,
 * pricing, running tests, public profiles, the root error and not-found pages)
 * are drawn over the shell here, so they look as they do for real. Buttons that
 * would call the API do nothing. Not here: /parent/add-child (it needs a signed-in
 * parent; it is one card in the same frame as the parent error screen).
 */

// ─── Sample data ─────────────────────────────────────────────────────────────

const NEW_CHILD: Child = {
  id: 'story_meera',
  name: 'Meera',
  grade: 5,
  hasPin: false,
  subscriptionId: null,
  dailyUsageMinutes: 0,
  lastActiveDate: null,
  aiChatMessagesUsedToday: 0,
  subscription: null,
};

const HISTORY_CHILD: Child = {
  id: 'story_arjun',
  name: 'Arjun',
  grade: 4,
  hasPin: true,
  subscriptionId: 'story_sub',
  dailyUsageMinutes: 42,
  lastActiveDate: '2026-12-28T10:00:00.000Z',
  aiChatMessagesUsedToday: 12,
  subscription: { name: 'Advanced', tier: 2, dailyLimitMinutes: 60, aiChatDailyLimit: 25 },
};

// Typed in lower case, as parents often do: the screens show "Rohan Kumar".
const LOWER_CHILD: Child = { ...NEW_CHILD, id: 'story_rohan', name: 'rohan kumar', grade: 7, hasPin: true };
const MORE_KIDS: Child[] = [
  { ...NEW_CHILD, id: 'story_aanya', name: 'Aanya', grade: 3 },
  { ...NEW_CHILD, id: 'story_kabir', name: 'kabir', grade: 9 },
];

const G4_TOPICS: Array<[string, string, number, number]> = [
  ['ch01-05', 'Number System & Place Value', 60, 57],
  ['ch06', 'Factors & Multiples', 40, 31],
  ['ch07-08', 'Fractions', 52, 30],
  ['ch09-10', 'Operations & BODMAS', 35, 29],
  ['ch11', 'Decimal Fractions', 24, 10],
  ['ch12', 'Decimal Units of Measurement', 12, 9],
  ['ch13', 'Algebraic Expressions', 0, 0],
  ['ch14', 'Equations', 18, 17],
  ['ch15', 'Puzzles & Magic Squares', 0, 0],
  ['ch16', 'Sequence & Series', 8, 3],
  ['ch17', 'Measurement of Time & Calendar', 20, 19],
  ['ch18', 'Angles', 16, 12],
  ['ch19', 'Triangles', 0, 0],
  ['ch20', 'Quadrilaterals', 0, 0],
  ['ch21', 'Circle', 6, 3],
  ['dh', 'Data Handling & Graphs', 10, 8],
];

function topic(id: string, name: string, attempted: number, correct: number, grade: number) {
  const pct = attempted > 0 ? correct / attempted : 0;
  return {
    id,
    name,
    chapterNumber: '',
    grade,
    mastery: (pct >= 0.9 && attempted > 0 ? 'Mastered' : attempted > 0 ? 'Practicing' : 'NotStarted') as 'Mastered' | 'Practicing' | 'NotStarted',
    attempted,
    correct,
  };
}

const WEEK_DAYS = ['Wed', 'Thu', 'Fri', 'Sat', 'Sun', 'Mon', 'Tue'];

const REPORT_HISTORY: ReportData = {
  student: { id: HISTORY_CHILD.id, name: 'Arjun', grade: 4, createdAt: '2026-10-01T00:00:00.000Z' },
  stats: { totalSolved: 227, topicsMastered: 3, streakDays: 5, totalLifetimeXP: 0 },
  topics: G4_TOPICS.map(([id, name, a, c]) => topic(id, name, a, c, 4)),
  weeklyData: WEEK_DAYS.map((date, i) => ({ date, count: [6, 0, 14, 22, 9, 31, 12][i] })),
};

const REPORT_NEW: ReportData = {
  student: { id: NEW_CHILD.id, name: 'Meera', grade: 5, createdAt: '2026-12-28T00:00:00.000Z' },
  stats: { totalSolved: 0, topicsMastered: 0, streakDays: 0, totalLifetimeXP: 0 },
  topics: [topic('grade5', 'Grade 5 — IPM Practice', 0, 0, 5)],
  weeklyData: WEEK_DAYS.map((date) => ({ date, count: 0 })),
};

const noop = () => {};

function cardProps(child: Child, monetized: boolean, over: Partial<ChildCardProps> = {}): ChildCardProps {
  return {
    child,
    monetized,
    busy: false,
    confirming: false,
    removeError: null,
    pinEditing: false,
    pinValue: '',
    pinBusy: false,
    pinMsg: null,
    loginFailed: false,
    onPractise: noop,
    onEdit: noop,
    onOpenPin: noop,
    onPinChange: noop,
    onSavePin: noop,
    onCancelPin: noop,
    onAskRemove: noop,
    onConfirmRemove: noop,
    onCancelRemove: noop,
    ...over,
  };
}

// ─── Frames ──────────────────────────────────────────────────────────────────

/** Draws a chrome-free screen over the shell (rail, sidebar, tabs), as in the app. */
function Bare({ children }: { children: ReactNode }) {
  return <div className="absolute inset-x-0 top-0 z-[150] min-h-screen bg-paper">{children}</div>;
}

function Dashboard({ kids, monetized, states }: { kids: Child[]; monetized: boolean; states?: boolean }) {
  return (
    <ParentFrame
      header={{
        title: 'Hi, Priya',
        subtitle: 'Parent dashboard',
        right: <button type="button" className="ui-btn text-body font-extrabold hover:bg-soft">Sign out</button>,
      }}
    >
      <DashboardLayout
        main={
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-heading text-ink">Your children</h2>
              <Link href="/parent/add-child" className="text-label font-extrabold text-action min-h-[48px] inline-flex items-center">
                Add child
              </Link>
            </div>
            {kids.length === 0 ? (
              <EmptyState
                icon="child"
                title="No children yet"
                line="Add your child to get started"
                action={{ label: 'Add a child', href: '/parent/add-child' }}
              />
            ) : (
              <ChildGrid>
                {kids.map((k, i) => (
                  <ChildCard
                    key={k.id}
                    {...cardProps(
                      k,
                      monetized,
                      states
                        ? i === 0
                          ? { pinEditing: true, pinValue: '12', pinMsg: { ok: false, text: 'Please enter exactly 4 digits.' } }
                          : { confirming: true, loginFailed: true, removeError: "We couldn't remove this child just now. Please try again." }
                        : {},
                    )}
                  />
                ))}
              </ChildGrid>
            )}
          </div>
        }
        side={<DashboardSide monetized={monetized} showAdd={kids.length > 0} />}
      />
    </ParentFrame>
  );
}

function PickerView({ kids, openingId = null, failedId = null }: { kids: Child[]; openingId?: string | null; failedId?: string | null }) {
  return (
    <Picker
      parentName="priya"
      kids={kids}
      openingId={openingId}
      failedId={failedId}
      onPick={noop}
      manageHref="/dev/parents-story?view=dashboard"
      right={<button type="button" className="ui-btn text-body font-extrabold hover:bg-soft">Sign out</button>}
    />
  );
}

function Report({ data, goal }: { data: ReportData; goal: { examDate: string; targetScore: number | null } }) {
  return (
    <ParentFrame
      header={{
        title: `${data.student.name}'s progress report`,
        subtitle: `Grade ${data.student.grade} · MathSpark`,
        backHref: '/dev/parents-story',
        backLabel: 'Back to the parent dashboard',
      }}
    >
      <ChildReport
        data={data}
        examGoal={<ExamGoalForm studentId={data.student.id} childName={data.student.name} preview={goal} />}
      />
    </ParentFrame>
  );
}

function GlobalErrorFrame() {
  const html = '<!DOCTYPE html>' + renderToStaticMarkup(<GlobalError error={new Error('story')} reset={noop} />);
  return (
    <Bare>
      <iframe title="global-error" srcDoc={html} className="block w-full h-screen border-0" />
    </Bare>
  );
}

// ─── The views ───────────────────────────────────────────────────────────────

const err = new Error('A story error');

const VIEWS: Record<string, { label: string; render: () => ReactNode }> = {
  dashboard: { label: 'Parent dashboard: two children (one new, one with history)', render: () => <Bare><Dashboard kids={[NEW_CHILD, HISTORY_CHILD]} monetized={false} /></Bare> },
  picker: { label: "Who's practising? (three children, one typed in lower case)", render: () => <Bare><PickerView kids={[NEW_CHILD, HISTORY_CHILD, LOWER_CHILD]} /></Bare> },
  'picker-one': { label: "Who's practising? (one child)", render: () => <Bare><PickerView kids={[HISTORY_CHILD]} /></Bare> },
  'picker-full': { label: "Who's practising? (five children: no Add tile)", render: () => <Bare><PickerView kids={[NEW_CHILD, HISTORY_CHILD, LOWER_CHILD, ...MORE_KIDS]} /></Bare> },
  'picker-states': { label: "Who's practising? (one opening, one could not open)", render: () => <Bare><PickerView kids={[NEW_CHILD, HISTORY_CHILD, LOWER_CHILD]} openingId={HISTORY_CHILD.id} failedId={NEW_CHILD.id} /></Bare> },
  'picker-skeleton': { label: "Who's practising? loading", render: () => <Bare><PickerSkeleton /></Bare> },
  'dashboard-edit': {
    label: 'Parent dashboard: Edit dialog (name and grade)',
    render: () => (
      <Bare>
        <Dashboard kids={[NEW_CHILD, HISTORY_CHILD, LOWER_CHILD]} monetized={false} />
        <EditChildDialog child={LOWER_CHILD} saving={false} error={null} onSave={noop} onCancel={noop} />
      </Bare>
    ),
  },
  'dashboard-edit-error': {
    label: 'Parent dashboard: Edit dialog with a message',
    render: () => (
      <Bare>
        <Dashboard kids={[NEW_CHILD, HISTORY_CHILD]} monetized={false} />
        <EditChildDialog child={HISTORY_CHILD} saving={false} error="Please check the name and the grade." onSave={noop} onCancel={noop} />
      </Bare>
    ),
  },
  'dashboard-states': { label: 'Parent dashboard: PIN form, remove check, messages', render: () => <Bare><Dashboard kids={[NEW_CHILD, HISTORY_CHILD]} monetized={false} states /></Bare> },
  'dashboard-money': { label: 'Parent dashboard with monetization on', render: () => <Bare><Dashboard kids={[NEW_CHILD, HISTORY_CHILD]} monetized /></Bare> },
  'dashboard-empty': { label: 'Parent dashboard: no children yet', render: () => <Bare><Dashboard kids={[]} monetized={false} /></Bare> },
  'dashboard-skeleton': { label: 'Parent dashboard loading', render: () => <Bare><DashboardSkeleton /></Bare> },
  'report-history': { label: 'Child report: Arjun, with history', render: () => <Bare><Report data={REPORT_HISTORY} goal={{ examDate: '2027-02-14', targetScore: 40 }} /></Bare> },
  'report-new': { label: 'Child report: Meera, new', render: () => <Bare><Report data={REPORT_NEW} goal={{ examDate: '', targetScore: null }} /></Bare> },
  'report-skeleton': { label: 'Child report loading', render: () => <Bare><ReportSkeleton /></Bare> },
  'parent-error': { label: 'Parent area error', render: () => <Bare><ParentError error={err} reset={noop} /></Bare> },
  pricing: { label: 'Pricing (shown when monetization is on)', render: () => <Bare><PricingView /></Bare> },

  'not-found': { label: 'Not found (root)', render: () => <Bare><NotFound /></Bare> },
  'root-error': { label: 'Root error boundary', render: () => <Bare><RootError error={err} reset={noop} /></Bare> },
  'global-error': { label: 'Global error (static render in a frame)', render: () => <GlobalErrorFrame /> },
  'e-chapters': { label: 'Error: chapters', render: () => <ChaptersError error={err} reset={noop} /> },
  'e-chat': { label: 'Error: chat', render: () => <ChatError error={err} reset={noop} /> },
  'e-flashcards': { label: 'Error: flashcards', render: () => <FlashcardsError error={err} reset={noop} /> },
  'e-home': { label: 'Error: home', render: () => <HomeError error={err} reset={noop} /> },
  'e-leaderboard': { label: 'Error: leaderboard', render: () => <LeaderboardError error={err} reset={noop} /> },
  'e-learn': { label: 'Error: learn', render: () => <LearnError error={err} reset={noop} /> },
  'e-daily': { label: 'Error: daily practice', render: () => <DailyError error={err} reset={noop} /> },
  'e-practice': { label: 'Error: practice session', render: () => <PracticeError error={err} reset={noop} /> },
  'e-profile': { label: 'Error: profile', render: () => <ProfileError error={err} reset={noop} /> },
  'e-progress': { label: 'Error: progress', render: () => <ProgressError error={err} reset={noop} /> },
  'e-start': { label: 'Error: onboarding (chrome-free)', render: () => <Bare><StartError error={err} reset={noop} /></Bare> },
  'e-test': { label: 'Error: tests', render: () => <TestError error={err} reset={noop} /> },

  'sk-flashcards': { label: 'Loading: flashcards', render: () => <FlashcardsSkeleton /> },
  'sk-leaderboard': { label: 'Loading: leaderboard', render: () => <LeaderboardSkeleton /> },
  'sk-example': { label: 'Loading: worked example', render: () => <ExampleSkeleton /> },
  'sk-lessons': { label: 'Loading: concept lessons', render: () => <LessonsLoading /> },
  'sk-lesson-topic': { label: 'Loading: a lesson topic', render: () => <LessonTopicLoading /> },
  'sk-lesson-level': { label: 'Loading: a lesson level', render: () => <LessonLevelSkeleton /> },
  'sk-daily': { label: 'Loading: daily challenge', render: () => <DailySkeleton /> },
  'sk-drills': { label: 'Loading: skill drills', render: () => <SkillDrillTopicsSkeleton /> },
  'sk-drill-level': { label: 'Loading: a skill-drill level', render: () => <SkillDrillLevelSkeleton /> },
  'sk-profile': { label: 'Loading: my profile', render: () => <ProfileLoading /> },
  'sk-public-profile': { label: 'Loading: a public profile (chrome-free)', render: () => <Bare><PublicProfileLoading /></Bare> },
  'sk-progress': { label: 'Loading: my progress', render: () => <ProgressLoading /> },
  'sk-tests': { label: 'Loading: tests', render: () => <TestLoading /> },
  'sk-test-history': { label: 'Loading: test history (chrome-free)', render: () => <Bare><TestHistoryLoading /></Bare> },
  'sk-test-session': { label: 'Loading: a running test (chrome-free)', render: () => <Bare><TestSessionLoading /></Bare> },
  'sk-test-results': { label: 'Loading: test results (chrome-free)', render: () => <Bare><TestResultsLoading /></Bare> },
};

export default function ParentsStory() {
  const params = useSearchParams();
  const view = params?.get('view') ?? '';
  const found = VIEWS[view];
  if (found) return <>{found.render()}</>;

  return (
    <div className="px-4 py-8 tab:px-0 space-y-4">
      <h1 className="font-display text-display text-ink">Parents and edges: story</h1>
      <p className="text-body text-ink-muted">Fixed sample data, no database. Pick a screen.</p>
      <ul className="space-y-2">
        {Object.entries(VIEWS).map(([key, v]) => (
          <li key={key}>
            <Link
              href={`/dev/parents-story?view=${key}`}
              className="flex items-center min-h-[48px] px-4 rounded-control border-2 border-line bg-card text-label font-bold text-ink hover:border-line-strong"
            >
              {v.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
