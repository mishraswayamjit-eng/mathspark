'use client';

import { Suspense, useLayoutEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import QuestionCard from '@/components/QuestionCard';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import { WidePage } from '@/components/ui/PageColumn';
import WorkPane from '@/components/figures/WorkPane';
import { ResultActions } from '@/components/practice';
import { SidePane, WorkPaneDock, PRACTICE_STAGE_CLS } from '@/components/practice/SessionChrome';
import { resultView, type RetryState } from '@/components/practice/helpLadder';
import type { QuestionResult } from '@/components/practice/constants';
import type { QuestInfo } from '@/components/practice/dressSlots';
import { NOTEBOOK_DRESS, QUEST_DRESS } from '@/lib/look/dress';
import { bandNoteKey } from '@/lib/adventure/seen';
import type { PracticeLevel } from '@/lib/practice/level';
import type { AnswerKey, Question } from '@/types';

/**
 * Developer story for Adventure quests (design/adventure/ADVENTURE-2-PLAN.md): the
 * practice slots drawn by the quest dress, with three real Grade 5 bank questions
 * (gr5_equations), in every state. No sign-in, no database, nothing is posted.
 *
 *   ?state=fresh | right | miss | secondGo | shown | easy | challenge | challengeRight | campMoved | campCalm
 *   ?dress=notebook   the same state drawn by the Notebook dress (for comparison)
 *   ?look=notebook    draw in Notebook's tokens (default: Adventure's, as a child who chose it sees it)
 *
 * The camp states answer camp's two reads (/api/dashboard, /api/recommendations) with
 * fixed sample data on this page only, and set the device note camp compares with, so
 * "campMoved" shows a newly lit window (Getting there → Strong) and "campCalm" does not.
 * This page is not the session: the session's own handlers are not here, only its parts.
 */

// gr5_equations, BOOST_EXT_G5_WS_B6_013_06 (variant_generator_phase1), verbatim.
const EASY: Question = {
  id: 'BOOST_EXT_G5_WS_B6_013_06',
  topicId: 'grade5',
  subTopic: 'Grade 5 — Equations',
  difficulty: 'Easy',
  questionText: 'Solve: 7x + 18 = 95',
  questionLatex: '7x + 18 = 95',
  option1: '11',
  option2: '77',
  option3: '16',
  option4: '13',
  correctAnswer: 'A',
  hint1: 'First, move 18 to the other side by subtracting it from both sides.',
  hint2: 'After subtracting: 7x = 77. Now divide both sides by 7.',
  hint3: 'Think: 7 times what number gives 77?',
  stepByStep: [
    { step: 1, text: 'Subtract 18 from both sides to undo the + 18: 7x = 95 − 18 = 77.', latex: '7x = 95 - 18 = 77' },
    { step: 2, text: 'Divide both sides by 7: x = 77 ÷ 7 = 11.', latex: 'x = \\frac{77}{7} = \\boxed{11}' },
    { step: 3, text: 'Check: 7 × 11 + 18 = 95. So x = 11.', latex: '' },
  ],
  misconceptionA: 'Correct! The answer is x = 11.',
  misconceptionB: 'You may have forgotten to divide by the coefficient of x in the last step.',
  misconceptionC: 'Recheck your steps — move constants first, then divide by the coefficient.',
  misconceptionD: 'Check if you moved the constant term to the other side before dividing.',
  source: 'variant_generator_phase1',
};

// gr5_equations, AIGEN_grade5_022a9095-cfdb-448f-9ce7-7f8eda5033ac (ai_generated), verbatim.
const MEDIUM: Question = {
  id: 'AIGEN_grade5_022a9095-cfdb-448f-9ce7-7f8eda5033ac',
  topicId: 'grade5',
  subTopic: 'Grade 5 — Equations (equation)',
  difficulty: 'Medium',
  questionText:
    'Arjun bought some packets of samosas for a Diwali party. Each packet costs ₹x. He bought 3 packets and also spent ₹14 on a box of sweets. If he paid a total of ₹50, what is the value of x?',
  questionLatex: '',
  option1: '10',
  option2: '14',
  option3: '18',
  option4: '12',
  correctAnswer: 'D',
  hint1: 'Try writing an equation that represents the total amount Arjun spent — what adds up to ₹50?',
  hint2: 'The equation is 3x + 14 = 50. Start by subtracting 14 from both sides!',
  hint3:
    "Here's a similar problem: If 2x + 10 = 30, subtract 10 from both sides to get 2x = 20, then divide by 2 to get x = 10. Use the same approach for your problem!",
  stepByStep: [
    { step: 1, text: 'Write the equation from the problem: 3 packets at ₹x each plus ₹14 for sweets equals ₹50.', latex: '3x + 14 = 50' },
    { step: 2, text: 'Subtract 14 from both sides to isolate the term with x.', latex: '3x = 50 - 14 = 36' },
    { step: 3, text: 'Divide both sides by 3 to find x.', latex: 'x = \\frac{36}{3} = 12' },
    { step: 4, text: "So each packet of samosas costs ₹12. Let's verify: 3 × 12 + 14 = 36 + 14 = 50" },
  ],
  misconceptionA:
    'Divided 50 by 3 first and then subtracted 14, getting approximately 16.67, then rounded down to 10 — mixing up the order of operations when solving the equation.',
  misconceptionB: 'It looks like you picked the cost of the sweets. ₹14 is the sweets box; x is the price of one packet of samosas.',
  misconceptionC: 'You may have divided by 2 instead of 3. Arjun bought 3 packets, so share the money left after the sweets among 3.',
  misconceptionD: 'This is the correct answer: subtracted 14 from 50 to get 36, then divided by 3 to get 12.',
  source: 'ai_generated',
};

// gr5_equations, AIGEN_grade5_20c89c9f-92d4-49be-ac92-54f3f28d6e75 (ai_generated), verbatim.
const HARD: Question = {
  id: 'AIGEN_grade5_20c89c9f-92d4-49be-ac92-54f3f28d6e75',
  topicId: 'grade5',
  subTopic: 'Grade 5 — Equations (equation)',
  difficulty: 'Hard',
  questionText:
    'Riya runs a small chai stall at a school mela. She bought some packets of tea leaves, each costing ₹12. She also spent ₹35 on sugar and ₹20 on milk. After selling all the chai she made, she earned ₹175 in total. If she made a profit of ₹24, how many packets of tea leaves did she buy?',
  questionLatex: '',
  option1: '6',
  option2: '8',
  option3: '10',
  option4: '12',
  correctAnswer: 'B',
  hint1: 'Profit means the money she earned minus the money she spent. Can you figure out her total spending first?',
  hint2:
    'Start by finding her total cost: Total cost = ₹175 − ₹24 (since Profit = Earnings − Cost). Then set up an equation for the cost of tea packets plus sugar plus milk.',
  hint3:
    'A similar problem: Aman bought some notebooks at ₹15 each and a pen for ₹10. He sold everything for ₹100 and made ₹30 profit, so his total cost was 100 − 30 = ₹70. Then 15n + 10 = 70, so 15n = 60 and n = 4 notebooks.',
  stepByStep: [
    { step: 1, text: 'We know: Profit = Total Earnings − Total Cost. So Total Cost = Total Earnings − Profit.', latex: '\\text{Total Cost} = 175 - 24 = 151' },
    { step: 2, text: 'Let the number of tea packets be x. Each costs ₹12. She also spent ₹35 on sugar and ₹20 on milk. So we can write an equation for her total cost.', latex: '12x + 35 + 20 = 151' },
    { step: 3, text: 'Combine the constant costs (sugar + milk).', latex: '12x + 55 = 151' },
    { step: 4, text: 'Subtract 55 from both sides to isolate the term with x.', latex: '12x = 151 - 55 = 96' },
    { step: 5, text: 'Divide both sides by 12 to find x.', latex: 'x = \\frac{96}{12} = 8' },
    { step: 6, text: "Riya bought 8 packets of tea leaves! Let's verify: Cost = 12 × 8 + 35 + 20 = 96 + 55 = ₹151. Profit = 175 − 151 = ₹24." },
  ],
  misconceptionA: 'Profit is earnings minus all costs. Find the total she spent first, then the tea leaves part, and divide by ₹12.',
  misconceptionB: 'Correct! Properly found Total Cost = 175 − 24 = 151, then solved 12x + 55 = 151 to get x = 8.',
  misconceptionC: 'Forgot to subtract the profit — used ₹175 as the total cost directly. Solved 12x + 55 = 175, giving 12x = 120, so x = 10.',
  misconceptionD: 'Added the profit to earnings instead of subtracting it (thought total cost = 175 + 24 = 199). Solved 12x + 55 = 199, giving 12x = 144, so x = 12.',
  source: 'ai_generated',
};

const STATES = ['fresh', 'right', 'miss', 'secondGo', 'shown', 'easy', 'challenge', 'challengeRight', 'campMoved', 'campCalm'] as const;
type StoryState = (typeof STATES)[number];

const TOPIC = 'gr5_equations';
const CHILD = 'story-child';
const EARLIER = [true, false, true];

interface QuestionState {
  question: Question;
  /** The first (graded) pick; null before answering. */
  first: AnswerKey | null;
  firstRight: boolean;
  retry: RetryState;
  /** The second go's pick. */
  retryPick: AnswerKey | null;
  level: PracticeLevel | null;
  xp: number;
}

function questionState(state: StoryState): QuestionState {
  const base = { first: null, firstRight: false, retry: 'none' as RetryState, retryPick: null, level: null, xp: 30 };
  switch (state) {
    case 'right': return { ...base, question: MEDIUM, first: 'D', firstRight: true, xp: 40 };
    case 'miss': return { ...base, question: MEDIUM, first: 'B', retry: 'open' };
    case 'secondGo': return { ...base, question: MEDIUM, first: 'B', retry: 'right', retryPick: 'D' };
    case 'shown': return { ...base, question: MEDIUM, first: 'B', retry: 'skipped' };
    case 'easy': return { ...base, question: EASY, level: 'easy' };
    case 'challenge': return { ...base, question: HARD };
    case 'challengeRight': return { ...base, question: HARD, first: 'B', firstRight: true, xp: 40 };
    default: return { ...base, question: MEDIUM };
  }
}

const noop = () => {};

function QuestionStory({ state, notebook }: { state: StoryState; notebook: boolean }) {
  const D = notebook ? NOTEBOOK_DRESS : QUEST_DRESS;
  const s = questionState(state);
  const answered = s.first !== null;
  const retryOpen = answered && s.retry === 'open';
  const revealed = answered && !retryOpen;
  const [hintLevel, setHintLevel] = useState(retryOpen ? 1 : 0);
  const view = resultView(s.firstRight, s.retry, { lesson: false, steps: true });
  const results = answered ? [...EARLIER, s.firstRight] : EARLIER;

  const quest: QuestInfo = {
    results,
    index: EARLIER.length,
    total: 10,
    answered,
    settled: revealed,
    firstRight: s.firstRight,
    firstPick: s.first,
    reviewing: false,
    challenge: s.question.difficulty === 'Hard',
    level: s.level,
    chapterName: s.level ? undefined : 'Simple equations',
    topic: TOPIC,
    childInitial: 'A',
    xp: s.xp,
    onLadder: false,
  };

  return (
    <>
      <D.SessionTop
        bar={{
          onBack: noop,
          topic: TOPIC,
          title: 'Equations',
          subtitle: 'Grade 5',
          chapterName: quest.chapterName,
          levelName: s.level ? 'Easy' : undefined,
          level: s.level,
          onPickLevel: noop,
          progress: <span className="text-caption font-extrabold text-ink-muted">Question 4 of 10</span>,
        }}
        xp={s.xp}
        voice={null}
        quest={quest}
      />
      <Stage
        className={PRACTICE_STAGE_CLS}
        stage={
          <div className="grid gap-4">
            <D.Board quest={quest}>
              <QuestionCard
                stage
                question={s.question}
                answered={revealed}
                selected={s.retryPick ?? s.first}
                markedKey={retryOpen && s.first ? s.first : undefined}
                hideTopicChip
                optionsAs={D.AnswerOptions}
                chipsAs={D.QuestionChips}
                onAnswer={noop}
                figureSlot={retryOpen ? (
                  <D.RetryMoment question={s.question} line={view.line} firstPick={s.first} onShowMe={noop} />
                ) : undefined}
                footerSlot={revealed ? (
                  <D.ResultMoment
                    view={view}
                    question={s.question}
                    firstPick={s.first}
                    praise="You got it! 🎯"
                    streak={s.firstRight ? 1 : 0}
                    xpEarned={s.firstRight ? 10 : 0}
                    onWatchSolution={noop}
                    onTrySimilar={noop}
                    canTrySimilar
                    onAskSparky={noop}
                    hintLevel={hintLevel}
                    onHintLevelUp={setHintLevel}
                    showCoach={false}
                  />
                ) : undefined}
              />
            </D.Board>
          </div>
        }
        footer={
          <ActionBar aria-label="Question actions">
            {revealed ? (
              <ResultActions view={view} onNext={noop} onLesson={noop} />
            ) : (
              <D.AnswerTools showHint={!answered && hintLevel === 0} onHint={() => setHintLevel(1)} onWork={noop} askSparky={null} quest={quest} />
            )}
          </ActionBar>
        }
        side={
          <SidePane
            stick={revealed}
            sparky={<D.Companion mood={answered ? 'happy' : 'thinking'} caption={s.firstRight ? 'Yes! You kept both sides balanced.' : ''} onAskSparky={noop} quest={quest} />}
            pane={
              <WorkPaneDock stick={revealed}>
                <WorkPane
                  key={s.question.id}
                  question={s.question}
                  stage={revealed ? 'answered' : 'answering'}
                  mode="practice"
                  hintLevel={hintLevel}
                  onHintLevelUp={setHintLevel}
                />
              </WorkPaneDock>
            }
          />
        }
      />
    </>
  );
}

/** Camp's two reads, answered on this page only, and the device note camp compares with. */
function useCampSample(moved: boolean) {
  useLayoutEffect(() => {
    // Runs before camp's own effects (a parent's layout effect precedes a child's passive effect).
    try {
      window.localStorage.setItem(bandNoteKey(CHILD, TOPIC), moved ? 'getting_there' : 'strong');
    } catch {
      /* storage unavailable: camp shows the calm line */
    }
    const real = window.fetch;
    const sample = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.startsWith('/api/dashboard')) return sample({ topics: [], nodeTopics: [{ id: TOPIC, attempted: 24, mastery: 0.8 }] });
      if (url.startsWith('/api/recommendations')) return sample({ actions: [] });
      return real(input, init);
    };
    return () => { window.fetch = real; };
  }, [moved]);
}

