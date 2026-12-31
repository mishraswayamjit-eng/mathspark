'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import QuestionCard from '@/components/QuestionCard';
import HintSystem from '@/components/HintSystem';
import StepByStep from '@/components/StepByStep';
import Button from '@/components/ui/Button';
import Stage from '@/components/ui/Stage';
import ActionBar from '@/components/ui/ActionBar';
import { WidePage } from '@/components/ui/PageColumn';
import WorkPane from '@/components/figures/WorkPane';
import TopicLadder from '@/components/practice/TopicLadder';
import {
  LessonProgressBar, RetryNudge, ResultPanel, ResultActions, HintNote,
  SessionEndScreen, ReviewIntroScreen, LessonIntro,
} from '@/components/practice';
import { SessionTopBar, SparkySays, XpChip, SidePane, WorkPaneDock, PRACTICE_STAGE_CLS } from '@/components/practice/SessionChrome';
import { XpFloat } from '@/components/practice/ProgressUI';
import { resultView, type RetryState } from '@/components/practice/helpLadder';
import type { AnswerKey, Question } from '@/types';
import type { LadderInfo } from '@/lib/practice/ladderTypes';

/**
 * Developer story for the practice screens (Notebook look, practice.html):
 * the session's stage, top bar, side pane and ActionBar with fixed sample
 * questions in every state, plus the hint system, the steps, the result
 * panels and the full-screen moments. No database, no sign-in, nothing is
 * posted. Pick a state with ?state=… (open, hint, retry, right, shown, missed,
 * katex, long, ladder, review, parts, intro, reviewIntro, end, retryRight: the
 * second go was right, streak: a right answer five in a row with the +XP chip,
 * endCapped: the end screen on a day the XP cap was reached, endChapterDone: a picked
 * chapter whose questions have all been seen). This page is
 * not the session: the session's own handlers are not here, only its parts.
 */

const FRACTIONS: Question = {
  id: 'story_frac_1',
  topicId: 'ch07-08',
  subTopic: 'Equal fractions',
  difficulty: 'Medium',
  questionText: 'Which fraction is equal to 3/4?',
  questionLatex: '',
  option1: '6/8',
  option2: '4/5',
  option3: '9/16',
  option4: '3/8',
  correctAnswer: 'A',
  hint1: 'Look at the bar. If you cut every piece in half, how many pieces are there now, and how many are shaded?',
  hint2: 'Multiply the top and the bottom by the same number.',
  hint3: 'For example, 1/2 = 2/4 because 1 × 2 = 2 and 2 × 2 = 4.',
  stepByStep: [
    { step: 1, text: 'Multiply the top and the bottom by the same number.', latex: '\\frac{3}{4} = \\frac{3 \\times 2}{4 \\times 2} = \\frac{6}{8}' },
    { step: 2, text: 'Cut each quarter in half. The shaded part stays exactly the same size.' },
  ],
  misconceptionA: '',
  misconceptionB: '',
  misconceptionC: 'In 9/16 the top was multiplied by 3 and the bottom by 4. An equal fraction needs the same number for both.',
  misconceptionD: '',
  source: 'hand_crafted',
};

const KATEX: Question = {
  ...FRACTIONS,
  id: 'story_katex_1',
  topicId: 'ch14',
  subTopic: 'Equations',
  questionText: '\\text{Solve: } 3x + 7 = 22, \\; x = \\, ?',
  option1: '\\frac{29}{3}',
  option2: '5',
  option3: '15',
  option4: '\\frac{15}{7}',
  correctAnswer: 'B',
  hint1: 'Take 7 away from both sides first.',
  hint2: '3x = 15. Now divide both sides by 3.',
  hint3: 'For example, 2x + 1 = 9 gives 2x = 8, so x = 4.',
  stepByStep: [
    { step: 1, text: 'Take 7 from both sides.', latex: '3x = 22 - 7 = 15' },
    { step: 2, text: 'Divide both sides by 3.', latex: 'x = \\frac{15}{3} = 5' },
  ],
};

