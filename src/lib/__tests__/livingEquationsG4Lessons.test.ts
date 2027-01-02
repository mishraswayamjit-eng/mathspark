/**
 * Grade 4 equations word problems that now write their equation (design/living-maths/G4-PLAN.md,
 * section 5, Phase 2 agent G).
 *
 * About 30 Grade 4 lessons solved a word problem by working backwards in plain sums and never
 * wrote the equation, so the equations board (which reads the lesson's equation line) could not
 * serve them. Each now has one extra board line, the equation (`3b + 2 = 14`), written offline in
 * scripts/teach/gen/g4_gr4_equations_hand_*.py and checked by scripts/teach/validate.py, before
 * the working it already had. Nothing here changes the board.
 *
 * With Grade 4 open (LIVING_GRADES=5,4) this pins, for every one of them the Grade 4 gate does
 * not refuse (GATED lists those it does):
 *   - the equations board serves it, from the lesson's own equation line, through the borrowed
 *     Grade 5 equations chapter;
 *   - the scene passes sceneProblems() with nothing found;
 *   - it ends on the keyed answer, or (when the question asks for more than the letter) the lesson
 *     writes "<letter> = <value>" and its own remaining beats end on the keyed answer;
 *   - the new beat's words use only numbers in the question or already on the board, and no word a
 *     child must never hear from us.
 * And over every Grade 4 equations question: each served scene passes its board's truth checks and
 * agrees with the keyed answer, and nothing is served with the default switches.
 *
 *   G4_EQ_DUMP=<file>  also writes each new Living lesson as the child would hear it (for reading).
 *
 * No database, no model.
 */

import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';
import { boardOf, livingLessonInChapter, livingLessonWithChapter } from '@/lib/living/registry';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { DEFAULT_LIVING_GRADES } from '@/lib/living/grades';
import { evaluate, solveLinear } from '@/lib/living/equation';
import { keyedIs, numbersIn, close } from '@/lib/living/lessonParts';
import { tidyEquation } from '@/lib/living/fromLesson';
import { livingPlan } from '@/lib/living/beats';
import type { FlowScene } from '@/lib/living/flow';
import { isMovedToGrade4 } from '@/lib/living/movedToGrade4';

const OPEN = [4, 5] as const;
const NODE = 'gr4_equations';

/**
 * The lessons that gained the equation: question id → the equation line, the letter's value, and
 * whether the scene ends on the keyed answer ('keyed') or hands back to the lesson ('hand-back').
 */
