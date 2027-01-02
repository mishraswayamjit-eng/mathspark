/**
 * Whether a skill-drill question has real help to give a child who is stuck.
 *
 * Many drill copies (data/skill-drills.json) were built with placeholder teaching:
 * hints such as "Read the question carefully. What is it asking?" and a single step
 * "The answer is C.". `scripts/fixes/drill_teaching.py` gives a drill copy the bank's
 * reviewed hints, steps and notes when the bank has them; a question still left with
 * no real hint, or with no worked solution, is not given in drills
 * (src/lib/drillBand.ts), so a child who misses it is never left with nothing.
 *
 * The rule here is the script's `no_help`; keep the two in step.
 * Pure: no file or network access. Safe to import anywhere.
 */

/** Hints that say nothing about the question, compared after `normHint`. */
const GENERIC_HINTS = new Set<string>([
  'read the question carefully',
  'read the question carefully. what is it asking',
  'read the question carefully. what information is given',
  'read the question carefully and look at any pictures',
  'check your answer by working backwards',
  'check your answer',
  'check if your answer makes sense',
  'think about which formula or method to use',
  'think about which method or formula to use',
  'think step by step',
  'think step by step — what do you know',
  'think step by step — try to work it out',
  'try each answer to see which one fits',
  'apply the formula step by step',
]);

/**
 * Templated hints that name only the topic (written by a generator for whole batches),
 * compared after `normHint`. Kept in step with GENERIC_HINT_TEMPLATES in the script.
 */
const GENERIC_HINT_TEMPLATES: readonly RegExp[] = [
  /^read the question carefully\. this tests your understanding of [^.]+\. identify what information is given and what you need to find$/,
  /^write down the key formula or relationship for [^.]+\. think step by step about how to connect the given values to the answer$/,
  /^try a simpler version of the problem first, then apply the same method to the actual numbers$/,
  /^try a simpler version with smaller numbers to check your method works, then apply it to the real question$/,
];

/** A step that only names an option letter ("The answer is C.", "Answer: A"), or is empty. */
const LETTER_STEP = /^(?:the (?:correct )?answer is|answer:)\s*(?:option\s*)?\(?[A-D]?\)?\s*[.!]?$/i;

/** A step with no working in it. */
const FILLER_STEP =
  /^(?:apply the relevant formula or method\b|identify: this is an? .* problem\. note the given information|follow bodmas: brackets, orders, division\/multiplication, addition\/subtraction\.?$)/i;

/**
 * A step that only states the answer's value ("The answer is 48"): no working, so it does
 * not count as a step of a worked solution (a solution may still end with one).
 */
const ANSWER_ONLY_STEP = /^(?:so,? )?the (?:correct |final )?answer is\s*(?:\S+\s*){1,4}[.!]?$/i;

function normHint(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase().replace(/[.!?]+$/, '').trim();
}

/** True when a hint is boilerplate that says nothing about the question (or is blank). */
export function isPlaceholderHint(text: unknown): boolean {
  if (typeof text !== 'string' || text.trim() === '') return true;
  const n = normHint(text);
  return GENERIC_HINTS.has(n) || GENERIC_HINT_TEMPLATES.some((t) => t.test(n));
}

interface StepLike {
  text?: unknown;
  latex?: unknown;
}

function stepText(s: unknown): string {
  if (s && typeof s === 'object') {
    const t = (s as StepLike).text;
    return typeof t === 'string' ? t.trim() : '';
  }
  return typeof s === 'string' ? s.trim() : '';
}

function stepLatex(s: unknown): string {
  if (s && typeof s === 'object') {
    const l = (s as StepLike).latex;
    return typeof l === 'string' ? l.trim() : '';
  }
  return '';
}

/** True when a step only names an option letter ("The answer is C."). */
export function isLetterOnlyStep(s: unknown): boolean {
  return LETTER_STEP.test(stepText(s));
}

/** The steps that carry working (not blank, not a letter, not filler, not a bare "The answer is 48"). */
export function realSteps(steps: unknown): unknown[] {
  if (!Array.isArray(steps)) return [];
  return steps.filter((s) => {
    const t = stepText(s);
    if (!t && !stepLatex(s)) return false;
    return !LETTER_STEP.test(t) && !FILLER_STEP.test(t) && !ANSWER_ONLY_STEP.test(t);
  });
}

/**
 * The steps worth showing as a solution: the real ones. A list that is only a
 * letter ("The answer is C.") or filler gives []. Used by the result panels, which
 * show "no worked solution yet" and the way to Sparky instead of an empty solution.
 */
export function shownSteps<T>(steps: T[] | null | undefined): T[] {
  if (!Array.isArray(steps)) return [];
  return realSteps(steps).length > 0 ? steps.filter((s) => !isLetterOnlyStep(s)) : [];
}

/** True when the steps are a worked solution: at least two real steps and none that only names a letter. */
export function hasWorkedSteps(steps: unknown): boolean {
  if (!Array.isArray(steps)) return false;
  return realSteps(steps).length >= 2 && !steps.some(isLetterOnlyStep);
}

/** The hints that say something about the question. */
export function realHints(hints: unknown): string[] {
  if (!Array.isArray(hints)) return [];
  return hints.filter((h): h is string => !isPlaceholderHint(h));
}

/** A drill question's teaching fields, as stored in data/skill-drills.json. */
export interface DrillHelpFields {
  hints?: unknown;
  stepByStep?: unknown;
}

/** True when the question has at least one real hint and a worked solution. */
export function drillQuestionHasHelp(q: DrillHelpFields): boolean {
  return realHints(q.hints).length > 0 && hasWorkedSteps(q.stepByStep);
}