const LONG: Question = {
  ...FRACTIONS,
  id: 'story_long_1',
  topicId: 'grade5',
  subTopic: 'Profit and loss',
  difficulty: 'Hard',
  questionText:
    'A shopkeeper marks a school bag at ₹800. In the festival sale he first gives a discount of 10% and then adds a packing charge of ₹20 on the new price. Riya says the bag now costs less than ₹750. Is she right, and why?',
  option1: 'Yes, because 10% of ₹800 is ₹80, so the bag costs ₹720 and then ₹740 with packing',
  option2: 'No, because the packing charge makes the bag cost more than it did before the sale',
  option3: 'Yes, because a discount always makes the final price less than ₹750 whatever is added',
  option4: 'No, because 10% of ₹800 is ₹8, so the bag costs ₹792 and then ₹812 with packing',
  correctAnswer: 'A',
  misconceptionD: 'Ten per cent of 800 is 80, not 8: move the decimal point one place, not two.',
};

/** Short equations as answers ("equation"): never broken inside; one to a row on a phone. */
const EQUATION: Question = {
  ...FRACTIONS,
  id: 'story-equation',
  topicId: 'gr5_equations',
  subTopic: 'Equations',
  questionText: 'Riya adds 5x to both sides of 8 = 3x + 18 - 5x. Which equation does she get?',
  option1: '8+5x=3x+18',
  option2: '8=8x+18',
  option3: '8-5x=3x+18',
  option4: '13x=3x+18',
  correctAnswer: 'A',
};

const LADDER: LadderInfo = {
  topicLabel: 'Equations',
  current: 1,
  got: 2,
  needed: 5,
  complete: false,
  steps: [
    { id: 'warmup', label: 'Warm-up', done: true },
    { id: 'build', label: 'Build', done: false },
    // As the server sends it for a topic with no Hard questions: marked done so the ladder skips it,
    // but it must not show a tick before the child gets there.
    { id: 'challenge', label: 'Challenge', done: true },
    { id: 'exam', label: 'IPM exam', done: false },
  ],
};

type StoryState =
  | 'open' | 'hint' | 'retry' | 'right' | 'shown' | 'missed' | 'katex' | 'long' | 'ladder'
  | 'review' | 'parts' | 'intro' | 'reviewIntro' | 'end' | 'endCapped' | 'endChapterDone'
  | 'retryRight' | 'streak' | 'equation';

const STATES: StoryState[] = [
  'open', 'hint', 'retry', 'right', 'shown', 'missed', 'katex', 'long', 'ladder',
  'review', 'parts', 'intro', 'reviewIntro', 'end', 'endCapped', 'endChapterDone',
  'retryRight', 'streak', 'equation',
];

export default function PracticeStoryPage() {
  return (
    <Suspense fallback={null}>
      <Story />
    </Suspense>
  );
}

function Story() {
  const params = useSearchParams();
  const asked = (params.get('state') ?? 'open') as StoryState;
  const state: StoryState = STATES.indexOf(asked) >= 0 ? asked : 'open';

  if (state === 'intro') {
    return <LessonIntro topicName="Equal fractions" topic="gr5_fractions" questionCount={10} onStart={() => {}} onConfidence={() => {}} />;
  }
  if (state === 'reviewIntro') {
    return <ReviewIntroScreen count={3} onStart={() => {}} />;
  }
  if (state === 'end' || state === 'endCapped' || state === 'endChapterDone') {
    const capped = state === 'endCapped';
    const chapterDone = state === 'endChapterDone';
    return (
      <SessionEndScreen
        results={[
          { questionId: 'a', questionText: '', wasCorrect: true, selectedAnswer: 'A', correctAnswer: 'A' },
          { questionId: 'b', questionText: '', wasCorrect: true, selectedAnswer: 'B', correctAnswer: 'B' },
          { questionId: 'c', questionText: '', wasCorrect: false, selectedAnswer: 'C', correctAnswer: 'A' },
          { questionId: 'd', questionText: '', wasCorrect: true, selectedAnswer: 'D', correctAnswer: 'D' },
        ]}
        totalXp={capped ? 0 : 60}
        xpCapped={capped}
        topicName="Fractions"
        topicId="gr5_fractions"
        onPractiseAgain={() => {}}
        chapterName={chapterDone ? 'Fraction word problems' : undefined}
        chapterAllSeen={chapterDone}
        anotherChapterHref={chapterDone ? '/topic/gr5_fractions#pick-a-chapter' : undefined}
        shareData={{ studentId: 'story', studentName: 'Aanya', topicName: 'Fractions', parentEmail: '' }}
      />
    );
  }
  if (state === 'parts') return <Parts />;
  return <SessionStory state={state} />;
}

