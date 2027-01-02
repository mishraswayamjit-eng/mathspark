/**
 * The Grade 4 gate (src/lib/living/g4Gate.ts): the extra rules a Grade 4 scene must pass, on top
 * of its board's own truth checks, before a Grade 4 child sees it. Each rule is pinned on a real
 * question it refuses, and the same round's extensions (place board given sums, ladder glasses
 * per litre, gr5_operations1 borrowed for Time, Data and Counting) on real questions they serve.
 * Grade 5 is untouched: its census and guards are pinned elsewhere (livingCensus, livingGrade5Unchanged).
 *
 * No database, no model.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';
import { G4_DISALLOWED_WORDS, G4_MIN_HANDBACK_STEPS, g4GateProblems, workingSteps } from '@/lib/living/g4Gate';
import { placeFromLesson } from '@/lib/living/place/fromLesson';
import { boardOf, livingLessonFor, livingLessonInChapter } from '@/lib/living/registry';

const OPEN = [4, 5] as const;

interface Row {
  id: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

function question(id: string, node: string): { node: string; beats: TeachBeat[]; keyed: string } {
  const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade4', `${node}.json`), 'utf8')) as Row[];
  const row = rows.find((r) => r.id === id);
  if (!row) throw new Error(`${id} is not in ${node}`);
  const lesson = teachFor(id);
  if (!lesson) throw new Error(`no lesson for ${id}`);
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return { node: row.node ?? node, beats: lesson.beats, keyed: opt.text };
}

/** The scene a Grade 5 chapter's boards make with no Grade 4 gate, and what the gate says of it. */
function ungated(id: string, node: string, chapter: string) {
  const q = question(id, node);
  const lesson = livingLessonInChapter(chapter, id, q.beats, q.keyed);
  return { q, lesson, problems: lesson ? g4GateProblems(lesson, q.beats) : [] };
}

function served(id: string, node: string) {
  const q = question(id, node);
  return livingLessonFor(q.node, id, q.beats, q.keyed, OPEN);
}

describe('Grade 4 words', () => {
  it('refuses words above Grade 4 and keeps the ones Grade 4 uses', () => {
    for (const w of ['the variable x', 'its coefficient', 'transpose 5', 'transposing', 'two integers', 'a negative number', 'LHS and RHS', 'the reciprocal', 'substitute a = 3', 'cube of 4']) {
      expect(G4_DISALLOWED_WORDS.some((re) => re.test(w)), w).toBe(true);
    }
    for (const w of ['the equation', 'like terms', 'each term', 'take away 5 from both sides', 'the square of 12', 'a number', 'the unknown']) {
      expect(G4_DISALLOWED_WORDS.some((re) => re.test(w)), w).toBe(false);
    }
  });
});

