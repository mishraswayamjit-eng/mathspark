// Decision logic for onboarding (/start), kept free of React so it can be unit-tested.
//
// The flow is five steps: welcome → grade → quiz → results → sign-up, then straight
// into the app. The older steps (goal, daily goal, practice time, two value-prop
// screens, league name) were removed; the values they collected fall back to defaults.
//
// With LOOK_CHOOSER on there is one more step after sign-up, 'look' ("Pick your
// look", design/PLAYFUL-WORLD-BUILD-PLAN.md section 5): it is outside STEP_ORDER
// and only reached through stepAfterSignup(). With the switch off the flow is
// exactly the five steps above.

export type Step = 'welcome' | 'grade' | 'quiz' | 'results' | 'signup' | 'look';

export const STEP_ORDER: readonly Step[] = ['welcome', 'grade', 'quiz', 'results', 'signup'];

/** Where a new child lands after sign-up. */
export const AFTER_SIGNUP_ROUTE = '/home';

/**
 * What follows a successful sign-up: the look step when the chooser is offered
 * (LOOK_CHOOSER on), else nothing (straight to AFTER_SIGNUP_ROUTE). After the
 * name and grade, as the plan asks; the account already exists, so a child who
 * leaves here still gets the one-time note on Home.
 */
export function stepAfterSignup(offerLook: boolean): Step | null {
  return offerLook ? 'look' : null;
}

/** The grades the picker offers (children in all of these already exist). */
export const GRADE_CHOICES: readonly number[] = [2, 3, 4, 5, 6, 7, 8, 9];

/** The grades the app is honestly built for right now. */
export const SUPPORTED_GRADES: readonly number[] = [4, 5];

export const QUIZ_LENGTH = 5;

export function nextStep(step: Step): Step | null {
  const i = STEP_ORDER.indexOf(step);
  return i >= 0 && i < STEP_ORDER.length - 1 ? STEP_ORDER[i + 1] : null;
}

/**
 * Where the back arrow goes. The quiz cannot be re-entered half-way and the
 * results cannot be un-seen, so: grade → welcome, sign-up → results, and
 * nothing else has a back step.
 */
export function backStep(step: Step): Step | null {
  if (step === 'grade') return 'welcome';
  if (step === 'signup') return 'results';
  return null;
}

/** How full the progress bar is (0–100). During the quiz it moves with each answer. */
export function stepProgress(step: Step, answered = 0): number {
  switch (step) {
    case 'welcome': return 0;
    case 'grade':   return 10;
    case 'quiz': {
      const done = Math.min(QUIZ_LENGTH, Math.max(0, answered));
      return 20 + Math.round((done / QUIZ_LENGTH) * 55);
    }
    case 'results': return 80;
    case 'signup':  return 95;
    case 'look':    return 100;
  }
}

/** True when the grade is outside the ones the app is built for right now. */
export function isOutsideSupportedGrades(grade: number | null): boolean {
  return grade !== null && SUPPORTED_GRADES.indexOf(grade) === -1;
}

// ── Sign-up ───────────────────────────────────────────────────────────────────

// Same shape the server checks; the parent email is how a child logs in again.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * What the removed steps used to send. `dailyGoalMins: 20` is the value the old
 * "daily goal" step pre-selected and also the database default. The exam name
 * and practice time are simply not sent (both are optional and stay empty).
 */
export const SIGNUP_DEFAULTS = { dailyGoalMins: 20 } as const;

export interface SignupForm {
  name: string;
  parentEmail: string;
  pin: string;
}

export interface SignupBody {
  name: string;
  grade: number;
  parentEmail: string;
  pin: string;
  dailyGoalMins: number;
}

/** The body for POST /api/students. */
export function buildSignupBody(form: SignupForm, grade: number): SignupBody {
  return {
    name: form.name.trim(),
    grade,
    parentEmail: form.parentEmail.trim(),
    pin: form.pin,
    dailyGoalMins: SIGNUP_DEFAULTS.dailyGoalMins,
  };
}

export type SignupField = 'name' | 'parentEmail' | 'pin';

/** The first thing still to fix on the sign-up form, or null when it is ready to send. */
export function signupProblem(form: SignupForm): { field: SignupField; message: string } | null {
  if (!form.name.trim()) {
    return { field: 'name', message: 'Please type your first name.' };
  }
  if (!EMAIL_RE.test(form.parentEmail.trim())) {
    return {
      field: 'parentEmail',
      message: 'Please ask a grown-up to type their email, so you can log in again later.',
    };
  }
  if (!/^\d{4}$/.test(form.pin)) {
    return { field: 'pin', message: 'Please choose a PIN with 4 numbers.' };
  }
  return null;
}

/** A kind message for a sign-up that the server turned down. Never the server's own text. */
export function signupFailureMessage(status: number): string {
  if (status === 429) {
    return 'Lots of new accounts were just made here. Please wait a few minutes and try again!';
  }
  if (status === 400) {
    return 'Something on this page needs another look. Please check the name, the email and the PIN.';
  }
  return "We couldn't save that just now. Please try again!";
}

// ── Results ───────────────────────────────────────────────────────────────────

export type TopicStatus = 'Strong' | 'Learning' | 'NotYet';

export interface TopicResult {
  topicId: string;
  name: string;
  correct: number;
  total: number;
  status: TopicStatus;
}

interface AnswerLike {
  topicId: string;
  isCorrect: boolean;
}

/** One row per topic in the plan, in plan order. */
export function topicResults(
  plan: ReadonlyArray<{ topicId: string }>,
  answers: ReadonlyArray<AnswerLike>,
  names: Readonly<Record<string, string>>,
): TopicResult[] {
  return plan.map(({ topicId }) => {
    const mine = answers.filter((a) => a.topicId === topicId);
    const correct = mine.filter((a) => a.isCorrect).length;
    const total = mine.length;
    const status: TopicStatus =
      total > 0 && correct === total ? 'Strong' : correct > 0 ? 'Learning' : 'NotYet';
    return { topicId, name: names[topicId] ?? topicId, correct, total, status };
  });
}

export interface ResultGroup {
  status: TopicStatus;
  title: string;
  rows: TopicResult[];
}

const GROUP_TITLES: Record<TopicStatus, string> = {
  Strong: 'You already know',
  Learning: 'Getting there',
  NotYet: "We'll learn these together",
};

/** Strengths first, then what is on its way, then what is still new. Empty groups are dropped. */
export function resultGroups(results: ReadonlyArray<TopicResult>): ResultGroup[] {
  const order: TopicStatus[] = ['Strong', 'Learning', 'NotYet'];
  return order
    .map((status) => ({ status, title: GROUP_TITLES[status], rows: results.filter((r) => r.status === status) }))
    .filter((g) => g.rows.length > 0);
}

/** The line at the top of the results. Always kind, whatever the score. */
export function resultsHeadline(correct: number): string {
  if (correct >= 4) return 'Wow, you already know a lot! 🎉';
  if (correct >= 2) return 'Great start! You know some of this already! 🌟';
  return 'Good try! Now we know where to begin! 🌟';
}