/** One question screen, laid out exactly as the session lays it out. */
function SessionStory({ state }: { state: StoryState }) {
  const question = state === 'katex' ? KATEX : state === 'long' ? LONG : state === 'equation' ? EQUATION : FRACTIONS;
  const wrongKey: AnswerKey = question.correctAnswer === 'C' ? 'D' : 'C';
  const praised = state === 'right' || state === 'streak';
  const miss = state === 'retry' || state === 'shown' || state === 'missed' || state === 'long' || state === 'retryRight';
  const firstPick: AnswerKey | null =
    praised || state === 'review' ? question.correctAnswer : miss ? (state === 'long' ? 'D' : wrongKey) : null;
  // The second go, as the session passes it to the card (selected = retryPick ?? selected).
  const retryPick: AnswerKey | null = state === 'retryRight' ? question.correctAnswer : null;
  const retry: RetryState =
    state === 'retry' ? 'open' : state === 'shown' ? 'skipped' : state === 'missed' || state === 'long' ? 'missed' : state === 'retryRight' ? 'right' : 'none';
  const answeredAtAll = firstPick !== null;
  const retryOpen = retry === 'open';
  const revealed = answeredAtAll && !retryOpen;
  const lastCorrect = praised || state === 'review';
  const [hintLevel, setHintLevel] = useState(state === 'hint' ? 1 : miss ? 1 : 0);
  const [paneLesson, setPaneLesson] = useState(false);
  const view = resultView(lastCorrect, retry, { lesson: state === 'shown', steps: question.stepByStep.length > 0 });
  const reviewing = state === 'review';

  const progress = reviewing ? (
    <p className="min-w-0 truncate text-label font-extrabold text-ink">Review question 1 of 3</p>
  ) : state === 'ladder' ? (
    <div className="min-w-0 flex items-center gap-3"><TopicLadder ladder={LADDER} variant="compact" /></div>
  ) : (
    <div className="min-w-0">
      <LessonProgressBar compact total={10} currentIdx={3} results={[]} />
      <p className="mt-1 whitespace-nowrap text-caption font-extrabold text-ink-muted">Question 4 of 10</p>
    </div>
  );

  const caption =
    praised ? 'Lovely working. Two more like this and Fractions stays Strong.'
      : retryOpen ? 'Almost! Have one more go. I can give you a bigger hint whenever you like.'
        : '';

  return (
    <WidePage className="px-4 pt-4 pb-[calc(24px_+_var(--shell-bottom,0px))] tab:px-0 tab:pt-7 tab:pb-10">
      <div className="mx-auto w-full max-w-[1320px]">
        <p className="mb-3 text-caption font-bold text-ink-muted">Story: {state}</p>
        {state === 'streak' && <XpFloat amount={20} />}
        <SessionTopBar
          onBack={() => {}}
          topic={state === 'ladder' ? 'gr5_equations' : question.topicId}
          title={state === 'ladder' ? 'Equations' : 'Equal fractions'}
          subtitle={state === 'ladder' ? 'Grade 5' : undefined}
          progress={progress}
          right={<XpChip xp={praised ? 40 : 30} />}
        />
        <Stage
          className={PRACTICE_STAGE_CLS}
          stage={
            <QuestionCard
              stage
              question={question}
              answered={revealed}
              selected={retryPick ?? firstPick}
              markedKey={retryOpen && firstPick ? firstPick : undefined}
              hideTopicChip={state === 'ladder'}
              onAnswer={() => {}}
              figureSlot={retryOpen ? (
                <RetryNudge question={question} line={view.line} firstPick={firstPick} onShowMe={() => {}} />
              ) : undefined}
              footerSlot={
                (!answeredAtAll && hintLevel > 0) || revealed ? (
                  <>
                    {!answeredAtAll && hintLevel > 0 && (
                      <div className="tab:hidden"><HintNote text={question.hint1} /></div>
                    )}
                    {revealed && (
                      <ResultPanel
                        view={view}
                        question={question}
                        firstPick={firstPick}
                        praise="You got it! 🎯"
                        streak={state === 'streak' ? 5 : 4}
                        xpEarned={reviewing ? 10 : 20}
                        onWatchSolution={() => {}}
                        onTrySimilar={() => {}}
                        canTrySimilar
                        onAskSparky={() => {}}
                        hintLevel={hintLevel}
                        onHintLevelUp={setHintLevel}
                        showCoach={false}
                      />
                    )}
                  </>
                ) : undefined
              }
            />
          }
          footer={
            <ActionBar aria-label="Question actions">
              {revealed ? (
                <ResultActions view={view} onNext={() => {}} onLesson={() => {}} />
              ) : (
                <>
                  {!answeredAtAll && hintLevel === 0 && (
                    <Button variant="reward" icon="hint" className="flex-none w-14 px-0 tab:hidden" onClick={() => setHintLevel(1)}>
                      <span className="sr-only">Need a hint?</span>
                    </Button>
                  )}
                  <Button variant="secondary" icon="pencil-pad" className="flex-1 tab:hidden" onClick={() => {}}>
                    Working space
                  </Button>
                </>
              )}
            </ActionBar>
          }
          side={
            <SidePane
              stick={revealed}
              sparky={
                <>
                  <SparkySays mood={praised ? 'happy' : 'thinking'} caption={caption} />
                  <Button variant="secondary" full icon="chat" onClick={() => {}}>Ask Sparky</Button>
                </>
              }
              pane={
                <WorkPaneDock stick={revealed} wide={paneLesson}>
                  <WorkPane
                    key={question.id}
                    question={question}
                    stage={revealed ? 'answered' : 'answering'}
                    mode="practice"
                    hintLevel={hintLevel}
                    onHintLevelUp={setHintLevel}
                    onLessonChange={setPaneLesson}
                  />
                </WorkPaneDock>
              }
            />
          }
        />
      </div>
    </WidePage>
  );
}

