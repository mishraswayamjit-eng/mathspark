// What the practice screen shows once a question has been answered.
//
// The one help ladder: a first miss does NOT show the answer. The child gets a
// kind line, the first hint and one more go. After that go (right or not), or
// if the child asks to be shown, the answer appears with one main action (the
// lesson, when the question has one) and the worked steps. Everything else
// sits under "More help".
//
// The second go is for learning only. It is never sent to the server, earns
// no XP and does not change mastery: the first answer alone is the graded one.
//
// Pure functions only (no React, no browser), so the rules can be unit tested.

/**
 * Where the second go stands for the question on screen.
 *   none     no second go: the first answer was right, or one cannot be offered
 *   open     the first answer was a miss and the child may try once more
 *   right    the second go was right
 *   missed   the second go was a miss too
 *   skipped  the child tapped "Show me" instead of trying again
 */
export type RetryState = 'none' | 'open' | 'right' | 'missed' | 'skipped';

/** What the result area is showing. */
export type ResultStage = 'right' | 'retry' | 'retryRight' | 'retryMissed' | 'shown';

/**
 * May the child have a second go after this first answer?
 * Not after a right answer; not when the time ran out in a speed drill (no
 * option was really chosen); not on tap, drag and build questions, which
 * cannot be opened again once they are checked.
 */
export function canRetry(first: { correct: boolean; interactive: boolean; timedOut: boolean }): boolean {
  return !first.correct && !first.interactive && !first.timedOut;
}

/** The second-go state straight after the first answer. */
export function retryAfterFirstAnswer(first: { correct: boolean; interactive: boolean; timedOut: boolean }): RetryState {
  return canRetry(first) ? 'open' : 'none';
}

export function resultStage(firstCorrect: boolean, retry: RetryState): ResultStage {
  if (firstCorrect) return 'right';
  if (retry === 'open') return 'retry';
  if (retry === 'right') return 'retryRight';
  if (retry === 'missed') return 'retryMissed';
  return 'shown';
}

export type ButtonRank = 'primary' | 'secondary' | 'good' | 'none';

export interface ResultView {
  stage: ResultStage;
  /** `good` is the green of a right answer; `kind` is the soft colour of "not yet". */
  tone: 'good' | 'kind';
  /**
   * The line said to the child. Empty for a right first answer: the screen
   * picks one of its praise lines for that.
   */
  line: string;
  /** The answer is on screen (and the options are closed). */
  answerShown: boolean;
  /** The first hint is shown with the kind line, and "Show me" is offered. */
  tryAgain: boolean;
  /** "See it move": the lesson for this question. */
  lesson: ButtonRank;
  /** "Next": on to the next question. */
  next: ButtonRank;
  /** The worked steps: in the open after a miss, under "More" after a right answer. */
  steps: 'open' | 'more' | 'none';
}

export const RETRY_LINES = {
  retry: "Not quite — let's think about this together!",
  retryRight: 'You got it this time! ⭐',
  retryMissed: "Good try! Let's look at it another way.",
  skipped: "No problem. Let's look at it together.",
  noRetry: "Not quite — let's think about this together!",
} as const;

/**
 * What to show for a stage. `has.lesson` is whether the question has an
 * "Explain it to me" / Living Maths lesson; `has.steps` whether it has worked steps.
 * There is never more than one `primary` button.
 */
export function resultView(
  firstCorrect: boolean,
  retry: RetryState,
  has: { lesson: boolean; steps: boolean },
): ResultView {
  const stage = resultStage(firstCorrect, retry);

  if (stage === 'right') {
    return {
      stage,
      tone: 'good',
      line: '',
      answerShown: true,
      tryAgain: false,
      lesson: has.lesson ? 'secondary' : 'none',
      next: 'good',
      steps: has.steps ? 'more' : 'none',
    };
  }

  if (stage === 'retry') {
    return {
      stage,
      tone: 'kind',
      line: RETRY_LINES.retry,
      answerShown: false,
      tryAgain: true,
      lesson: 'none',
      next: 'none',
      steps: 'none',
    };
  }

  let line: string = RETRY_LINES.noRetry;
  if (stage === 'retryRight') line = RETRY_LINES.retryRight;
  else if (stage === 'retryMissed') line = RETRY_LINES.retryMissed;
  else if (retry === 'skipped') line = RETRY_LINES.skipped;

  return {
    stage,
    tone: stage === 'retryRight' ? 'good' : 'kind',
    line,
    answerShown: true,
    tryAgain: false,
    // The lesson is the one main action when there is one; otherwise "Next" is.
    lesson: has.lesson ? 'primary' : 'none',
    next: has.lesson ? 'secondary' : 'primary',
    steps: has.steps ? 'open' : 'none',
  };
}

// ── The end of a session ──────────────────────────────────────────────────────

export interface SessionScore {
  correct: number;
  total: number;
  /** The longest run of right answers, in the order they were given. */
  bestRun: number;
}

/** The score of the lesson's questions (first answers only, as they were graded). */
export function sessionScore(results: ReadonlyArray<{ wasCorrect: boolean }>): SessionScore {
  let correct = 0;
  let run = 0;
  let bestRun = 0;
  for (let i = 0; i < results.length; i++) {
    if (results[i].wasCorrect) {
      correct += 1;
      run += 1;
      if (run > bestRun) bestRun = run;
    } else {
      run = 0;
    }
  }
  return { correct, total: results.length, bestRun };
}

/** One kind line for the end of the session. Never a telling-off. */
export function sessionEndLine(correct: number, total: number): string {
  if (total <= 0) return 'Nice work today!';
  if (correct === total) return 'Every single one right. Amazing!';
  const share = correct / total;
  if (share >= 0.8) return 'Great work! You really know this.';
  if (share >= 0.5) return 'Good going! You are getting stronger.';
  return 'Well done for sticking with it. Every try makes you stronger!';
}