describe('no negative numbers on a Grade 4 board', () => {
  it('refuses an equations scene whose working shows a negative number', () => {
    const { lesson, problems } = ungated('G4A_EQUATIONS_025', 'gr4_equations', 'gr5_equations');
    expect(lesson).not.toBeNull();
    if (lesson) expect(boardOf(lesson.scene)?.problems(lesson.scene)).toEqual([]);
    expect(problems.join(' ')).toMatch(/negative number shown/);
    expect(served('G4A_EQUATIONS_025', 'gr4_equations')).toBeNull();
  });

  it('the order-of-operations board offers Grade 4 no wrong-order choice below zero', () => {
    const lesson = served('BOOST_EXT_G4_FP_2019_020_07', 'gr4_operations');
    expect(lesson).not.toBeNull();
    if (!lesson) return;
    expect(lesson.scene.board).toBe('expr');
    expect(JSON.stringify(lesson.scene)).not.toMatch(/\(−|\(-/);
    expect(g4GateProblems(lesson, question('BOOST_EXT_G4_FP_2019_020_07', 'gr4_operations').beats)).toEqual([]);
  });
});

describe('enough working before a hand-back', () => {
  it(`refuses a hand-back with fewer than ${G4_MIN_HANDBACK_STEPS} steps of working`, () => {
    const { lesson, problems } = ungated('G4A_UNITS_013', 'gr4_units', 'gr5_measurement');
    expect(lesson).not.toBeNull();
    if (!lesson) return;
    expect(lesson.after.length).toBeGreaterThan(0);
    expect(workingSteps(lesson.scene)).toBeLessThan(G4_MIN_HANDBACK_STEPS);
    expect(problems.join(' ')).toMatch(/hand-back after 1 step/);
    expect(served('G4A_UNITS_013', 'gr4_units')).toBeNull();
  });
});

describe('not only the last step', () => {
  it('"98 + 47" is now the column sum of the question, not "130 + 15" from the lesson’s tens and ones', () => {
    const lesson = served('Q_CH06_016_V08', 'gr4_operations');
    expect(lesson?.scene.board).toBe('place');
    expect((lesson?.scene as { title?: string }).title).toBe('98 + 47 = 145');
  });

  it('refuses a place scene that only adds up numbers the lesson worked out, including from a fraction', () => {
    // Under a Grade 4 id the place board already skips such a scene, so ask it as a Grade 5 id would.
    const q = question('PYQ_2018_Q18', 'gr4_time');
    const lesson = placeFromLesson('LAST_STEP_CHECK', q.beats, q.keyed);
    expect((lesson?.scene as { title?: string } | undefined)?.title).toBe('3 + 0.75 = 3.75');
    if (lesson) expect(g4GateProblems(lesson, q.beats).join(' ')).toMatch(/last step only: starts from 0\.75/);
    expect(served('PYQ_2018_Q18', 'gr4_time')).toBeNull();
  });
});

describe('the extensions of the same round', () => {
  it('the ladder works litres into glasses per litre for Grade 4 drums and tanks', () => {
    for (const id of ['VAR2_EXT_G4_FP_2017_004_02', 'VAR2_EXT_G4_FP_2017_010_02', 'VAR2_EXT_G4_FP_2018_039_02', 'VAR2_EXT_G4_FP_2021_009_02', 'VAR2_EXT_G4_FP_2025_015_02']) {
      const lesson = served(id, 'gr4_units');
      expect(lesson?.scene.board, id).toBe('ladder');
      expect((lesson?.scene as { title?: string }).title, id).toMatch(/litres in glasses/);
      if (lesson) expect(boardOf(lesson.scene)?.problems(lesson.scene), id).toEqual([]);
    }
  });

  it('days between two dates in Grade 4 Time now play on the time board (gr5_measurement, tried before gr5_operations1)', () => {
    // These two were served by the expressions board as one sum; the time board's calendar
    // (src/lib/living/time/) teaches them month by month and now takes them first.
    for (const id of ['G4A_TIME_012', 'Q_CH17_020']) {
      const lesson = served(id, 'gr4_time');
      expect(lesson?.scene.board, id).toBe('time');
      if (!lesson) continue;
      expect(lesson.after, id).toEqual([]);
      expect(boardOf(lesson.scene)?.problems(lesson.scene), id).toEqual([]);
    }
  });

  it('Data and Counting borrow gr5_operations1, where the working is one expression', () => {
    const cases: Array<[string, string, string]> = [
      ['BOOST_EXT_G4_FP_2016_032_06', 'gr4_data', '(44 + 26 + 51 + 56 + 48) ÷ 5'],
      ['G4A_COUNTING_003', 'gr4_counting', '40 ÷ 5 + 1'],
      ['G4A_COUNTING_023', 'gr4_counting', '(200 − 100) ÷ 10 + 1'],
    ];
    for (const [id, node, first] of cases) {
      const lesson = served(id, node);
      expect(lesson?.scene.board, id).toBe('expr');
      if (!lesson) continue;
      expect(lesson.after, id).toEqual([]);
      expect((lesson.scene as unknown as { lines: Array<{ text: string }> }).lines[0].text, id).toBe(first);
      expect(boardOf(lesson.scene)?.problems(lesson.scene), id).toEqual([]);
    }
  });
});
