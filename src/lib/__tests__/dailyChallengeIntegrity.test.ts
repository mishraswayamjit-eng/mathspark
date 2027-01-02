import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

vi.mock('../db', () => import('../__mocks__/db'));

import { loadBank } from '../../../scripts/bank/bankRows.mjs';
import type { BankQuestion } from '../../../scripts/bank/bankRows.mjs';
import { isPastPaperSource } from '../mockTest';
import { isExtraTopicId } from '@/data/topicTree';
import plan from '@/data/dailyChallenge/plan.json';
import { DAILY_QUESTIONS, bankDailyGrades, dailyPlanIds, isBankDailyGrade } from '../dailyPlan';
import { isHeldBackQuestion } from '../heldBack';
import { hasWorkedSolution } from '../workedSolution';
import fixesJson from '@/data/questionFixes/fixes.json';

/** The steps a child is shown: the fix overlay's when it has them (src/lib/questionFixes.ts), else the bank's. */
const FIX_STEPS = fixesJson as unknown as Record<string, { steps?: unknown[] }>;
function servedSteps(q: BankQuestion): unknown {
  const fx = FIX_STEPS[q.id];
  return fx && Array.isArray(fx.steps) ? fx.steps : (q as unknown as { stepByStep?: unknown }).stepByStep;
}

// Guard for the Daily Challenge of Grades 3, 4 and 5 (Release 4, readiness item B1;
// Grade 3 added by owner decision: its stored copies held 58 stale Grade 4 keys).
// The challenge used to play its own stored copies of questions: for Grade 4,
// 41 carried an answer key the bank had since corrected and 1,440 were in no bank
// at all, so a right answer could be marked "not quite". Now each day is a list of
// bank question ids, and the question, its options and its key are read from the
// database (which the bank sync keeps equal to data/bank) when it is served and
// marked. These tests hold that in place for every day of the year.

const ROOT = path.resolve(__dirname, '..', '..', '..');
const BANK_GRADES = [3, 4, 5];
/** Grades whose bank files every question under a topic node. Grade 3's bank mostly has none. */
const NODE_GRADES = [4, 5];
const LEAP_YEAR_DAYS = 366;

const bank = loadBank(ROOT);
/** Grade of the bank folder each question is filed in, and the question. */
const byId = new Map<string, { grade: number; q: BankQuestion }>();
for (let i = 0; i < bank.questions.length; i++) {
  const m = /^data\/bank\/grade(\d+)\//.exec(bank.fileOf[i]);
  if (m) byId.set(bank.questions[i].id, { grade: Number(m[1]), q: bank.questions[i] });
}

const GENERATED_SOURCES = ['ai_generated', 'ipm_textbook'];

/** What tells a question's topic apart for the spread check: its node, else its variant stem, else its label. */
function spreadKey(q: BankQuestion | undefined): string {
  if (!q) return '';
  if (typeof q.node === 'string' && q.node) return q.node;
  const stem = /^VAR_G\d_vary_([a-z_]+?)_V\d+$/.exec(q.id);
  return stem ? `stem:${stem[1]}` : `label:${q.subTopic || ''}`;
}

/** Why this bank question may not be a Daily Challenge question of `grade`, or null. */
function problem(id: string, grade: number): string | null {
  const hit = byId.get(id);
  if (!hit) return 'is in no bank';
  if (hit.grade !== grade) return `is a Grade ${hit.grade} question`;
  const q = hit.q;
  const source = q.source || '';
  if (GENERATED_SOURCES.indexOf(source) !== -1) return `has source ${source}`;
  if (isPastPaperSource(source) || /^(PYQ_|EXT_G\d_FP_)/.test(id)) return 'is a past-paper question';
  const nodeNeeded = NODE_GRADES.indexOf(grade) !== -1;
  if (q.node !== undefined && q.node !== null && (typeof q.node !== 'string' || q.node.indexOf(`gr${grade}_`) !== 0)) {
    return 'has a topic of another grade';
  }
  if (nodeNeeded && typeof q.node !== 'string') return 'has no topic of this grade';
  if (typeof q.node === 'string' && isExtraTopicId(q.node)) return 'is in an extra-practice topic';
  const opts = Array.isArray(q.options) ? q.options.map((o) => (o && typeof o.text === 'string' ? o.text.trim() : '')) : [];
  if (opts.length !== 4 || opts.some((o) => o === '')) return 'does not have four options';
  if (['A', 'B', 'C', 'D'].indexOf(q.correctAnswer || '') === -1) return 'has no key';
  if (!q.questionText || !q.questionText.trim()) return 'has no question text';
  // After a miss the child must have a real worked solution to read (audit B9), and a
  // question whose notes contradict its key, or with two options the same, is held back.
  if (isHeldBackQuestion(id)) return 'is held back (src/data/heldBackQuestions.json)';
  if (!hasWorkedSolution(servedSteps(q))) return 'has no worked solution';
  return null;
}

