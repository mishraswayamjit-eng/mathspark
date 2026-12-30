import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { buildCompareScene, buildExpressionScene, buildGapScene } from '@/lib/living/expr/build';
import { exprProblems } from '@/lib/living/expr/checks';
import { exprFromLesson } from '@/lib/living/expr/fromLesson';
import type { ExprFrame, ExprScene } from '@/lib/living/expr/types';
import { livingLessonFor } from '@/lib/living/registry';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import type { LivingLesson } from '@/lib/living/lessonParts';

/**
 * Integers, round two (design/living-maths/boards/integers-round2.md): later moves on the
 * number line (a strip that goes up in 5s when the numbers are big), the gap between a point
 * below 0 and a point above it, and comparing integers by where they sit on the line.
 *
 * The independent check at the end shares no code with the board: it reads the numbers out of
 * each question's own words, works the question out with plain whole-number sums, and checks
 * that the scene, every hop on its strip and the keyed answer all agree with it.
 */

interface BankQuestion {
  id: string;
  questionText: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;
const QUESTIONS = new Map<string, BankQuestion>(
  (JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', 'gr5_integers.json'), 'utf8')) as BankQuestion[]).map((q) => [q.id, q]),
);

function correctText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

function clone(scene: ExprScene): ExprScene {
  return JSON.parse(JSON.stringify(scene)) as ExprScene;
}

function frames(scene: ExprScene): ExprFrame[] {
  return scene.lines.flatMap((l) => l.frames);
}

/** The questions this round newly serves, by shape. */
const NEW = {
  moves: [
    'AIGEN_grade5_39019d6e-4c53-4541-8e62-f8b666ac09c8',
    'AIGEN_grade5_5336bb01-0415-4af0-b4d2-16627a35d178',
    'AIGEN_grade5_7ce5f74f-2dde-4f4d-b009-c93316191955',
    'G5A_INTEGERS_001',
    'G5A_INTEGERS_010',
    'G5A_INTEGERS_018',
  ],
  gaps: [
    'AIGEN_grade5_687b6c4c-97ad-46c2-ac11-82b0270c6447',
    'AIGEN_grade5_cd575693-1598-4372-9b86-9dd65817d191',
    'AIGEN_grade5_fc8a2b52-f41b-4ef5-9079-9086af9a7e47',
    'G5A_INTEGERS_004',
    'G5A_INTEGERS_007',
  ],
  compares: ['G5A_INTEGERS_011', 'G5A_INTEGERS_017', 'G5A_INTEGERS_020'],
};
const ALL_NEW = [...NEW.moves, ...NEW.gaps, ...NEW.compares];

function served(id: string) {
  const q = QUESTIONS.get(id);
  const lesson = LESSONS[id];
  if (!q || !lesson) throw new Error(`${id}: no question or lesson`);
  const living = livingLessonFor('gr5_integers', id, lesson.beats, correctText(q));
  if (!living || living.scene.board !== 'expr') throw new Error(`${id}: not served by the expressions board`);
  return { q, beats: lesson.beats, living: living as LivingLesson<ExprScene> };
}

describe('integers round two: every newly served scene', () => {
  for (const id of ALL_NEW) {
    it(`${id} is served, passes every truth rule, and is kind`, () => {
      const { beats, living } = served(id);
      expect(exprProblems(living.scene)).toEqual([]);
      expect(living.scene.numberLine).toBeDefined();
      expect(living.intro).toEqual(beats.slice(0, living.intro.length));
      if (living.after.length > 0) {
        expect(living.after).toEqual(beats.slice(beats.length - living.after.length));
        // Where we got to, never "the answer".
        expect(frames(living.scene).some((f) => /answer is/.test(f.say))).toBe(false);
      }
      for (const line of livingSpokenLines(livingPlan(living))) expect(line).not.toMatch(FORBIDDEN);
    });
  }

  it('the refused shapes stay refused', () => {
    // Crossings-out and sign reasoning, both directions, a floor the plain line cannot show,
    // a letter key, notation questions: see the design note.
    for (const id of ['G5A_INTEGERS_002', 'G5A_INTEGERS_003', 'G5A_INTEGERS_005', 'G5A_INTEGERS_006', 'G5A_INTEGERS_012', 'G5A_INTEGERS_013']) {
      const q = QUESTIONS.get(id);
      const lesson = LESSONS[id];
      if (!q || !lesson) continue;
      expect(exprFromLesson(id, lesson.beats, correctText(q), 'gr5_integers'), id).toBeNull();
    }
  });
});

// ---------------------------------------------------------------------------------------------
// The truth rules bite: each new rule catches a broken scene.

function caught(scene: ExprScene, edit: (s: ExprScene) => void, why: RegExp) {
  const s = clone(scene);
  edit(s);
  const problems = exprProblems(s);
  expect(problems.some((p) => why.test(p)), problems.join('; ') || 'no problems found').toBe(true);
}

describe('rule 13 on a scaled strip (marks going up in 5s or more)', () => {
  const scene = buildExpressionScene({ id: 'scaled', start: '100 − 115', integers: true, scale: true, reach: true });
  it('builds a strip in 5s, which the plain strip cannot fit', () => {
    expect(scene).not.toBeNull();
    if (!scene) return;
    expect(exprProblems(scene)).toEqual([]);
    expect(scene.numberLine?.step).toBe(5);
    expect(buildExpressionScene({ id: 'plain', start: '100 − 115', integers: true })).toBeNull();
  });
  if (!scene) return;
  it('a strip whose marks miss a place the marker goes', () => caught(scene, (s) => { if (s.numberLine) s.numberLine = { min: -25, max: 100, step: 25 }; }, /not on a tick/));
  it('a tutor who says the marks go up in a different step', () => caught(scene, (s) => {
    const f = frames(s).find((x) => /each mark is/.test(x.say));
    if (f) f.say = f.say.replace(/each mark is \d+/, 'each mark is 10');
  }, /does not say so once/));
  it('a tutor who never says what a mark is worth', () => caught(scene, (s) => {
    const f = frames(s).find((x) => /each mark is/.test(x.say));
    if (f) f.say = f.say.replace(/ Here each mark is \d+ more than the one before\./, '');
  }, /does not say so once/));
  it('a scale said on a strip that goes up in ones', () => {
    const plain = buildExpressionScene({ id: 'p', start: '4 − 10', integers: true });
    expect(plain).not.toBeNull();
    if (plain) caught(plain, (s) => { s.lines[0].frames[0].say += ' Here each mark is 5 more than the one before.'; }, /gives a scale/);
  });
  it('a hop not as long as its number on the scaled strip', () => caught(scene, (s) => {
    const f = frames(s).find((x) => x.hop);
    if (f?.hop) f.hop = { ...f.hop, to: '5', by: '−95' };
  }, /lands on|length or way|labelled/));
});

describe('rule 18: a gap scene', () => {
  const scene = buildGapScene({ id: 'gap', low: '−8', high: '14' });
  it('builds and passes', () => {
    expect(scene).not.toBeNull();
    if (scene) expect(exprProblems(scene)).toEqual([]);
    expect(buildGapScene({ id: 'g', low: '3', high: '14' })).toBeNull();
    expect(buildGapScene({ id: 'g', low: '−2.5', high: '14' })).toBeNull();
    // A long gap goes on a strip in 5s, and still passes.
    const wide = buildGapScene({ id: 'g', low: '−30', high: '30' });
    expect(wide?.numberLine?.step).toBe(5);
    if (wide) expect(exprProblems(wide)).toEqual([]);
  });
  if (!scene) return;
  const hop = (s: ExprScene, k: number) => frames(s).filter((f) => f.hop)[k];
  it('a hop longer than its number', () => caught(scene, (s) => { const f = hop(s, 1); if (f.hop) f.hop = { from: '0', to: '15', by: '+15' }; }, /does not go from 0 to 14/));
  it('a hop the wrong way', () => caught(scene, (s) => { const f = hop(s, 0); if (f.hop) f.hop = { from: '−8', to: '−16', by: '−8' }; }, /does not go from −8 to 0|hop 1/));
  it('a hop labelled with the wrong steps', () => caught(scene, (s) => { const f = hop(s, 0); if (f.hop) f.hop.by = '+7'; }, /not labelled with its steps/));
  it('a pin in the wrong place', () => caught(scene, (s) => { const f = frames(s).find((x) => x.pins); if (f) f.pins = ['−8', '13']; }, /pins are not at the two ends/));
  it('the pins put down twice', () => caught(scene, (s) => { s.lines[1].frames[0].pins = ['−8', '14']; }, /pinned once/));
  it('a start line that is not the two distances from 0', () => caught(scene, (s) => {
    const t = s.lines[0].tokens[2];
    if (t.kind === 'num') t.text = '13';
    s.lines[0].text = s.lines[0].text.replace('14', '13');
  }, /two distances from 0|not worth the same/));
  it('a marker that starts at 0', () => caught(scene, (s) => { const f = frames(s).find((x) => x.marker !== undefined); if (f) f.marker = '0'; }, /marker does not start at the lower end/));
  it('a third hop, on the solving line', () => caught(scene, (s) => { s.lines[1].frames[0].hop = { from: '14', to: '22', by: '+8' }; }, /exactly two hops/));
  it('a check that is not higher take away lower', () => caught(scene, (s) => {
    const c = s.lines[s.lines.length - 2];
    const w = c.tokens[c.tokens.length - 1];
    if (w.kind === 'num') w.text = '(−9)';
    c.text = c.text.replace('(−8)', '(−9)');
  }, /higher end take away the lower end|check/));
  it('an answer that is not the gap', () => caught(scene, (s) => { s.value = '21'; }, /not the higher end take away the lower end|value/));
  it('a gap scene not checked as a gap', () => caught(scene, (s) => { s.check = 'undo'; }, /checked as a gap/));
  it('a "which way?" turn in a gap scene', () => caught(scene, (s) => {
    const f = hop(s, 0);
    f.ask = { prompt: 'Which way do we hop?', choices: ['To the left', 'To the right'], answer: 1, ifNot: 'Up to 0 is to the right.', wrongWay: { to: '−16' } } as ExprFrame['ask'];
  }, /which way/));
  it('pins on a scene that is not a gap', () => {
    const plain = buildExpressionScene({ id: 'p', start: '4 − 10', integers: true });
    if (plain) caught(plain, (s) => { s.lines[0].frames[1].pins = ['4']; }, /pins on a scene that is not a gap scene/);
  });
});

describe('rule 19: a compare scene', () => {
  const scene = buildCompareScene({ id: 'cmp', numbers: ['−9', '−4', '−6', '−12'], ask: 'greatest' });
  const statement = buildCompareScene({ id: 'st', numbers: ['−5', '−2'], ask: 'statement', statement: '−5 < −2' });
  it('builds and passes', () => {
    expect(scene).not.toBeNull();
    expect(statement).not.toBeNull();
    if (scene) expect(exprProblems(scene)).toEqual([]);
    if (statement) expect(exprProblems(statement)).toEqual([]);
    // An untrue statement is never built.
    expect(buildCompareScene({ id: 'x', numbers: ['−5', '−2'], ask: 'statement', statement: '−5 > −2' })).toBeNull();
  });
  if (!scene || !statement) return;
  const pinFrames = (s: ExprScene) => s.lines[0].frames.filter((f) => f.pins);
  it('a pin in the wrong place', () => caught(scene, (s) => { pinFrames(s)[1].pins = ['−9', '−5']; }, /pin 2 does not add/));
  it('the pins out of the list\'s order', () => caught(scene, (s) => { pinFrames(s)[0].pins = ['−4']; }, /pin 1 does not add/));
  it('a pin that does not light up its number', () => caught(scene, (s) => { pinFrames(s)[2].focus = []; }, /does not light up its number/));
  it('an order line out of order', () => caught(scene, (s) => {
    const T = s.lines[1].tokens;
    const a = T[0];
    const b = T[2];
    if (a.kind === 'num' && b.kind === 'num') [a.text, b.text] = [b.text, a.text];
    s.lines[1].text = s.lines[1].tokens.map((t) => ('text' in t ? t.text : 'rel' in t ? t.rel : ',')).join(' ');
  }, /not the numbers in order|is not true/));
  it('a sign that is not true', () => caught(scene, (s) => {
    for (const t of s.lines[1].tokens) if (t.kind === 'rel') t.rel = '>';
    s.lines[1].text = s.lines[1].text.replace(/</g, '>');
  }, /greatest-first|is not true|not the numbers in order/));
  it('an answer that is not the greatest', () => caught(scene, (s) => {
    const t = s.lines[2].tokens[0];
    if (t.kind === 'num') t.text = '−6';
    s.lines[2].text = '−6';
  }, /answer is not the greatest/));
  it('a turn whose answer is not the greatest', () => caught(scene, (s) => {
    const f = frames(s).find((x) => x.ask);
    if (f?.ask) f.ask.answer = 0;
  }, /choice that works is not the greatest/));
  it('a value that is not the answer', () => caught(scene, (s) => { s.value = '−9'; }, /value is not the answer/));
  it('a hop in a compare scene', () => caught(scene, (s) => { s.lines[1].frames[0].hop = { from: '0', to: '−4', by: '−4' }; }, /hop, marker/));
  it('a statement that is not the order line', () => caught(statement, (s) => { if (s.compare) s.compare.statement = '−2 > −5'; }, /order line is not the statement/));
  it('a statement left unringed', () => caught(statement, (s) => { for (const f of frames(s)) delete f.ring; }, /statement is not ringed/));
  it('a compare scene checked some other way', () => caught(scene, (s) => { s.check = 'undo'; }, /checked by its order/));
});

// ---------------------------------------------------------------------------------------------
// The independent check: plain whole-number sums from the questions' own words.

/** "−8", "-8", "+14", "(−8)", "14" as a whole number. */
function int(text: string): number {
  const t = text.replace(/[()\s]/g, '').replace(/−/g, '-').replace(/^\+/, '');
  if (!/^-?\d+$/.test(t)) throw new Error(`not a whole number: ${text}`);
  return Number(t);
}

/** A line of whole numbers joined by + and −, worked left to right: "14 − (−8)" is 22. */
function sum(line: string): number {
  const parts = line.replace(/−/g, '-').match(/\(\s*-?\d+\s*\)|\d+|[+-]/g) ?? [];
  let k = 0;
  let lead = 1;
  if (parts[0] === '-' || parts[0] === '+') { lead = parts[0] === '-' ? -1 : 1; k = 1; }
  let total = lead * int(parts[k++] ?? 'x');
  while (k < parts.length) {
    const op = parts[k++];
    const n = int(parts[k++] ?? 'x');
    if (op === '+') total += n;
    else if (op === '-') total -= n;
    else throw new Error(`not a sum: ${line}`);
  }
  return total;
}

/** Every signed whole number written in a piece of text, in order ("+6, −9" gives 6, −9). */
function numbersIn(text: string): number[] {
  return (text.replace(/₹/g, '').match(/[+\-−]?\d+/g) ?? []).map(int);
}

/** What each question works out to, from its own words, and what the scene must have on the way. */
interface Witness {
  /** The number the scene ends on (its value). */
  value: number;
  /** The keyed answer, worked out from the question. */
  keyed: (key: string) => boolean;
  /** For a gap: its two ends. */
  gap?: [number, number];
}

function witness(id: string, text: string): Witness {
  const keyNumber = (key: string) => numbersIn(key.replace(/°C|cm/g, ''));
  switch (id) {
    case 'AIGEN_grade5_39019d6e-4c53-4541-8e62-f8b666ac09c8': {
      const moves = Array.from(text.matchAll(/(profit|loss) of ₹(\d+)/g)).map((m) => (m[1] === 'profit' ? 1 : -1) * Number(m[2]));
      expect(moves).toEqual([45, -60, 30, -55, 25]);
      const total = moves.reduce((a, b) => a + b, 0);
      return { value: total, keyed: (k) => keyNumber(k)[0] === (total < 0 ? 3 * -total : 0) };
    }
    case 'AIGEN_grade5_5336bb01-0415-4af0-b4d2-16627a35d178': {
      const meera = numbersIn((/Meera's scores[^:]*:([^\n]*)/.exec(text) ?? ['', ''])[1]).slice(-4);
      const sahil = numbersIn((/Sahil's scores[^:]*:([^\n]*)/.exec(text) ?? ['', ''])[1]).slice(-4);
      const m = meera.reduce((a, b) => a + b, 0);
      const s = sahil.reduce((a, b) => a + b, 0);
      return { value: m, keyed: (k) => keyNumber(k)[0] === s - m };
    }
    case 'AIGEN_grade5_7ce5f74f-2dde-4f4d-b009-c93316191955': {
      const days = Array.from(text.matchAll(/Day \d: ([+-])₹(\d+)/g)).map((m) => (m[1] === '+' ? 1 : -1) * Number(m[2]));
      expect(days).toHaveLength(6);
      const fee = Number((/fee of ₹(\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const end = days.reduce((a, b) => a + b, 0) - fee;
      return { value: end, keyed: (k) => (end < 0 ? /covers a loss/.test(k) : /donates/.test(k)) && keyNumber(k)[0] === Math.abs(end) };
    }
    case 'G5A_INTEGERS_001': {
      const meena = (-1) ** Number((/multiplies (\d+) copies/.exec(text) ?? ['', 'NaN'])[1]);
      const kabir = (-1) ** Number((/Kabir multiplies (\d+) copies/.exec(text) ?? ['', 'NaN'])[1]);
      return { value: meena + kabir, keyed: (k) => keyNumber(k)[0] === meena + kabir };
    }
    case 'G5A_INTEGERS_010': {
      // The frog's place after each day and each night, until it first reaches 0.
      const start = -Number((/(\d+) m below/.exec(text) ?? ['', 'NaN'])[1]);
      const up = Number((/climbs up (\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const down = Number((/slips down (\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      let at = start;
      let day = 0;
      let beforeLastDay = start;
      while (day < 100) {
        day++;
        beforeLastDay = at;
        at += up;
        if (at >= 0) break;
        at -= down;
      }
      return { value: beforeLastDay, keyed: (k) => new RegExp(`\\b${day}(st|nd|rd|th)\\b`).test(k) };
    }
    case 'G5A_INTEGERS_018': {
      const units = Number((/(\d+) units to the left of (−?\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const from = int((/units to the left of (−?\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      return { value: from - units, keyed: (k) => keyNumber(k)[0] === from - units };
    }
    case 'AIGEN_grade5_687b6c4c-97ad-46c2-ac11-82b0270c6447': {
      const low = int((/grown to (−?\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const high = int((/reached \+?(\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      return { value: high - low, gap: [low, high], keyed: (k) => keyNumber(k)[0] === high - low };
    }
    case 'AIGEN_grade5_cd575693-1598-4372-9b86-9dd65817d191': {
      const months = numbersIn((/January:[^\n]*/.exec(text) ?? [''])[0]);
      expect(months).toHaveLength(6);
      const worst = Math.min(...months);
      const best = Math.max(...months);
      return { value: best - worst, gap: [worst, best], keyed: (k) => keyNumber(k)[0] === best - worst };
    }
    case 'AIGEN_grade5_fc8a2b52-f41b-4ef5-9079-9086af9a7e47': {
      const rounds = Array.from(text.matchAll(/Round \d: ([+−-]\d+)/g)).map((m) => int(m[1]));
      expect(rounds).toHaveLength(5);
      const meera = rounds.reduce((a, b) => a + b, 0);
      const deepa = int((/total of (−?\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      return { value: meera - deepa, gap: [deepa, meera], keyed: (k) => keyNumber(k)[0] === meera - deepa };
    }
    case 'G5A_INTEGERS_004': {
      const ant = int((/ant is at (−?\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const beetle = int((/beetle is at (−?\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const antSpeed = Number((/ant moves (\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const beetleSpeed = Number((/beetle moves (\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const seconds = (beetle - ant) / (antSpeed + beetleSpeed);
      return { value: beetle - ant, gap: [ant, beetle], keyed: (k) => keyNumber(k)[0] === ant + antSpeed * seconds };
    }
    case 'G5A_INTEGERS_007': {
      const low = int((/lowest temperature was (−?\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const high = int((/highest was (−?\d+)/.exec(text) ?? ['', 'NaN'])[1]);
      const lower = Number((/(\d+)°C lower/.exec(text) ?? ['', 'NaN'])[1]);
      const less = Number((/(\d+)°C less/.exec(text) ?? ['', 'NaN'])[1]);
      const tuesdayHigh = low - lower + (high - low - less);
      return { value: high - low, gap: [low, high], keyed: (k) => keyNumber(k)[0] === tuesdayHigh };
    }
    case 'G5A_INTEGERS_011': {
      const list = numbersIn(text.split(':')[1] ?? '');
      return { value: Math.max(...list), keyed: (k) => keyNumber(k)[0] === Math.max(...list) };
    }
    case 'G5A_INTEGERS_020': {
      const list = numbersIn(text.split(':')[1] ?? '');
      return { value: Math.min(...list), keyed: (k) => keyNumber(k)[0] === Math.min(...list) };
    }
    default:
      throw new Error(`${id}: no independent working`);
  }
}

/** True when "a < b", "a > b", "a = b" holds, worked out here. */
function holds(statement: string): boolean {
  const m = /^\s*(\S+)\s*([<>=])\s*(\S+)\s*$/.exec(statement);
  if (!m) throw new Error(`not a statement: ${statement}`);
  const a = int(m[1]);
  const b = int(m[3]);
  return m[2] === '<' ? a < b : m[2] === '>' ? a > b : a === b;
}

describe('integers round two: an independent check from the questions\' own words', () => {
  it('its own sums work', () => {
    expect(sum('14 − (−8)')).toBe(22);
    expect(sum('−10 + 4 − 2 + 4 − 2 + 4 − 2')).toBe(-4);
    expect(sum('100 − 100 − 15')).toBe(-15);
    expect(numbersIn('+6, −9, +4, −3')).toEqual([6, -9, 4, -3]);
    expect(holds('−5 < −2')).toBe(true);
    expect(holds('0 < −2')).toBe(false);
  });

  it('agrees with every newly served scene, every hop and pin on its strip, and the keyed answer', () => {
    for (const id of ALL_NEW) {
      const { q, living } = served(id);
      const scene = living.scene;
      const key = correctText(q);
      const strip = scene.numberLine;
      expect(strip, id).toBeDefined();
      if (!strip) continue;
      // Every mark the marker or a pin uses is a real mark of the strip.
      const onMark = (v: number) => v >= strip.min && v <= strip.max && (v - strip.min) % strip.step === 0;
      for (const f of frames(scene)) {
        if (f.marker !== undefined) expect(onMark(int(f.marker)), `${id}: marker ${f.marker}`).toBe(true);
        for (const p of f.pins ?? []) expect(onMark(int(p)), `${id}: pin ${p}`).toBe(true);
        if (f.hop) {
          const from = int(f.hop.from);
          const to = int(f.hop.to);
          expect(onMark(from) && onMark(to), `${id}: hop ${f.hop.from} to ${f.hop.to}`).toBe(true);
          // The hop is as long as its label says, and goes the way its sign says.
          expect(to - from, `${id}: hop ${f.hop.from} to ${f.hop.to} labelled ${f.hop.by}`).toBe(int(f.hop.by));
        }
      }

      if (id === 'G5A_INTEGERS_017') {
        // Exactly one of the options is true, it is the key, and the scene ends on it.
        const trueOnes = q.options.filter((o) => { try { return holds(o.text); } catch { return false; } });
        expect(trueOnes.map((o) => o.text), id).toEqual([key]);
        expect(scene.value.replace(/\s+/g, ''), id).toBe(key.replace(/\s+/g, ''));
        const pins = frames(scene).flatMap((f) => f.pins ?? []);
        expect(new Set(pins.map(int)), id).toEqual(new Set(numbersIn(key)));
        continue;
      }

      const w = witness(id, q.questionText);
      expect(int(scene.value), `${id}: scene ends on ${scene.value}, the question works out to ${w.value}`).toBe(w.value);
      expect(w.keyed(key), `${id}: keyed ${key} does not follow from ${w.value}`).toBe(true);

      if (scene.compare) {
        // The pins are the question's own list, every one at its own number.
        const pins = frames(scene).filter((f) => f.pins).pop()?.pins ?? [];
        expect(pins.map(int), id).toEqual(numbersIn(q.questionText.split(':')[1] ?? ''));
        continue;
      }
      // Every working line is worth the scene's value; the two check lines agree.
      const firstCheck = scene.lines.findIndex((l) => l.kind === 'check');
      for (const line of scene.lines.slice(0, firstCheck)) expect(sum(line.text), `${id}: ${line.text}`).toBe(w.value);
      const [c1, c2] = scene.lines.slice(firstCheck);
      expect(sum(c1.text), `${id}: ${c1.text} = ${c2.text}`).toBe(sum(c2.text));
      if (w.gap) {
        const [low, high] = w.gap;
        const pins = frames(scene).flatMap((f) => f.pins ?? []).map(int);
        expect(new Set(pins), id).toEqual(new Set([low, high]));
        expect(sum(c1.text), id).toBe(high - low);
        const hops = frames(scene).filter((f) => f.hop).map((f) => [int(f.hop?.from ?? ''), int(f.hop?.to ?? '')]);
        expect(hops, id).toEqual([[low, 0], [0, high]]);
      } else {
        // The hops chain: each starts where the last landed, the first at the start line's first number.
        const hops = frames(scene).filter((f) => f.hop).map((f) => [int(f.hop?.from ?? ''), int(f.hop?.to ?? '')]);
        const marker = frames(scene).find((f) => f.marker !== undefined)?.marker ?? '';
        let at = int(marker);
        for (const [from, to] of hops) {
          expect(from, id).toBe(at);
          at = to;
        }
        expect(int(scene.lines[0].text.split(' ')[0]), id).toBe(int(marker));
      }
    }
  });
});