const ADDED: Record<string, { equation: string; value: number; ends: 'keyed' | 'hand-back' }> = {
  EXT_G4_FP_2021_028: { equation: 's + (s + 8) = 16', value: 4, ends: 'hand-back' },
  EXT_G4_FP_2023_006: { equation: '97 − p = 2(11 + p)', value: 25, ends: 'keyed' },
  EXT_G4_FP_2024_028: { equation: 'n + (n + 2) = 16', value: 7, ends: 'hand-back' },
  EXT_G4_WS2_CH14_008: { equation: 'n + (n + 1) = 25', value: 12, ends: 'keyed' },
  G4A_EQUATIONS_001: { equation: '4(n + 6) = 60', value: 9, ends: 'keyed' },
  G4A_EQUATIONS_002: { equation: 'k + 2k = 96', value: 32, ends: 'keyed' },
  G4A_EQUATIONS_004: { equation: '2(15 + b) = 46', value: 8, ends: 'keyed' },
  G4A_EQUATIONS_005: { equation: '3b + 2 = 14', value: 4, ends: 'keyed' },
  G4A_EQUATIONS_006: { equation: '3t = t + 24', value: 12, ends: 'keyed' },
  G4A_EQUATIONS_007: { equation: '5p + 35 = 100', value: 13, ends: 'keyed' },
  G4A_EQUATIONS_008: { equation: '30 + 12(k − 1) = 90', value: 6, ends: 'keyed' },
  G4A_EQUATIONS_011: { equation: '2h + 24 = 44', value: 10, ends: 'keyed' },
  G4A_EQUATIONS_014: { equation: '5t + 3 = 2t + 18', value: 5, ends: 'keyed' },
  G4A_EQUATIONS_015: { equation: '52 − s = 28 + s', value: 12, ends: 'keyed' },
  G4A_EQUATIONS_016: { equation: '4c + 3(10 − c) = 34', value: 4, ends: 'keyed' },
  G4A_EQUATIONS_017: { equation: 'b + 2b + (b + 5) = 45', value: 10, ends: 'keyed' },
  G4A_EQUATIONS_018: { equation: '2b + 3 + b = 24', value: 7, ends: 'hand-back' },
  G4A_EQUATIONS_019: { equation: '3n + 14 = 4n + 2', value: 12, ends: 'keyed' },
  G4A_EQUATIONS_023: { equation: '4s + 5 = 3(s + 5)', value: 10, ends: 'keyed' },
  G4A_EQUATIONS_025: { equation: '5w − 2(20 − w) = 65', value: 15, ends: 'keyed' },
  G4A_EQUATIONS_029: { equation: 'n − 36 = 86 − n', value: 61, ends: 'keyed' },
  G4A_EQUATIONS_033: { equation: '30 + y = 3(6 + y)', value: 6, ends: 'keyed' },
  // Already wrote "21 = 3 × p"; it gained only the line where it reaches p = 7.
  PYQ_2016_Q07: { equation: '21 = 3p', value: 7, ends: 'hand-back' },
  PYQ_2016_Q16: { equation: 'b + 3b = 24', value: 6, ends: 'hand-back' },
  PYQ_2018_Q10: { equation: 'm + (m + 21) = 105', value: 42, ends: 'hand-back' },
  PYQ_2018_Q31: { equation: 'f + f + 2 + f + 4 + f + 6 = 100', value: 22, ends: 'hand-back' },
  Q_CH14_018: { equation: '8 + n = 23', value: 15, ends: 'keyed' },
  Q_CH14_021: { equation: '2b + 3 = 17', value: 7, ends: 'keyed' },
  Q_CH14_023: { equation: 'm − 45 = 78', value: 123, ends: 'keyed' },
  Q_CH14_025: { equation: '(m − 1) + m + (m + 1) = 36', value: 12, ends: 'hand-back' },
};

/**
 * Lessons above that the Grade 4 gate (src/lib/living/g4Gate.ts, 1 Jan 2027) now refuses, with
 * why: their working shows a negative number, or the scene hands back after one step. Each still
 * gets a true scene without the gate; for Grade 4 the ordinary lesson plays instead.
 */
const GATED: Record<string, string> = {
  G4A_EQUATIONS_008: 'negative number shown',
  G4A_EQUATIONS_016: 'negative number shown',
  G4A_EQUATIONS_025: 'negative number shown',
  PYQ_2016_Q07: 'hand-back after 1 step',
};

/**
 * Grade 4 equations questions the equations board serves besides the lessons above (79 before the
 * gate; it refused 6 of them), and in all (109 before the gate, 99 with it).
 */
const SERVED_BEFORE = 73;
const SERVED_AFTER = 99;
/**
 * Questions authored after these lessons (ids G4_C_, 1 Jan 2027), each with its own lesson: 40, of
 * which the board serves 37 with the Grade 4 gate. The gate refuses G4_C_EQUATIONS_017, _018 and
 * _019 (the board's check writes a negative number, "4 × (−5)"); the ordinary lesson plays for those.
 */
const AUTHORED_LATER = /^G4_C_/;
const AUTHORED_LATER_SERVED = 37;
/**
 * Grade 5 questions moved down to Grade 4 on 2 Jan 2027 (scripts/fixes/g5_below_grade.py; they keep
 * their ids, src/lib/living/movedToGrade4.ts): 3 moved to Equations, and the board serves 2.
 */
const MOVED_SERVED = 2;

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;

