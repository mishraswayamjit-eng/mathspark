import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { kindNoteRule } from '@/lib/kindNote';
import { isPastPaperSource } from '@/lib/mockTest';

/**
 * A Grade 5 child who is stuck always has a worked solution to read, and a note for the option
 * they chose (owner report, 1 Jan 2027: 444 generated questions had neither). The steps and notes
 * of the generated rows are written by scripts/fixes/g5_var_steps.py.
 *
 * Reads data/bank/grade5 only. No database.
 */

interface BankRow {
  id: string;
  source: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
  stepByStep?: Array<{ text?: string }>;
  misconceptions?: Record<string, string>;
}

const DIR = path.join(process.cwd(), 'data', 'bank', 'grade5');
const ROWS: BankRow[] = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => JSON.parse(readFileSync(path.join(DIR, f), 'utf8')) as BankRow[]);

const hasSteps = (r: BankRow) => (r.stepByStep ?? []).some((s) => (s.text ?? '').trim() !== '');
const hasNotes = (r: BankRow) => Object.values(r.misconceptions ?? {}).some((n) => (n ?? '').trim() !== '');
const keyedText = (r: BankRow) => r.options['ABCD'.indexOf(r.correctAnswer)]?.text ?? '';

/**
 * Past-paper rows (g5_final_*) without notes. All 346 had none until their notes were written by
 * hand (scripts/fixes/g5_paper_notes.py, records in scripts/fixes/g5_paper_notes/). This number
 * may only go down.
 */
const PAST_PAPER_ROWS_WITHOUT_NOTES = 0;

describe('Grade 5 bank: every question can be explained', () => {
  it('reads the bank', () => {
    expect(ROWS.length).toBeGreaterThan(3000);
  });

  it('every Grade 5 question has a worked solution', () => {
    const missing = ROWS.filter((r) => !hasSteps(r)).map((r) => r.id);
    expect(missing).toEqual([]);
  });

  it('every Grade 5 question that is not a real past paper has mistake notes', () => {
    const missing = ROWS.filter((r) => !hasNotes(r) && !isPastPaperSource(r.source)).map((r) => r.id);
    expect(missing).toEqual([]);
  });

  it('past-paper rows without notes do not grow', () => {
    const count = ROWS.filter((r) => !hasNotes(r) && isPastPaperSource(r.source)).length;
    expect(count).toBeLessThanOrEqual(PAST_PAPER_ROWS_WITHOUT_NOTES);
  });

  it('the past-paper rows have a note for every option, and the gate shows each one', () => {
    const papers = ROWS.filter((r) => r.source.startsWith('g5_final_'));
    expect(papers.length).toBe(346);
    const hidden: string[] = [];
    for (const r of papers) {
      for (const letter of ['A', 'B', 'C', 'D']) {
        const note = r.misconceptions?.[letter] ?? '';
        expect(note.trim(), `${r.id} ${letter}`).not.toBe('');
        // A wrong option's note is shown while the question is still open, so it must never
        // state the keyed answer; the keyed option's note is read once the answer is on screen.
        const rule =
          letter === r.correctAnswer
            ? kindNoteRule(note, { revealed: true })
            : kindNoteRule(note, { revealed: false, answerText: keyedText(r) });
        if (rule !== null) hidden.push(`${r.id} ${letter}: ${rule}`);
      }
    }
    expect(hidden).toEqual([]);
  });

  it('the generated rows have a note for every option, and the gate shows each one while the question is open', () => {
    const generated = ROWS.filter((r) => r.source === 'auto_generated_v2' || r.id === 'IPM2020_G5_Q01');
    // 445 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(generated.length).toBe(312);
    const hidden: string[] = [];
    for (const r of generated) {
      for (const letter of ['A', 'B', 'C', 'D']) {
        const note = r.misconceptions?.[letter] ?? '';
        expect(note.trim(), `${r.id} ${letter}`).not.toBe('');
        if (letter === r.correctAnswer) continue;
        const rule = kindNoteRule(note, { revealed: false, answerText: keyedText(r) });
        if (rule !== null) hidden.push(`${r.id} ${letter}: ${rule}`);
      }
    }
    expect(hidden).toEqual([]);
  });
});