function CampStory({ moved, notebook }: { moved: boolean; notebook: boolean }) {
  useCampSample(moved);
  const D = notebook ? NOTEBOOK_DRESS : QUEST_DRESS;
  const picks: Array<[boolean, AnswerKey]> = [[true, 'A'], [false, 'B'], [true, 'D'], [true, 'A'], [false, 'C'], [true, 'B'], [true, 'D'], [true, 'A'], [false, 'B'], [true, 'C']];
  const results: QuestionResult[] = picks.map(([right, key], i) => ({
    questionId: `story_${i}`,
    questionText: 'Sample',
    wasCorrect: right,
    selectedAnswer: key,
    correctAnswer: right ? key : 'A',
  }));
  return (
    <D.SessionEnd
      key={moved ? 'moved' : 'calm'}
      results={results}
      totalXp={70}
      topicName="Equations"
      onPractiseAgain={noop}
      topicId={TOPIC}
      chapterName="Simple equations"
      anotherChapterHref="/dev/adventure-quest"
      levelName="Medium"
      level="medium"
      levelOffers={[{ level: 'hard', label: 'Try Hard next' }, { level: null, label: 'Back to Mixed' }]}
      onPickLevel={noop}
      shareData={{ studentId: CHILD, studentName: 'Aarav', topicName: 'Equations', topicEmoji: '' }}
    />
  );
}

