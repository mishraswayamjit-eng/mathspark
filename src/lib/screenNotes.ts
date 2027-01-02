/**
 * The screen notes that lesson screens hand to the Sparky chat (src/lib/sparkyContext.ts),
 * built only from what is already on the child's screen. Pure, so each is unit tested
 * (src/lib/__tests__/screenNotes.test.ts). The chat route sanitises and labels them
 * (src/lib/llm/tutorPrompt.ts, buildScreenNote).
 *
 * SAFETY: no answer to an open question, and nothing about the child.
 */

import type { ScreenContext } from './sparkyContext';

/** The words on a concept-lesson slide. */
export interface SlideWords {
  text?: string;
  subtext?: string;
  notation?: string;
}

/** A concept-lesson slide on screen: the level, the lesson and the slide's own words. */
export function slideScreenContext(levelTitle: string | undefined, lessonTitle: string, slide: SlideWords | null | undefined): ScreenContext {
  const words = slide ? [slide.text, slide.subtext, slide.notation].filter((w): w is string => !!w && w.trim() !== '').join(' · ') : '';
  return {
    screen: 'lesson',
    lessonTitle: levelTitle ? `${levelTitle}: ${lessonTitle}` : lessonTitle,
    stepText: words || undefined,
  };
}

/**
 * A lesson quiz question on screen and, once answered, how it was marked. The answer
 * only when the screen shows it (after a miss: "The answer is ..."), as a line already
 * on screen; never while the question is open.
 */
export function quizScreenContext(
  levelTitle: string | undefined,
  question: string,
  feedback: 'correct' | 'miss' | null,
  shownAnswer?: string,
): ScreenContext {
  const ctx: ScreenContext = {
    screen: 'lesson',
    lessonTitle: levelTitle ? `${levelTitle} (quiz)` : 'Lesson quiz',
    questionText: question,
    outcome: feedback === 'correct' ? 'right' : feedback === 'miss' ? 'not yet' : undefined,
  };
  if (feedback === 'miss' && shownAnswer && shownAnswer.trim()) ctx.shownLines = [`The answer is ${shownAnswer.trim()}`];
  return ctx;
}

/** A hands-on lesson screen: the lesson, what Sparky says on it, and the task when there is one. */
export function handsOnScreenContext(
  topicName: string,
  lessonTitle: string,
  say: string,
  task: { prompt: string; pieces: number; colouredNow: string } | null,
): ScreenContext {
  const base: ScreenContext = {
    screen: task ? 'practice' : 'lesson',
    topicName,
    lessonTitle: `Hands-on: ${lessonTitle}`,
    stepText: say || undefined,
  };
  if (!task) return base;
  return {
    ...base,
    questionText: `${task.prompt} (A hands-on lesson: the child taps the pieces of a shape to colour them. The shape has ${task.pieces} pieces, not all the same size. So far the child has coloured ${task.colouredNow}.)`,
  };
}

/** A test question on the results review: the same shape practice publishes after an answer. */
export function reviewScreenContext(
  question: { id: string; questionText: string; option1: string; option2: string; option3: string; option4: string },
  selectedAnswer: string | null | undefined,
  isCorrect: boolean,
  topicName: string | undefined,
): ScreenContext {
  const options = [question.option1, question.option2, question.option3, question.option4];
  const pick = selectedAnswer ? 'ABCD'.indexOf(selectedAnswer) : -1;
  return {
    screen: 'practice',
    questionId: question.id,
    topicName: topicName ? `${topicName} (test review)` : 'Test review',
    questionText: question.questionText,
    options,
    chosen: pick >= 0 ? options[pick] : undefined,
    // The test is marked and the right answer is on screen; a skipped question counts as not yet.
    outcome: isCorrect ? 'right' : 'not yet',
  };
}
