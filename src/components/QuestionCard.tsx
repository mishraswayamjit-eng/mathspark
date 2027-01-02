'use client';

import React, { lazy, Suspense } from 'react';
import KatexRenderer from './KatexRenderer';
import QuestionDiagram from './diagrams/QuestionDiagram';
import ReadAloudButton from './ReadAloudButton';
import { questionToSpeech } from '@/lib/speech/mathToSpeech';
import { narrationAudioSrc } from '@/hooks/useReadAloud';
import { registerVoiceSignatures } from '@/lib/speech/serverVoice';
import { tidyQuestionText, questionTextSize, topicChipLabel, type QuestionTextSize } from '@/lib/questionDisplay';
import { topicClasses } from '@/data/topicColors';
import Icon from './ui/Icon';
import Stamp from './ui/Stamp';
import { optionLayout, bigOptionsGridCls } from './practice/optionLayout';
import type { AnswerKey, Difficulty, Question } from '@/types';

// Lazy-load interactive components (only loaded when needed)
const TapToColorQuestion = lazy(() => import('./interactive/TapToColorQuestion'));
const DragToSortQuestion = lazy(() => import('./interactive/DragToSortQuestion'));
const ChartTapQuestion = lazy(() => import('./interactive/ChartTapQuestion'));
const TileBuildQuestion = lazy(() => import('./interactive/TileBuildQuestion'));
const NumberLineQuestion = lazy(() => import('./interactive/NumberLineQuestion'));

// ── Message banks ─────────────────────────────────────────────────────────────

const CORRECT_MESSAGES = [
  'Great job! ⭐',
  'You got it! 🎯',
  'Excellent thinking! 🧠',
  'Well done! 🌟',
  'Awesome! 🎉',
];

const WRONG_MESSAGES = [
  "Not quite — let's think about this together!",
  "Almost! Here's a hint.",
  "Good try! Let's look at it another way.",
];

