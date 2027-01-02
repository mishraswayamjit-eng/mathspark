/**
 * The one gate for a question's "common mistake" note (the `misconceptionA..D`
 * text for the option the child chose) before a child reads or hears it.
 *
 * Many notes in the bank were written for teachers, not children: they say
 * "wrong" or "error", talk about "the student", keep the writer's own working
 * ("wait, let me recalculate") or state the right answer. Until the notes are
 * rewritten, a note that breaks any rule below is HIDDEN, never rewritten: a
 * word swap can change what the note means. A hidden note shows exactly what a
 * question with no note shows today (no "common mistake" box; the tutor's
 * ordinary kind line).
 *
 * Deterministic, no model, safe to import on the client and the server.
 */

/** A note longer than this is hidden (it is a teacher's paragraph, not a nudge). */
export const KIND_NOTE_MAX = 300;

/** Words a child must never read from the app, in any form, as whole words. */
const FORBIDDEN = /\b(?:wrong\w*|incorrect\w*|error\w*|erroneous\w*|fail\w*)\b/i;

/** Written about the child instead of to them ("Student used 12", "the child counted"). */
const THIRD_PERSON = /\b(?:students?|learners?|pupils?)\b|\b(?:the|a|this|that)\s+child\b/i;

/** The writer's own working-out, left in ("wait, let me recalculate", "actually", "more likely"). */
const DRAFTING =
  /\bwait\b|\blet me\b|\brecalculat\w*|\bactually\b|\bmore likely\b|\bhmm+\b|\btodo\b|\?\?|\bcheck this\b/i;

/**
 * A note that is only a placeholder ("Not quite!", "Try again", "Correct!"): it
 * teaches nothing, so it is never shown as a "common mistake".
 */
const PLACEHOLDER =
  /^(?:not quite|not quite\s*[—–-]\s*(?:try again|keep going)|try again|keep trying|good try|correct|right|well done|well done!?\s*correct|nice try|almost)[.!\s]*$/i;

/** Words that state or confirm the right answer. */
const GIVES_AWAY = /\b(?:correct\w*|right answer|the answer|answer is|answer was|answer should|answer would)\b/i;

/** Numbers as written in notes and options: 400, 1,200, 12.5, 3/4. */
const NUMBER = /\d+(?:[.,/]\d+)*/g;

export type KindNoteRule =
  | 'empty'
  | 'placeholder'
  | 'tooLong'
  | 'forbiddenWord'
  | 'thirdPerson'
  | 'drafting'
  | 'givesAnswer';

export type KindNoteOptions =
  /** The right answer is already on screen (after "Show me", a results page): the answer rule is off. */
  | { revealed: true }
  /** The question is still open: `answerText` is the keyed option's text, and a note that states it is hidden. */
  | { revealed: false; answerText: string };

function numbersIn(text: string): string[] {
  return (text.match(NUMBER) ?? []).map((n) => n.replace(/,/g, ''));
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Whether `note` might give away `answerText` (the keyed option). Conservative:
 * any number of the answer appearing as a whole number in the note counts, and
 * an answer with no number counts when its words appear in the note. With no
 * answer text to check against, the note is treated as giving it away.
 */
function revealsAnswer(note: string, answerText: string): boolean {
  if (GIVES_AWAY.test(note)) return true;
  const answer = answerText.trim();
  if (!answer) return true;
  const answerNumbers = numbersIn(answer);
  if (answerNumbers.length > 0) {
    const noteNumbers = new Set(numbersIn(note));
    return answerNumbers.some((n) => noteNumbers.has(n));
  }
  const words = answer.toLowerCase().replace(/\s+/g, ' ');
  return new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(words)}(?:$|[^a-z0-9])`, 'i').test(note.toLowerCase());
}

/** The first rule `text` breaks, or null when it may be shown. */
export function kindNoteRule(text: string | null | undefined, opts: KindNoteOptions): KindNoteRule | null {
  const note = typeof text === 'string' ? text.trim() : '';
  if (!note) return 'empty';
  if (PLACEHOLDER.test(note)) return 'placeholder';
  if (note.length > KIND_NOTE_MAX) return 'tooLong';
  if (FORBIDDEN.test(note)) return 'forbiddenWord';
  if (THIRD_PERSON.test(note)) return 'thirdPerson';
  if (DRAFTING.test(note)) return 'drafting';
  if (!opts.revealed && revealsAnswer(note, opts.answerText)) return 'givesAnswer';
  return null;
}

/** The note, trimmed, when it may be shown to a child; otherwise null (show what a question with no note shows). */
export function kindNote(text: string | null | undefined, opts: KindNoteOptions): string | null {
  return kindNoteRule(text, opts) === null ? (text as string).trim() : null;
}

/** The fields of a question the note for an option is read from. */
export interface NoteFields {
  correctAnswer: string;
  option1: string;
  option2: string;
  option3: string;
  option4: string;
  misconceptionA: string;
  misconceptionB: string;
  misconceptionC: string;
  misconceptionD: string;
}

const KEYS = ['A', 'B', 'C', 'D'] as const;

/**
 * The common-mistake note for the option the child picked, through the gate:
 * '' when there is none to show (no pick, the right pick, no note, or a note
 * that breaks a rule). `revealed`: the right answer is already on screen.
 */
export function optionNote(question: NoteFields, pick: string | null | undefined, revealed: boolean): string {
  const i = pick ? KEYS.indexOf(pick as (typeof KEYS)[number]) : -1;
  if (i < 0 || pick === question.correctAnswer) return '';
  const raw = question[`misconception${KEYS[i]}` as keyof NoteFields];
  const keyIdx = KEYS.indexOf(question.correctAnswer as (typeof KEYS)[number]);
  const answerText = keyIdx >= 0 ? question[`option${keyIdx + 1}` as keyof NoteFields] : '';
  const shown = revealed ? kindNote(raw, { revealed: true }) : kindNote(raw, { revealed: false, answerText });
  return shown ?? '';
}