function Story() {
  const params = useSearchParams();
  const raw = params.get('state') ?? 'fresh';
  const state: StoryState = (STATES as readonly string[]).indexOf(raw) >= 0 ? (raw as StoryState) : 'fresh';
  const notebook = params.get('dress') === 'notebook';
  const look = params.get('look') === 'notebook' ? 'notebook' : 'world';
  const camp = state === 'campMoved' || state === 'campCalm';

  return (
    <div data-look={look} className="min-h-screen bg-canvas">
      <nav aria-label="Story states" className="px-4 pt-3 flex flex-wrap gap-2">
        {STATES.map((st) => (
          <Link
            key={st}
            href={`/dev/adventure-quest?state=${st}${notebook ? '&dress=notebook' : ''}${look === 'notebook' ? '&look=notebook' : ''}`}
            className={`min-h-[48px] inline-flex items-center rounded-full border-2 px-3 text-label font-bold ${st === state ? 'bg-ink text-card border-line-strong' : 'bg-card text-ink border-line'}`}
          >
            {st}
          </Link>
        ))}
      </nav>
      {camp ? (
        <CampStory key={state} moved={state === 'campMoved'} notebook={notebook} />
      ) : (
        <WidePage className="px-4 pt-4 pb-[calc(24px_+_var(--shell-bottom,0px))] tab:px-0 tab:pt-7 tab:pb-10">
          <div className="mx-auto w-full max-w-[1320px]">
            <QuestionStory key={state} state={state} notebook={notebook} />
          </div>
        </WidePage>
      )}
    </div>
  );
}

export default function AdventureQuestStoryPage() {
  return (
    <Suspense fallback={null}>
      <Story />
    </Suspense>
  );
}
