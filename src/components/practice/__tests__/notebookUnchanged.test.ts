import { describe, expect, it, vi } from 'vitest';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { AnswerKey, Question } from '@/types';

// Notebook must not change by a pixel when the Adventure quest dress arrives
// (design/adventure/ADVENTURE-2-PLAN.md, section 3). These snapshots were written
// from the practice parts BEFORE the dress registry (src/lib/look/dress.ts) and the
// QuestionCard/ResultPanel slots were added; the parts must still draw exactly the
// same markup with the props the practice screen has always passed. If one fails,
// the Notebook screen changed: undo the change, do not update the snapshot.

Object.assign(globalThis, { React });

vi.mock('next/navigation', () => ({
  usePathname: () => '/practice/grade5',
  useRouter: () => ({ push() {}, replace() {}, prefetch() {} }),
}));

import QuestionCard from '@/components/QuestionCard';
import { RetryNudge, ResultPanel, ResultActions, HintNote } from '../ResultPanels';
import { SessionTopBar, XpChip, SparkySays } from '../SessionChrome';
import { resultView, type RetryState } from '../helpLadder';

const Q: Question = {
  id: 'nb_q1',
  topicId: 'grade5',
  subTopic: 'Grade 5 — Equations',
  difficulty: 'Medium',
  questionText: 'Arjun bought 3 packets at ₹x each and spent ₹14 on sweets. He paid ₹50 in all. What is x?',
  questionLatex: '',
  option1: '10',
  option2: '14',
  option3: '18',
  option4: '12',
  correctAnswer: 'D',
  hint1: 'Write an equation: what adds up to ₹50?',
  hint2: 'The equation is 3x + 14 = 50.',
  hint3: 'If 2x + 10 = 30, then 2x = 20 and x = 10.',
  stepByStep: [
    { step: 1, text: 'Write the equation.', latex: '3x + 14 = 50' },
    { step: 2, text: 'Take 14 from both sides.', latex: '3x = 36' },
    { step: 3, text: 'Divide both sides by 3.', latex: 'x = 12' },
  ],
  misconceptionA: 'Divided 50 by 3 first.',
  misconceptionB: '',
  misconceptionC: '',
  misconceptionD: '',
  source: 'ai_generated',
} as unknown as Question;

const LONG: Question = {
  ...Q,
  id: 'nb_q2',
  difficulty: 'Hard',
  option1: 'Yes, because 10% of ₹800 is ₹80, so the bag costs ₹720',
  option2: 'No, because the packing charge makes it cost more',
  option3: 'Yes, because a discount always makes it cheaper',
  option4: 'No, because 10% of ₹800 is ₹8',
  correctAnswer: 'A',
} as Question;

const noop = () => {};

function card(props: Partial<React.ComponentProps<typeof QuestionCard>> & { question: Question }): string {
  return renderToStaticMarkup(
    createElement(QuestionCard, {
      answered: false,
      selected: null,
      onAnswer: noop,
      ...props,
    }),
  );
}

describe('Notebook practice parts draw exactly what they drew before the quest dress', () => {
  it('QuestionCard on the stage: open, marked first pick, answered right, answered not right', () => {
    expect(card({ question: Q, stage: true, hideTopicChip: true })).toMatchSnapshot();
    expect(card({ question: Q, stage: true, hideTopicChip: true, markedKey: 'A' })).toMatchSnapshot();
    expect(card({ question: Q, stage: true, answered: true, selected: 'D' as AnswerKey })).toMatchSnapshot();
    expect(card({ question: Q, stage: true, answered: true, selected: 'B' as AnswerKey, footerSlot: 'after' })).toMatchSnapshot();
    expect(card({ question: LONG, stage: true, figureSlot: 'figure' })).toMatchSnapshot();
  });

  it('QuestionCard off the stage (daily challenge, tests)', () => {
    expect(card({ question: Q })).toMatchSnapshot();
    expect(card({ question: LONG, answered: true, selected: 'C' as AnswerKey })).toMatchSnapshot();
  });

  it('RetryNudge and HintNote', () => {
    expect(
      renderToStaticMarkup(createElement(RetryNudge, { question: Q, line: resultView(false, 'open', { lesson: true, steps: true }).line, firstPick: 'A', onShowMe: noop })),
    ).toMatchSnapshot();
    expect(renderToStaticMarkup(createElement(HintNote, { text: Q.hint1 }))).toMatchSnapshot();
  });

  it('ResultPanel and ResultActions at every stage', () => {
    const cases: Array<[boolean, RetryState]> = [
      [true, 'none'],
      [false, 'right'],
      [false, 'missed'],
      [false, 'skipped'],
      [false, 'none'],
    ];
    for (const [first, retry] of cases) {
      const view = resultView(first, retry, { lesson: true, steps: true });
      expect(
        renderToStaticMarkup(
          createElement(ResultPanel, {
            view,
            question: Q,
            firstPick: first ? 'D' : 'A',
            praise: 'Great job! ⭐',
            streak: 3,
            xpEarned: 20,
            onWatchSolution: noop,
            onTrySimilar: noop,
            canTrySimilar: true,
            onAskSparky: noop,
            hintLevel: 1,
            onHintLevelUp: noop,
            showCoach: false,
          }),
        ),
      ).toMatchSnapshot();
      expect(renderToStaticMarkup(createElement(ResultActions, { view, onNext: noop, onLesson: noop }))).toMatchSnapshot();
    }
  });

  it('the session top bar, XP chip and Sparky says', () => {
    expect(
      renderToStaticMarkup(
        createElement(SessionTopBar, {
          onBack: noop,
          topic: 'gr5_equations',
          title: 'Equations',
          subtitle: 'Grade 5',
          chapterName: 'Solving simple equations',
          level: 'medium',
          onPickLevel: noop,
          progress: 'progress',
          help: 'help',
          right: createElement(React.Fragment, null, createElement(XpChip, { xp: 40 }), 'voice'),
        }),
      ),
    ).toMatchSnapshot();
    expect(renderToStaticMarkup(createElement(SparkySays, { mood: 'thinking', caption: '' }))).toMatchSnapshot();
    expect(renderToStaticMarkup(createElement(SparkySays, { mood: 'happy', caption: 'Nice one!' }))).toMatchSnapshot();
  });
});