interface Row {
  id: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const ROWS: Row[] = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade4', `${NODE}.json`), 'utf8'));
const keyedOf = (r: Row) => (r.options.find((o) => o.id === r.correctAnswer) ?? r.options['ABCD'.indexOf(r.correctAnswer)]).text;
const rowOf = (id: string) => ROWS.find((r) => r.id === id) as Row;

function beatsOf(id: string): TeachBeat[] {
  const t = teachFor(id);
  if (!t) throw new Error(`no lesson for ${id}`);
  return t.beats;
}

/** The beat that writes the equation line (by its text, as the board reads it). */
function equationBeat(beats: TeachBeat[], equation: string): number {
  return beats.findIndex((b) => (b.board ?? []).some((op) => op.op === 'write' && tidyEquation(op.text) === equation));
}

describe('Grade 4 equations lessons that write their equation', () => {
  it('lists real Grade 4 equations questions, each with a lesson', () => {
    for (const id of Object.keys(ADDED)) {
      expect(rowOf(id), id).toBeDefined();
      expect(teachFor(id), id).toBeDefined();
    }
  });

  it('each equation is true at its value, and that is its only solution', () => {
    for (const [id, { equation, value }] of Object.entries(ADDED)) {
      const letter = (/[a-z]/.exec(equation) as RegExpExecArray)[0];
      const [l, r] = equation.split('=');
      expect(close(evaluate(l, letter, value), evaluate(r, letter, value)), id).toBe(true);
      const only = solveLinear(equation, letter);
      expect(only !== null && close(only, value), id).toBe(true);
    }
  });

  it('the new beat says only numbers in the question or already on the board, and no banned word', () => {
    for (const [id, { equation }] of Object.entries(ADDED)) {
      const beats = beatsOf(id);
      const at = equationBeat(beats, equation);
      expect(at, id).toBeGreaterThanOrEqual(0);
      const grounded = new Set(numbersIn(rowOf(id).questionText));
      for (const b of beats.slice(0, at + 1)) {
        for (const op of b.board ?? []) if (op.op === 'write') numbersIn(op.text).forEach((n) => grounded.add(n));
      }
      const say = beats[at].say;
      expect(FORBIDDEN.test(say), id).toBe(false);
      for (const n of numbersIn(say)) expect(grounded.has(n) || (n >= 0 && n <= 10), `${id} says ${n}`).toBe(true);
    }
  });

  it('the gated ones still get a true scene without the Grade 4 gate, and none with it', () => {
    for (const [id, why] of Object.entries(GATED)) {
      expect(ADDED[id], id).toBeDefined();
      const beats = beatsOf(id);
      const keyed = keyedOf(rowOf(id));
      expect(livingLessonWithChapter(NODE, id, beats, keyed, OPEN), id).toBeNull();
      const ungated = livingLessonInChapter('gr5_equations', id, beats, keyed);
      expect(ungated, id).not.toBeNull();
      if (!ungated) continue;
      expect(boardOf(ungated.scene)?.problems(ungated.scene), id).toEqual([]);
      const problems = g4GateProblems(ungated, beats);
      expect(problems.length, id).toBeGreaterThan(0);
      expect(problems.join(' '), id).toContain(why.split(' after')[0]);
    }
  });

  it('with LIVING_GRADES=5,4 the equations board serves each from its equation, truthfully', () => {
    for (const [id, { equation, value, ends }] of Object.entries(ADDED)) {
      if (GATED[id]) continue;
      const beats = beatsOf(id);
      const keyed = keyedOf(rowOf(id));
      const found = livingLessonWithChapter(NODE, id, beats, keyed, OPEN);
      expect(found, id).not.toBeNull();
      if (!found) continue;
      expect(found.chapter, id).toBe('gr5_equations');
      const scene = found.lesson.scene as FlowScene;
      expect(scene.board ?? 'flow', id).toBe('flow');
      expect(boardOf(scene)?.problems(scene), id).toEqual([]);
      expect(scene.lines[0].text, id).toBe(equation);
      expect(scene.check.value, id).toBe(value);
      // The scene starts on the equation's beat: the story before it plays as written.
      expect(found.lesson.intro.length, id).toBe(equationBeat(beats, equation));
      if (ends === 'keyed') {
        expect(keyedIs(keyed, value) || (scene.finish !== undefined && keyedIs(keyed, scene.finish.value)), id).toBe(true);
        expect(found.lesson.after, id).toEqual([]);
      } else {
        expect(keyedIs(keyed, value), id).toBe(false);
        expect(found.lesson.after.length, id).toBeGreaterThan(0);
        // The lesson's own ending writes the keyed answer.
        const answers = found.lesson.after.flatMap((b) => (b.board ?? []).filter((op) => op.op === 'write' && op.tone === 'answer'));
        expect(answers.length, id).toBeGreaterThan(0);
        const keyedNumbers = numbersIn(keyed);
        const written = numbersIn(answers.map((op) => (op.op === 'write' ? op.text : '')).join(' '));
        for (const n of keyedNumbers) expect(written, id).toContain(n);
      }
    }
  });

  it('every Grade 4 equations question the board serves passes its truth checks and agrees with the key', () => {
    let served = 0;
    let later = 0;
    let moved = 0;
    let borrowed = 0;
    for (const r of ROWS) {
      const t = teachFor(r.id);
      if (!t) continue;
      const keyed = keyedOf(r);
      const found = livingLessonWithChapter(NODE, r.id, t.beats, keyed, OPEN);
      if (!found) continue;
      // Since r43, a lesson the equations board refuses may play on the expressions board through
      // gr5_algebra (src/lib/living/borrowed.ts): held to that board's truth checks and the key here,
      // and left out of this file's equations-board counts.
      if (found.chapter !== 'gr5_equations') {
        expect(found.chapter, r.id).toBe('gr5_algebra');
        const other = boardOf(found.lesson.scene);
        expect(other?.board, r.id).toBe('expr');
        expect(other ? other.problems(found.lesson.scene) : ['no board'], r.id).toEqual([]);
        expect(g4GateProblems(found.lesson, t.beats), r.id).toEqual([]);
        borrowed++;
        continue;
      }
      served++;
      if (AUTHORED_LATER.test(r.id)) later++;
      if (isMovedToGrade4(r.id)) moved++;
      const scene = found.lesson.scene;
      const board = boardOf(scene);
      expect(board ? board.problems(scene) : ['no board'], r.id).toEqual([]);
      if (found.lesson.after.length === 0) {
        const flow = scene as FlowScene;
        const reaches = keyedIs(keyed, flow.check.value) || (flow.finish !== undefined && keyedIs(keyed, flow.finish.value));
        expect(reaches, r.id).toBe(true);
      }
    }
    expect(served).toBeGreaterThanOrEqual(SERVED_AFTER + AUTHORED_LATER_SERVED + MOVED_SERVED);
    expect(later).toBe(AUTHORED_LATER_SERVED);
    expect(moved).toBe(MOVED_SERVED);
    expect(served - (Object.keys(ADDED).length - Object.keys(GATED).length) - later - moved).toBe(SERVED_BEFORE);
    expect(borrowed).toBeGreaterThanOrEqual(5);
  });

  it('with the default switches, none of them is served', () => {
    for (const id of Object.keys(ADDED)) {
      expect(livingLessonWithChapter(NODE, id, beatsOf(id), keyedOf(rowOf(id)), DEFAULT_LIVING_GRADES), id).toBeNull();
    }
  });

  it('writes the lessons as heard only when asked', () => {
    const file = process.env.G4_EQ_DUMP;
    if (!file) return;
    const out: string[] = [];
    for (const id of Object.keys(ADDED)) {
      const r = rowOf(id);
      const found = livingLessonWithChapter(NODE, id, beatsOf(id), keyedOf(r), OPEN);
      if (!found) continue;
      const plan = livingPlan(found.lesson);
      out.push('='.repeat(90), `${id}  key: ${keyedOf(r)}`, `Q: ${r.questionText}`);
      out.push(`SCENE: ${(found.lesson.scene as FlowScene).lines.map((l) => l.text).join('  |  ')}`);
      plan.beats.forEach((b, i) => {
        out.push(`${String(i).padStart(2)} [${plan.parts[i]}] ${b.say}`);
        if (b.ask && b.ask.kind === 'choose') out.push(`     ASK ${b.ask.choices.join(' / ')}  (ifNot: ${b.ask.ifNot})`);
        for (const op of b.board ?? []) if (op.op === 'write' && plan.parts[i] !== 'scene') out.push(`     WRITE ${op.text}`);
      });
    }
    writeFileSync(file, out.join('\n') + '\n');
  });
});