/** The parts on their own: hints at each level, the steps, the notes. */
function Parts() {
  return (
    <WidePage className="px-4 pt-4 pb-[calc(40px_+_var(--shell-bottom,0px))] tab:px-0 tab:pt-7 tab:pb-10">
      <div className="mx-auto w-full max-w-[1100px] grid gap-6 tab:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] tab:items-start">
        <div className="grid gap-4">
          <h1 className="font-display text-heading text-ink">Hints</h1>
          <HintSystem hint1={FRACTIONS.hint1} hint2={FRACTIONS.hint2} hint3={FRACTIONS.hint3} level={1} onLevelUp={() => {}} />
          <HintSystem hint1={FRACTIONS.hint1} hint2={FRACTIONS.hint2} hint3={FRACTIONS.hint3} level={2} onLevelUp={() => {}} />
          <HintSystem hint1={KATEX.hint1} hint2={KATEX.hint2} hint3={KATEX.hint3} level={3} onLevelUp={() => {}} />
          <HintNote text={FRACTIONS.hint1} />
        </div>
        <div className="grid gap-4">
          <h2 className="font-display text-heading text-ink">Steps</h2>
          <StepByStep steps={FRACTIONS.stepByStep} />
          <StepByStep steps={KATEX.stepByStep} />
          <h2 className="font-display text-heading text-ink">Default question card</h2>
          <QuestionCard question={FRACTIONS} answered selected="C" onAnswer={() => {}} />
        </div>
      </div>
    </WidePage>
  );
}