export function randomCorrect() {
  return CORRECT_MESSAGES[Math.floor(Math.random() * CORRECT_MESSAGES.length)];
}
export function randomWrong() {
  return WRONG_MESSAGES[Math.floor(Math.random() * WRONG_MESSAGES.length)];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Returns true if a string contains LaTeX markup (backslash commands). */
function hasLatex(text: string): boolean {
  return text.includes('\\');
}

/**
 * How many of the three level dots are filled. Difficulty is shown in ink, not
 * in green or red: those two colours only ever mean "correct" and "not quite".
 */
function difficultyLevel(d: Difficulty): number {
  if (d === 'Easy') return 1;
  if (d === 'Hard') return 3;
  return 2; // Medium
}

const LEVEL_DOTS = [1, 2, 3];

/**
 * Question text scales with how much there is to read: a one-liner is set
 * large, a long word problem a step smaller with more room between lines.
 * On the practice stage (`stage`) each size steps up again on a tablet and a
 * laptop, where there is room for the maths to be the biggest thing on screen.
 */
const QUESTION_TEXT_CLS: Record<QuestionTextSize, string> = {
  short: 'text-heading leading-[1.35]',
  medium: 'text-question leading-normal',
  long: 'text-body leading-[1.6]',
};
const STAGE_TEXT_CLS: Record<QuestionTextSize, string> = {
  short: 'text-heading leading-[1.35] tab:text-display lap:text-stage',
  medium: 'text-question leading-normal tab:text-heading lap:text-display',
  long: 'text-body leading-[1.6] tab:text-question lap:text-heading',
};

// ── Component ─────────────────────────────────────────────────────────────────

export const LABELS: AnswerKey[] = ['A', 'B', 'C', 'D'];

interface QuestionCardProps {
  question: Question;
  answered: boolean;
  selected: AnswerKey | null;
  onAnswer: (key: AnswerKey, isCorrect: boolean) => void;
  onInteractiveAnswer?: (answer: string, isCorrect: boolean) => void;
  /** Shown between the question and the options, e.g. the question's figure. */
  figureSlot?: React.ReactNode;
  /**
   * Leave the topic chip out of the card, for a screen whose header already
   * names the topic. Default false: the chip shows.
   */
  hideTopicChip?: boolean;
  /**
   * Draws the "first pick" look on this option while the question is still open:
   * dashed, in the soft "not quite" colour, marked "Not this one" and not
   * tappable. For a second go, where the option chosen first is marked gently
   * and the others stay open. Ignored once `answered`.
   */
  markedKey?: AnswerKey;
  /**
   * The practice stage (practice.html): the question, its options and
   * `footerSlot` share ONE emphasised card, and the question and short options
   * are set larger on a tablet and a laptop. Default false: the question sits
   * in its own card with the options under it, at the usual sizes.
   */
  stage?: boolean;
  /** Shown under the options (inside the card on the stage): feedback, a hint, the result. */
  footerSlot?: React.ReactNode;
  /**
   * Draws the four options of a multiple-choice question. Default: the options below
   * (McqOptions). The practice screen passes the part its dress registry picks
   * (src/lib/look/dress.ts); every other screen keeps the default. Tap, drag and build
   * questions always draw their own controls.
   */
  optionsAs?: React.ComponentType<AnswerOptionsProps>;
  /** Draws the chips above the question (topic, difficulty). Default: QuestionChips. */
  chipsAs?: React.ComponentType<QuestionChipsProps>;
}

/** The props of a part that draws a question's four options (QuestionCard's `optionsAs`). */
export interface AnswerOptionsProps {
  question: Question;
  answered: boolean;
  selected: AnswerKey | null;
  markedKey?: AnswerKey;
  stage: boolean;
  onAnswer: (key: AnswerKey, isCorrect: boolean) => void;
}

/** The props of a part that draws the chips above a question (QuestionCard's `chipsAs`). */
export interface QuestionChipsProps {
  question: Question;
  hideTopicChip?: boolean;
}

/** The four options of a question, as A to D. */
function optionsOf(question: Question): Array<{ key: AnswerKey; text: string }> {
  return [
    { key: 'A', text: question.option1 },
    { key: 'B', text: question.option2 },
    { key: 'C', text: question.option3 },
    { key: 'D', text: question.option4 },
  ];
}

/** Topic first, then difficulty: the chips above a question. */
export function QuestionChips({ question, hideTopicChip }: QuestionChipsProps) {
  const level = difficultyLevel(question.difficulty);
  const topicLabel = topicChipLabel(question.subTopic);
  const topicCls = topicClasses(question.topicId || '');
  return (
    <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
      {topicLabel && !hideTopicChip && (
        <span
          className={`inline-flex items-center min-w-0 max-w-full rounded-full px-2.5 py-1 text-caption font-extrabold ${topicCls.bgWash} ${topicCls.textDeep}`}
          title={question.subTopic}
        >
          <span className="truncate">{topicLabel}</span>
        </span>
      )}
      <span className="inline-flex items-center gap-1.5 flex-shrink-0 rounded-full bg-soft px-2.5 py-1 text-caption font-extrabold text-ink">
        <span className="flex items-center gap-0.5" aria-hidden="true">
          {LEVEL_DOTS.map((n) => (
            <span key={n} className={`w-1.5 h-1.5 rounded-full ${n <= level ? 'bg-ink' : 'bg-line'}`} />
          ))}
        </span>
        {question.difficulty}
      </span>
    </div>
  );
}

/** The four options of a multiple-choice question, as cards (the default `optionsAs`). */
export function McqOptions({ question, answered, selected, markedKey, stage, onAnswer }: AnswerOptionsProps) {
  const options = optionsOf(question);
  // Short options (numbers, one or two words) sit two to a row; on the stage they
  // are set big in the display face and centred, as in the mock-up. Big ones too
  // long for half a phone stack in one column there (see optionLayout).
  const layout = optionLayout(options.map((o) => o.text));
  const compactOptions = layout !== 'list';
  const bigOptions = stage && compactOptions;

  // ── Style builders ──────────────────────────────────────────────────────────
  // Colour keeps its meaning: green is the right answer, soft red is "not
  // quite" (always with kind words), ink is everything else. Topic colours
  // never appear on an option.

  function badgeCls(key: AnswerKey): string {
    const base =
      'w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-label font-extrabold font-sans transition-colors duration-200';
    if (!answered && key === markedKey) return `${base} bg-card text-retry border-2 border-retry`;
    if (!answered) return `${base} bg-soft text-ink`;
    if (key === question.correctAnswer)
      return `${base} bg-success text-card animate-pop-in`;
    if (key === selected) return `${base} bg-card text-retry border-2 border-retry`;
    return `${base} bg-soft text-ink-muted`;
  }

  function cardCls(key: AnswerKey): string {
    const size = bigOptions
      ? 'min-h-[72px] tab:min-h-[92px] lap:min-h-[104px] px-3 py-2.5 tab:px-4'
      : 'min-h-[56px] px-3.5 py-3';
    const base =
      `relative w-full text-left rounded-card border-2 flex items-center gap-3 ${size} ` +
      'transition-[transform,box-shadow,background-color,border-color] duration-150';
    if (!answered && key === markedKey)
      return `${base} bg-retry-soft border-dashed border-retry text-retry cursor-default`;
    if (!answered)
      return `${base} bg-card border-line-strong text-ink ui-edge ui-press cursor-pointer hover:bg-action-soft`;
    if (key === question.correctAnswer)
      return `${base} bg-success-soft border-success text-success ui-edge [--btn-edge:var(--color-edge-right)]`;
    if (key === selected)
      return `${base} bg-retry-soft border-retry text-retry`;
    return `${base} bg-card border-line text-ink-muted`;
  }

  // A small label on an option's top edge: kind words only.
  function optionTag(key: AnswerKey): React.ReactNode {
    if (answered && key === question.correctAnswer) {
      return (
        <span className="absolute -top-3 right-3 pointer-events-none">
          <Stamp tone="success">Right answer</Stamp>
        </span>
      );
    }
    if ((answered && key === selected) || (!answered && key === markedKey)) {
      return (
        <span className="absolute -top-3 right-3 pointer-events-none">
          <span className="inline-block rounded-full border-2 border-card bg-retry px-2.5 py-0.5 text-caption font-extrabold text-card">
            Not this one
          </span>
        </span>
      );
    }
    return null;
  }

  return (
    <div
      className={`grid ${bigOptions ? bigOptionsGridCls(layout) : compactOptions ? 'gap-3 sm:grid-cols-2' : 'gap-3'} ${
        stage ? 'pt-1' : ''
      }`}
    >
      {options.map(({ key, text }) => (
        <button
          key={key}
          type="button"
          disabled={answered || key === markedKey}
          onClick={() => onAnswer(key, key === question.correctAnswer)}
          className={cardCls(key)}
        >
          {/* Letter badge (a tick on the right answer once answered) */}
          <span className={badgeCls(key)}>
            {answered && key === question.correctAnswer ? <Icon name="check" size={20} /> : key}
          </span>

          {/* Option text — KaTeX if LaTeX markers detected. A big option keeps the
              text centred by padding the right as wide as the letter badge, except
              on the narrowest phones, where that room is needed so a short answer
              such as "400" stays on one line. A big option never breaks inside a
              word or a sum: one too long for half a phone gets a whole row. */}
          <span
            className={
              bigOptions
                ? 'flex-1 min-w-0 text-center pr-0 min-[400px]:pr-9 font-display font-semibold leading-tight text-heading tab:text-display lap:text-stage break-words'
                : `flex-1 min-w-0 text-left font-bold leading-snug [overflow-wrap:anywhere] ${!stage ? 'text-body' : hasLatex(text) ? 'text-question tab:text-heading lap:text-display' : 'text-body tab:text-question'}`
            }
          >
            {hasLatex(text) ? (
              <KatexRenderer latex={text} displayMode={false} />
            ) : (
              text
            )}
          </span>

          {optionTag(key)}
        </button>
      ))}
    </div>
  );
}

const QuestionCard = React.memo(function QuestionCard({
  question,
  answered,
  selected,
  onAnswer,
  onInteractiveAnswer,
  figureSlot,
  hideTopicChip,
  markedKey,
  stage = false,
  footerSlot,
  optionsAs: Options = McqOptions,
  chipsAs: Chips = QuestionChips,
}: QuestionCardProps) {
  // The server's signatures for this question's spoken lines (question, hints,
  // steps), so the voice can play the stored copy of each.
  React.useEffect(() => { registerVoiceSignatures(question.voiceSigs); }, [question.voiceSigs]);

  // Display only: the stored text, the spoken text and the grading are untouched.
  const shownText = tidyQuestionText(question.questionText || '');
  const textCls = (stage ? STAGE_TEXT_CLS : QUESTION_TEXT_CLS)[questionTextSize(shownText)];

  const meta = (
    // Topic first, then difficulty; the read-aloud button at the right
    <div className={`flex items-center gap-2 ${stage ? '' : 'mb-3'}`}>
      <Chips question={question} hideTopicChip={hideTopicChip} />
      <ReadAloudButton
        text={questionToSpeech(question)}
        audioSrc={narrationAudioSrc(question.id, 'question')}
        label="the question"
      />
    </div>
  );

  // Question text (17px at the smallest). KaTeX when LaTeX markers are found;
  // otherwise the wording, tidied for display.
  const questionBody = (
    <>
      <div className={`font-bold text-ink [overflow-wrap:anywhere] ${textCls}`}>
        {hasLatex(question.questionText) ? (
          <KatexRenderer latex={question.questionText} displayMode={false} />
        ) : (
          shownText
        )}
      </div>

      {/* LaTeX expression below text (if present) */}
      {question.questionLatex && (
        <div className={`${stage ? '' : 'mt-3'} overflow-x-auto p-3 bg-soft rounded-note border-l-[6px] border-action`}>
          <KatexRenderer latex={question.questionLatex} displayMode className="block" />
        </div>
      )}

      {/* Diagram (if this question has an associated figure) */}
      {/* The older diagram set is used only where the question has no figure of its own. */}
      {!(question.visual && question.visual.figure) && <QuestionDiagram questionId={question.id} />}
    </>
  );

  // ── Interactive question or MCQ options ──────────────────────────────────
  const answers = question.interactionType && question.interactionData ? (
    <Suspense fallback={<div className="h-40 bg-soft rounded-card animate-pulse" aria-hidden="true" />}>
      {question.interactionType === 'tapToColor' && (
        <TapToColorQuestion
          key={question.id}
          data={question.interactionData as import('@/types').TapToColorData}
          answered={answered}
          onSubmit={(answer, isCorrect) => {
            if (onInteractiveAnswer) onInteractiveAnswer(answer, isCorrect);
            // Map to MCQ callback for compatibility
            onAnswer(isCorrect ? question.correctAnswer : ('A' === question.correctAnswer ? 'B' : 'A'), isCorrect);
          }}
        />
      )}
      {question.interactionType === 'dragToSort' && (
        <DragToSortQuestion
          key={question.id}
          data={question.interactionData as import('@/types').DragToSortData}
          answered={answered}
          onSubmit={(answer, isCorrect) => {
            if (onInteractiveAnswer) onInteractiveAnswer(answer, isCorrect);
            onAnswer(isCorrect ? question.correctAnswer : ('A' === question.correctAnswer ? 'B' : 'A'), isCorrect);
          }}
        />
      )}
      {question.interactionType === 'tileBuild' && (
        <TileBuildQuestion
          key={question.id}
          data={question.interactionData as import('@/types').TileBuildData}
          answered={answered}
          onSubmit={(answer, isCorrect) => {
            if (onInteractiveAnswer) onInteractiveAnswer(answer, isCorrect);
            onAnswer(isCorrect ? question.correctAnswer : ('A' === question.correctAnswer ? 'B' : 'A'), isCorrect);
          }}
        />
      )}
      {question.interactionType === 'numberLine' && (
        <NumberLineQuestion
          key={question.id}
          data={question.interactionData as import('@/types').NumberLineData}
          answered={answered}
          onSubmit={(answer, isCorrect) => {
            if (onInteractiveAnswer) onInteractiveAnswer(answer, isCorrect);
            onAnswer(isCorrect ? question.correctAnswer : ('A' === question.correctAnswer ? 'B' : 'A'), isCorrect);
          }}
        />
      )}
      {question.interactionType === 'chartTap' && (
        <ChartTapQuestion
          key={question.id}
          data={question.interactionData as import('@/types').ChartTapData}
          questionId={question.id}
          answered={answered}
          onSubmit={(answer, isCorrect) => {
            if (onInteractiveAnswer) onInteractiveAnswer(answer, isCorrect);
            onAnswer(isCorrect ? question.correctAnswer : ('A' === question.correctAnswer ? 'B' : 'A'), isCorrect);
          }}
        />
      )}
    </Suspense>
  ) : (
    <Options
      question={question}
      answered={answered}
      selected={selected}
      markedKey={markedKey}
      stage={stage}
      onAnswer={onAnswer}
    />
  );

  if (stage) {
    return (
      <div className="ui-card ui-card-pop rounded-stage animate-card-pop p-4 tab:p-7 lap:px-10 lap:py-8 grid gap-4 tab:gap-5 lap:gap-6">
        {meta}
        <div className="grid gap-3">{questionBody}</div>
        {figureSlot}
        {answers}
        {footerSlot}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* ── Question card ─────────────────────────────────────────────── */}
      <div className="ui-card ui-card-pop animate-card-pop">
        {meta}
        {questionBody}
      </div>

      {/* ── Optional slot between the question and the options ───────── */}
      {figureSlot}

      {answers}

      {footerSlot}
    </div>
  );
});

export default QuestionCard;
