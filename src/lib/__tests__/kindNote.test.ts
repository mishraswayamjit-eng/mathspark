import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { bankQuestionToRow } from '../../../scripts/bank/bankRows.mjs';
import type { BankQuestion } from '../../../scripts/bank/bankRows.mjs';
import { KIND_NOTE_MAX, kindNote, kindNoteRule, optionNote, type KindNoteRule, type NoteFields } from '../kindNote';

const REVEALED = { revealed: true } as const;
const open = (answerText: string) => ({ revealed: false as const, answerText });

describe('kindNote: wording rules', () => {
  it('shows a kind note, trimmed', () => {
    expect(kindNote('  You added the tops and the bottoms. ', REVEALED)).toBe('You added the tops and the bottoms.');
  });

  it('hides an empty or missing note', () => {
    expect(kindNoteRule('', REVEALED)).toBe('empty');
    expect(kindNoteRule('   ', REVEALED)).toBe('empty');
    expect(kindNoteRule(null, REVEALED)).toBe('empty');
    expect(kindNoteRule(undefined, REVEALED)).toBe('empty');
  });

  it('hides a note that is only a placeholder ("Not quite!"), never a "common mistake" of nothing', () => {
    for (const note of ['Not quite!', 'not quite', 'Not quite — try again!', 'Try again.', 'Correct!', 'Well done! Correct!', 'Almost!']) {
      expect(kindNoteRule(note, REVEALED), note).toBe('placeholder');
    }
    expect(kindNoteRule('Not quite. You counted each handshake twice.', REVEALED)).toBeNull();
  });

  it('hides a note longer than the limit, and keeps one at the limit', () => {
    expect(kindNoteRule('a'.repeat(KIND_NOTE_MAX + 1), REVEALED)).toBe('tooLong');
    expect(kindNoteRule('a'.repeat(KIND_NOTE_MAX), REVEALED)).toBeNull();
  });

  it('hides every form of a forbidden word, in any case', () => {
    const bad = [
      'That is wrong.', 'You multiplied wrongly.', 'Incorrect: 5 + 3 is not 9.', 'This is incorrectly carried.',
      'A small error in carrying.', 'Two errors here.', 'Addition can fail here.', 'He failed to carry.',
      'This method fails.', 'A failure to regroup.', 'WRONG place value.', 'An Error in the tens.', 'Failing to carry the 1.',
    ];
    for (const note of bad) expect(kindNoteRule(note, REVEALED), note).toBe('forbiddenWord');
  });

  it('matches whole words only: terror, errand, mistake are fine', () => {
    for (const note of ['The terror of long division is gone.', 'An errand takes 15 minutes.', 'A common mistake: adding the tops.']) {
      expect(kindNoteRule(note, REVEALED), note).toBeNull();
    }
  });

  it('hides a note written about the student', () => {
    for (const note of ['The student added instead of multiplying.', 'Students often forget to carry.', 'The child counted twice.', 'The learner skipped a step.', "The student's sum missed the tens.", 'Student used 12 instead of 36.', 'A pupil might stop at the tens.']) {
      expect(kindNoteRule(note, REVEALED), note).toBe('thirdPerson');
    }
    expect(kindNoteRule('You might have added instead of multiplying.', REVEALED)).toBeNull();
  });

  it("hides the writer's own working-out", () => {
    for (const note of ['Added 5 and 3. Wait, that gives 8.', 'Let me recalculate: 4 x 6.', 'Recalculated as 24.', 'Actually, it is 12.', 'This actually gives 12.', 'More likely they added.', 'Hmm, the tens.', 'TODO fix this', 'Got 12?? ', 'Check this sum.']) {
      expect(kindNoteRule(note, REVEALED), note).toBe('drafting');
    }
    expect(kindNoteRule('Recheck your steps: move the numbers first, then divide.', REVEALED)).toBeNull();
  });
});

describe('kindNote: giving the answer away', () => {
  it('hides a note that states the keyed answer on an open question', () => {
    expect(kindNoteRule('Multiplied the tens. The answer is 50.', open('50'))).toBe('givesAnswer');
    expect(kindNoteRule('Forgot the free samosas: 1000 - 500 = 400.', open('₹400'))).toBe('givesAnswer');
    expect(kindNoteRule('Added 3/4 and 1/4 the long way, getting 3/4.', open('3/4'))).toBe('givesAnswer');
    expect(kindNoteRule('Counted 1,200 instead of 120.', open('1200'))).toBe('givesAnswer');
    expect(kindNoteRule('You picked Monday, but count on to Thursday.', open('Thursday'))).toBe('givesAnswer');
  });

  it('hides a note with answer words such as "correct" on an open question', () => {
    expect(kindNoteRule('You correctly found 12 but then halved it.', open('7'))).toBe('givesAnswer');
    expect(kindNoteRule('The right answer needs the tens too.', open('7'))).toBe('givesAnswer');
  });

  it('keeps a note that does not touch the keyed answer', () => {
    expect(kindNote('You added 120 + 230 and stopped there.', open('₹500'))).toBe('You added 120 + 230 and stopped there.');
    // 50 inside 150 or 5.0 is not the number 50.
    expect(kindNoteRule('You counted 150 sweets.', open('50'))).toBeNull();
    expect(kindNoteRule('You added the tops.', open('None of these'))).toBeNull();
  });

  it('hides when the answer to check against is empty (when unsure, hide)', () => {
    expect(kindNoteRule('You added the tops.', open(''))).toBe('givesAnswer');
  });

  it('does not apply once the answer is revealed, but the wording rules still do', () => {
    expect(kindNoteRule('Multiplied the tens. The answer is 50.', REVEALED)).toBeNull();
    expect(kindNoteRule('The answer is 50, so 40 is wrong.', REVEALED)).toBe('forbiddenWord');
  });
});

