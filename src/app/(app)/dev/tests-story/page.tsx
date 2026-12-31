'use client';

import { Suspense, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import TestSessionView from '@/app/(app)/test/[testId]/TestSessionView';
import TestSessionSkeleton from '@/app/(app)/test/[testId]/TestSessionSkeleton';
import ResultsView from '@/app/(app)/test/[testId]/results/ResultsView';
import ResultsSkeleton from '@/app/(app)/test/[testId]/results/ResultsSkeleton';
import TestHubView, { type PastPaper, type StartBody } from '@/app/(app)/test/TestHubView';
import TestHubSkeleton from '@/app/(app)/test/TestHubSkeleton';
import TestHistoryView, { type TestSummary } from '@/app/(app)/test/history/TestHistoryView';
import TestHistorySkeleton from '@/app/(app)/test/history/TestHistorySkeleton';
import type { AnswerKey, MockTestDetail, MockTestResponse, Question } from '@/types';

/**
 * Developer story for the test screens (Notebook look): the running test, its
 * dialogs, results at each band, the Tests hub and the history, with fixed
 * sample data. No database, no sign-in, nothing is posted. Pick a state with
 * ?state=… (see STATES). The skill drills, exam tips and predictor read files,
 * not the database, so they run as themselves at their own routes.
 *
 * The running test, results and history have no navigation in the app (the
 * shell hides it on /test/…), so here they are drawn in a full-screen layer
 * with the shell's variables set to "no navigation".
 */

const STATES = [
  'running', 'running-long', 'running-last', 'running-trouble', 'running-words', 'navigator', 'submit', 'quit',
  'results-95', 'results-80', 'results-65', 'results-30',
  'hub', 'hub-open', 'hub-pending', 'hub-loading', 'hub-empty',
  'history', 'history-one', 'history-empty',
  'skeleton-test', 'skeleton-results', 'skeleton-hub', 'skeleton-history',
] as const;
type StoryState = (typeof STATES)[number];

// ── Sample questions ──────────────────────────────────────────────────────────

function q(id: string, over: Partial<Question>): Question {
  return {
    id,
    topicId: 'grade5',
    subTopic: 'Fractions',
    difficulty: 'Medium',
    questionText: 'Which fraction is equal to 3/4?',
    questionLatex: '',
    option1: '6/8',
    option2: '4/5',
    option3: '9/16',
    option4: '3/8',
    correctAnswer: 'A',
    hint1: '', hint2: '', hint3: '',
    stepByStep: [],
    misconceptionA: '', misconceptionB: '', misconceptionC: '', misconceptionD: '',
    source: 'hand_crafted',
    ...over,
  };
}

const BANK: Array<Question & { nodeId?: string }> = [
  { ...q('s1', { subTopic: 'Place value', questionText: 'What is the place value of 7 in 4,73,215?', option1: '70,000', option2: '7,000', option3: '7,00,000', option4: '700', correctAnswer: 'A', difficulty: 'Easy' }), nodeId: 'gr5_placevalue' },
  { ...q('s2', { subTopic: 'Fractions' }), nodeId: 'gr5_fractions' },
  { ...q('s3', {
    subTopic: 'Equations',
    questionText: '\\text{Solve: } 3x + 7 = 22, \\; x = \\, ?',
    option1: '\\frac{29}{3}', option2: '5', option3: '15', option4: '\\frac{15}{7}',
    correctAnswer: 'B',
    misconceptionC: 'Fifteen is 3x, not x: divide both sides by 3.',
    stepByStep: [
      { step: 1, text: 'Take 7 from both sides.', latex: '3x = 22 - 7 = 15' },
      { step: 2, text: 'Divide both sides by 3.', latex: 'x = \\frac{15}{3} = 5' },
    ],
  }), nodeId: 'gr5_equations' },
  { ...q('s4', { subTopic: 'Angles', questionText: 'Two angles of a triangle are 50° and 60°. What is the third angle?', option1: '70°', option2: '80°', option3: '90°', option4: '60°', correctAnswer: 'A' }), nodeId: 'gr5_angles' },
  { ...q('s5', {
    subTopic: 'Profit and loss',
    difficulty: 'Hard',
    questionText:
      'A shopkeeper marks a school bag at ₹800. In the festival sale he first gives a discount of 10% and then adds a packing charge of ₹20 on the new price. Riya says the bag now costs less than ₹750. Is she right, and why?',
    option1: 'Yes, because 10% of ₹800 is ₹80, so the bag costs ₹720 and then ₹740 with packing',
    option2: 'No, because the packing charge makes the bag cost more than it did before the sale',
    option3: 'Yes, because a discount always makes the final price less than ₹750 whatever is added',
    option4: 'No, because 10% of ₹800 is ₹8, so the bag costs ₹792 and then ₹812 with packing',
    correctAnswer: 'A',
  }), nodeId: 'gr5_profitloss' },
  { ...q('s6', { subTopic: 'Speed', questionText: 'A train goes 180 km in 3 hours. How far does it go in 5 hours at the same speed?', option1: '300 km', option2: '360 km', option3: '240 km', option4: '540 km', correctAnswer: 'A', difficulty: 'Hard' }), nodeId: 'gr5_speed' },
  { ...q('s7', { subTopic: 'HCF and LCM', questionText: 'What is the LCM of 6 and 8?', option1: '24', option2: '48', option3: '14', option4: '2', correctAnswer: 'A' }), nodeId: 'gr5_hcflcm' },
  { ...q('s8', { subTopic: 'Decimals', questionText: 'Which is the largest: 0.5, 0.45, 0.405 or 0.054?', option1: '0.5', option2: '0.45', option3: '0.405', option4: '0.054', correctAnswer: 'A', difficulty: 'Easy' }), nodeId: 'gr5_decimals' },
];

const RESPONSES_N = 12;

/** Short answers too long for half a phone ("running-words"): they stack on a phone, pair from `tab`. */
const WORDS = q('w1', {
  subTopic: 'Time',
  questionText: 'A clock ticks once every second. How long do 800 ticks take?',
  option1: '800 seconds', option2: '80 seconds', option3: '8 minutes', option4: '48 minutes',
  correctAnswer: 'A',
});

function bankAt(i: number): Question {
  return BANK[i % BANK.length];
}

/** A running test mid-way: some answered, some flagged. */
function runningResponses(): MockTestResponse[] {
  const out: MockTestResponse[] = [];
  for (let i = 0; i < RESPONSES_N; i++) {
    const n = i + 1;
    out.push({
      id: `r${n}`,
      mockTestId: 'story',
      questionId: bankAt(i).id,
      question: bankAt(i),
      questionNumber: n,
      selectedAnswer: n === 1 || n === 2 || n === 4 || n === 6 || n === 9 ? (['A', 'B', 'C', 'D'][n % 4] as AnswerKey) : null,
      timeTakenMs: 0,
      flagged: n === 4 || n === 7,
    });
  }
  return out;
}

function RunningStory({ state }: { state: StoryState }) {
  const [responses, setResponses] = useState<MockTestResponse[]>(() => {
    const rows = runningResponses();
    return state === 'running-words' ? rows.map((r) => (r.questionNumber === 3 ? { ...r, questionId: WORDS.id, question: WORDS } : r)) : rows;
  });
  const [current, setCurrent] = useState(state === 'running-long' ? 5 : state === 'running-last' ? RESPONSES_N : 3);
  const [nav, setNav] = useState(state === 'navigator');
  const [submit, setSubmit] = useState(state === 'submit');
  const [quit, setQuit] = useState(state === 'quit');
  const remaining = state === 'running-last' ? 45_000 : state === 'running-trouble' ? 420_000 : 1_234_000;

  return (
    <TestSessionView
      type="quick"
      responses={responses}
      totalQuestions={RESPONSES_N}
      currentNum={current}
      remaining={remaining}
      isOffline={state === 'running-trouble'}
      submitError={state === 'running-trouble' ? "We couldn't save all your answers yet. Please check your connection and tap Try again." : ''}
      submitting={false}
      ending={false}
      endError=""
      showNavigator={nav}
      showSubmitModal={submit}
      showQuitModal={quit}
      onExit={() => setQuit(true)}
      onSelect={(n, key) => setResponses((prev) => prev.map((r) => (r.questionNumber === n ? { ...r, selectedAnswer: r.selectedAnswer === key ? null : key } : r)))}
      onToggleFlag={(n) => setResponses((prev) => prev.map((r) => (r.questionNumber === n ? { ...r, flagged: !r.flagged } : r)))}
      onNavigate={(n) => { if (n >= 1 && n <= RESPONSES_N) setCurrent(n); }}
      onOpenNavigator={() => setNav(true)}
      onCloseNavigator={() => setNav(false)}
      onOpenSubmit={() => setSubmit(true)}
      onCancelSubmit={() => setSubmit(false)}
      onSubmit={() => setSubmit(false)}
      onKeepGoing={() => setQuit(false)}
      onLeave={() => setQuit(false)}
      onEndTest={() => setQuit(false)}
    />
  );
}

/** A graded test where `right` of 20 answers are right. */
function gradedTest(right: number): MockTestDetail {
  const total = 20;
  const responses: MockTestResponse[] = [];
  for (let i = 0; i < total; i++) {
    const question = bankAt(i);
    const isRight = i < right;
    const skipped = !isRight && i % 5 === 4;
    responses.push({
      id: `g${i + 1}`,
      mockTestId: 'story',
      questionId: question.id,
      question,
      questionNumber: i + 1,
      selectedAnswer: isRight ? question.correctAnswer : skipped ? null : question.correctAnswer === 'A' ? 'C' : 'A',
      isCorrect: isRight,
      timeTakenMs: 20_000 + ((i * 37) % 9) * 15_000,
      flagged: false,
    });
  }
  // Spread the right answers across topics, not just the first questions.
  responses.sort((a, b) => ((a.questionNumber * 7) % total) - ((b.questionNumber * 7) % total));
  responses.forEach((r, i) => { r.questionNumber = i + 1; });
  return {
    id: 'story',
    studentId: 'story',
    type: 'quick',
    totalQuestions: total,
    timeLimitMs: 20 * 60_000,
    startedAt: '2026-12-28T10:00:00.000Z',
    completedAt: '2026-12-28T10:16:42.000Z',
    score: right,
    accuracy: right / total,
    status: 'completed',
    responses,
  };
}

const PAPERS: PastPaper[] = [
  { year: 2025, questions: 40, fullSize: 40, minutes: 60 },
  { year: 2024, questions: 38, fullSize: 40, minutes: 60 },
  { year: 2023, questions: 40, fullSize: 40, minutes: 60 },
  { year: 2022, questions: 36, fullSize: 40, minutes: 60 },
  { year: 2021, questions: 40, fullSize: 40, minutes: 60 },
];

function HubStory({ state }: { state: StoryState }) {
  const open = state === 'hub-open' || state === 'hub-pending'
    ? { testId: 'story', type: 'ipm', totalQuestions: 40, answered: 17 }
    : null;
  const [pending, setPending] = useState<StartBody | null>(state === 'hub-pending' ? { type: 'quick' } : null);
  return (
    <TestHubView
      grade={5}
      pastPapers={state === 'hub-loading' ? null : state === 'hub-empty' ? [] : PAPERS}
      openTest={open}
      pendingStart={pending}
      busy={null}
      ending={false}
      error={state === 'hub-open' ? "We couldn't set up that test. Please try again." : ''}
      onStart={(body) => { if (open) setPending(body); }}
      onCarryOn={() => {}}
      onEndOpenTest={() => {}}
      onEndAndStartPending={() => setPending(null)}
      onCancelPending={() => setPending(null)}
    />
  );
}

function historyList(state: StoryState): TestSummary[] {
  if (state === 'history-empty') return [];
  const rows: TestSummary[] = [
    { id: 'h1', type: 'quick', totalQuestions: 15, timeLimitMs: 1_200_000, startedAt: '2026-12-28T10:00:00Z', status: 'in_progress' },
    { id: 'h2', type: 'ipm', totalQuestions: 40, timeLimitMs: 3_600_000, startedAt: '2026-12-26T10:00:00Z', status: 'completed', score: 37 },
    { id: 'h3', type: 'pyq', totalQuestions: 40, timeLimitMs: 3_600_000, startedAt: '2026-12-22T10:00:00Z', status: 'completed', score: 31 },
    { id: 'h4', type: 'quick', totalQuestions: 15, timeLimitMs: 1_200_000, startedAt: '2026-12-20T10:00:00Z', status: 'abandoned' },
    { id: 'h5', type: 'quick', totalQuestions: 15, timeLimitMs: 1_200_000, startedAt: '2026-12-18T10:00:00Z', status: 'completed', score: 9 },
    { id: 'h6', type: 'ipm', totalQuestions: 40, timeLimitMs: 3_600_000, startedAt: '2026-12-12T10:00:00Z', status: 'completed', score: 14 },
    { id: 'h7', type: 'quick', totalQuestions: 15, timeLimitMs: 1_200_000, startedAt: '2026-12-08T10:00:00Z', status: 'completed', score: 12 },
  ];
  return state === 'history-one' ? rows.slice(1, 2) : rows;
}

/** The app hides all navigation on /test/…: the same here, over the dev shell. */
function Bare({ children }: { children: ReactNode }) {
  return (
    <div className="fixed inset-0 z-[150] overflow-y-auto bg-paper [--shell-left:0px] [--shell-inset:0px] [--shell-bottom:0px]">
      {children}
    </div>
  );
}

export default function TestsStoryPage() {
  return (
    <Suspense fallback={null}>
      <Story />
    </Suspense>
  );
}

function Story() {
  const params = useSearchParams();
  const asked = params.get('state') ?? '';
  const state = (STATES as readonly string[]).indexOf(asked) >= 0 ? (asked as StoryState) : null;

  if (state === null) {
    return (
      <div className="px-4 py-6 grid gap-3">
        <h1 className="font-display text-heading text-ink">Tests story</h1>
        <ul className="flex flex-wrap gap-2">
          {STATES.map((s) => (
            <li key={s}>
              <Link href={`/dev/tests-story?state=${s}`} className="ui-chip min-h-[48px]">{s}</Link>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (state.indexOf('running') === 0 || state === 'navigator' || state === 'submit' || state === 'quit') {
    return <Bare><RunningStory key={state} state={state} /></Bare>;
  }
  if (state.indexOf('results-') === 0) {
    const right = state === 'results-95' ? 19 : state === 'results-80' ? 16 : state === 'results-65' ? 13 : 6;
    return (
      <Bare>
        <ResultsView
          test={gradedTest(right)}
          shareInfo={{ studentId: 'story', studentName: 'Aanya', parentEmail: '' }}
          showShare={false}
          onOpenShare={() => {}}
          onCloseShare={() => {}}
        />
      </Bare>
    );
  }
  if (state.indexOf('hub') === 0) return <HubStory key={state} state={state} />;
  if (state.indexOf('history') === 0) {
    return <Bare><TestHistoryView tests={historyList(state)} onBack={() => {}} /></Bare>;
  }
  if (state === 'skeleton-test') return <Bare><TestSessionSkeleton /></Bare>;
  if (state === 'skeleton-results') return <Bare><ResultsSkeleton /></Bare>;
  if (state === 'skeleton-history') return <Bare><TestHistorySkeleton /></Bare>;
  return <TestHubSkeleton />;
}