describe('Daily Challenge, Grades 3, 4 and 5: every question comes from the bank', () => {
  it('builds Grades 3, 4 and 5 from the bank', () => {
    for (const g of BANK_GRADES) expect(isBankDailyGrade(g)).toBe(true);
    expect(bankDailyGrades()).toEqual(BANK_GRADES);
  });

  it('keeps no stored copy of a Grade 3, 4 or 5 challenge (no second answer key to go stale)', () => {
    const stored = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'daily-challenges.json'), 'utf-8')) as {
      challenges: Record<string, unknown[]>;
    };
    for (const g of BANK_GRADES) {
      expect(Object.keys(stored.challenges), `data/daily-challenges.json still holds Grade ${g} challenges`).not.toContain(String(g));
    }
    // And no grade is served from both places.
    for (const g of Object.keys(stored.challenges)) expect(isBankDailyGrade(Number(g))).toBe(false);
  });

  it('the plan holds question ids only, never an answer, option or question text', () => {
    expect(Object.keys(plan).sort()).toEqual(['about', 'grades', 'primaryPerDay', 'reservePerDay']);
    const grades = (plan as unknown as { grades: Record<string, unknown> }).grades;
    for (const g of Object.keys(grades)) {
      const days = grades[g];
      expect(Array.isArray(days)).toBe(true);
      for (const day of days as unknown[]) {
        expect(Array.isArray(day)).toBe(true);
        for (const id of day as unknown[]) expect(typeof id).toBe('string');
      }
    }
  });

  for (const grade of BANK_GRADES) {
    it(`Grade ${grade}: every day of a leap year resolves to bank questions the app may serve`, () => {
      const problems: string[] = [];
      for (let day = 1; day <= LEAP_YEAR_DAYS; day++) {
        const ids = dailyPlanIds(grade, day);
        if (!ids) { problems.push(`day ${day}: no plan`); continue; }
        if (ids.length < DAILY_QUESTIONS + 1) problems.push(`day ${day}: ${ids.length} ids, no reserve`);
        if (new Set(ids).size !== ids.length) problems.push(`day ${day}: a question twice`);
        for (const id of ids) {
          const why = problem(id, grade);
          if (why) problems.push(`day ${day}: ${id} ${why}`);
        }
        // A spread: the day's questions come from five different topics. Grade 3 questions
        // mostly have no node: their id stem or label stands in (one label never spans
        // two of build.py's families, so five families give five different labels).
        const nodes = new Set(ids.slice(0, DAILY_QUESTIONS).map((id) => spreadKey(byId.get(id)?.q)));
        if (nodes.size !== DAILY_QUESTIONS) problems.push(`day ${day}: only ${nodes.size} topics`);
      }
      expect(problems.slice(0, 20)).toEqual([]);
    });
  }

  it('day 366 is its own day, and the plan goes round a year', () => {
    for (const g of BANK_GRADES) {
      expect(dailyPlanIds(g, 366)).not.toEqual(dailyPlanIds(g, 365));
      expect(dailyPlanIds(g, 367)).toEqual(dailyPlanIds(g, 1));
    }
    expect(dailyPlanIds(6, 1)).toBeNull();
  });

  it('would have caught the old stored copies (the checker refuses their known faults)', () => {
    // Old Grade 4 item ids: a stale copy in no bank, and past-paper questions.
    expect(problem('NOT_A_BANK_ID_123', 4)).toBe('is in no bank');
    expect(problem('EXT_G4_FP_2025_026', 4)).toBe('is a past-paper question');
    // A Grade 6 question inside a Grade 5 day (the old Grade 5 file held 363).
    const g6 = bank.questions.find((q, i) => bank.fileOf[i].indexOf('data/bank/grade6/') === 0);
    if (g6) expect(problem(g6.id, 5)).toBe('is a Grade 6 question');
  });
});