describe('optionNote', () => {
  const q: NoteFields = {
    correctAnswer: 'C',
    option1: '900', option2: '500', option3: '400', option4: '600',
    misconceptionA: 'You found the selling price, 900, and stopped there.',
    misconceptionB: 'The student confused revenue with profit.',
    misconceptionC: 'Correct answer.',
    misconceptionD: 'You forgot the free samosas: 1000 - 500 = 600.',
  };

  it('gives the gated note for a wrong pick, and nothing for the right pick or no pick', () => {
    expect(optionNote(q, 'A', true)).toBe(q.misconceptionA);
    expect(optionNote(q, 'B', true)).toBe('');
    expect(optionNote(q, 'C', true)).toBe('');
    expect(optionNote(q, null, true)).toBe('');
    expect(optionNote(q, 'E', true)).toBe('');
  });

  it('checks the keyed option text on an open question', () => {
    expect(optionNote(q, 'D', false)).toBe(q.misconceptionD);
    expect(optionNote({ ...q, misconceptionD: 'Profit is 900 - 500 = 400.' }, 'D', false)).toBe('');
    expect(optionNote({ ...q, misconceptionD: 'Profit is 900 - 500 = 400.' }, 'D', true)).toBe('Profit is 900 - 500 = 400.');
  });
});

// ── Every note in the bank ───────────────────────────────────────────────────

const FORBIDDEN_ANYWHERE = /\b(?:wrong\w*|incorrect\w*|error\w*|erroneous\w*|fail\w*)\b/i;
const RULES: KindNoteRule[] = ['placeholder', 'tooLong', 'forbiddenWord', 'thirdPerson', 'drafting', 'givesAnswer'];

function gradeNotes(grade: number): Array<{ id: string; note: string; question: NoteFields; pick: string }> {
  const dir = path.join(process.cwd(), 'data', 'bank', `grade${grade}`);
  if (!fs.existsSync(dir)) return [];
  const out: Array<{ id: string; note: string; question: NoteFields; pick: string }> = [];
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const list = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) as BankQuestion[];
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      const row = bankQuestionToRow(raw) as unknown as NoteFields & { id: string };
      for (const pick of ['A', 'B', 'C', 'D']) {
        if (pick === row.correctAnswer) continue;
        const note = row[`misconception${pick}` as keyof NoteFields];
        if (note && note.trim()) out.push({ id: row.id, note, question: row, pick });
      }
    }
  }
  return out;
}

function tally(grade: number) {
  const notes = gradeNotes(grade);
  const revealed: Record<string, number> = {};
  const atMiss: Record<string, number> = {};
  const hiddenQuestions = new Set<string>();
  let shown = 0;
  let shownAtMiss = 0;
  for (const n of notes) {
    const r = kindNoteRule(n.note, REVEALED);
    if (r === null) shown += 1; else { revealed[r] = (revealed[r] ?? 0) + 1; hiddenQuestions.add(n.id); }
    const keyIdx = 'ABCD'.indexOf(n.question.correctAnswer);
    const answerText = keyIdx >= 0 ? n.question[`option${keyIdx + 1}` as keyof NoteFields] : '';
    const m = kindNoteRule(n.note, open(answerText));
    if (m === null) shownAtMiss += 1; else atMiss[m] = (atMiss[m] ?? 0) + 1;
  }
  return { notes, shown, shownAtMiss, revealed, atMiss, hiddenQuestions: hiddenQuestions.size };
}

describe('kindNote over the question bank', () => {
  it('lets no Grade 5 note with a forbidden word, the student or drafting through', () => {
    const t = tally(5);
    expect(t.notes.length).toBeGreaterThan(1000);
    for (const n of t.notes) {
      const shown = kindNote(n.note, REVEALED);
      if (shown === null) continue;
      expect(FORBIDDEN_ANYWHERE.test(shown), `${n.id} ${n.pick}`).toBe(false);
      expect(/\bthe student\b/i.test(shown), `${n.id} ${n.pick}`).toBe(false);
      expect(/\blet me\b|\bwait\b/i.test(shown), `${n.id} ${n.pick}`).toBe(false);
    }
    const byRule = (rec: Record<string, number>) => RULES.map((r) => `${r} ${rec[r] ?? 0}`).join(', ');
    console.log(
      `[kindNote] Grade 5: ${t.notes.length} notes on wrong options. On screen (answer revealed): shown ${t.shown}, ` +
      `hidden ${t.notes.length - t.shown} (${byRule(t.revealed)}) across ${t.hiddenQuestions} questions. ` +
      `Spoken at the miss (answer open): shown ${t.shownAtMiss} (${byRule(t.atMiss)}).`,
    );
  });

  it('counts the other grades too', () => {
    for (const grade of [2, 3, 4, 6, 7, 8, 9]) {
      const t = tally(grade);
      if (t.notes.length === 0) continue;
      for (const n of t.notes) {
        const shown = kindNote(n.note, REVEALED);
        if (shown !== null) expect(FORBIDDEN_ANYWHERE.test(shown), `${n.id} ${n.pick}`).toBe(false);
      }
      console.log(`[kindNote] Grade ${grade}: ${t.notes.length} notes, shown ${t.shown}, hidden ${t.notes.length - t.shown} across ${t.hiddenQuestions} questions.`);
    }
  });
});
