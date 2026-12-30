import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';
import { livingLessonFor } from '@/lib/living/registry';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { barProblems } from '@/lib/living/bar/checks';
import { framesOf } from '@/lib/living/bar/board';
import { buildInterestTwo } from '@/lib/living/bar/recipesInterest';
import type { BarScene } from '@/lib/living/bar/types';

// The third round of the number chapters (design/living-maths/boards/number-round3.md): every
// question it newly serves, each checked against an answer worked out here from the question's
// own words (plain arithmetic, its own reading of the text, sharing no code with the boards); one
// broken scene (or broken lesson) for every rule the round adds; and the shapes it still refuses.

interface Row { id: string; questionText: string; options: Array<{ id: string; text: string }>; correctAnswer: string }

const BANK: Record<string, Row[]> = {};
function bankOf(node: string): Row[] {
  BANK[node] ??= JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as Row[];
  return BANK[node];
}
function row(node: string, id: string): Row {
  const r = bankOf(node).find((x) => x.id === id);
  if (!r) throw new Error(`no bank row ${id}`);
  return r;
}
function keyedText(r: Row): string {
  const opt = r.options.find((o) => o.id === r.correctAnswer) ?? r.options['ABCD'.indexOf(r.correctAnswer)];
  return opt ? opt.text : '';
}
function keyedNumber(r: Row): number {
  const m = /\d+(\.\d+)?/.exec(keyedText(r).replace(/,/g, ''));
  if (!m) throw new Error(`no number in the key of ${r.id}`);
  return Number(m[0]);
}
function serve(node: string, id: string, beats?: TeachBeat[]) {
  const r = row(node, id);
  const lesson = teachFor(id);
  if (!lesson) throw new Error(`no lesson ${id}`);
  return { r, lesson, living: livingLessonFor(node, id, beats ?? lesson.beats, keyedText(r)) };
}
/** The numbers a pattern captures, with thousands commas taken out first. */
function must(re: RegExp, text: string): number[] {
  const m = re.exec(text.replace(/(\d),(\d{3})/g, '$1$2'));
  if (!m) throw new Error(`"${text}" does not match ${re}`);
  return m.slice(1).map(Number);
}
const rupees = '₹\\s?(\\d+)';

// ── Answers worked out again from the question text ─────────────────────────

/** `mid`: what a scene that hands back rings; `final`: the keyed answer, from the words alone. */
type Expect = { node: string; board: 'bar'; shape: string; mid?: (t: string) => number; final: (t: string) => number };

/** The rate from one deposit that grows to an amount in some years. */
const rateFrom = (P: number, A: number, T: number) => ((A - P) * 100) / (P * T);
const interestOf = (P: number, R: number, T: number) => (P * R * T) / 100;

const ravi = new RegExp(`deposited ${rupees} in a bank.*?After (\\d+) years, he received ${rupees} in total.*?deposited ${rupees}.*?after (\\d+) years`);
const twoBanks = new RegExp(`${rupees} in Bank A.*?${rupees} in Bank B.*?Bank A pays simple interest at (\\d+)%.*?Bank B pays simple interest at (\\d+)%.*?After (\\d+) years`);
const twoBanksAt = new RegExp(`${rupees} in Bank A at (\\d+)%.*?${rupees} in Bank B at (\\d+)%.*?After (\\d+) years`);

const NEW: Record<string, Expect> = {
  // One person's deposit grows to an amount: the rate, then someone else's interest at that rate.
  'AIGEN_grade5_347217a1-bd16-4ab1-9072-9b8046e46c79': {
    node: 'gr5_interest', board: 'bar', shape: 'rateBack',
    mid: (t) => { const [P, T, A] = must(ravi, t); return rateFrom(P, A, T); },
    final: (t) => { const [P, T, A, P2, T2] = must(ravi, t); return interestOf(P2, rateFrom(P, A, T), T2); },
  },
  'AIGEN_grade5_d2fb6b24-dea0-445a-a531-a812249c751b': {
    node: 'gr5_interest', board: 'bar', shape: 'rateBack',
    mid: (t) => { const [P, T, A] = must(ravi, t); return rateFrom(P, A, T); },
    final: (t) => { const [P, T, A, P2, T2] = must(ravi, t); return interestOf(P2, rateFrom(P, A, T), T2); },
  },
  'AIGEN_grade5_9457685e-f407-4988-ad6d-92296a44d3fe': {
    node: 'gr5_interest', board: 'bar', shape: 'rateBack',
    mid: (t) => { const [P, T, A] = must(new RegExp(`loan of ${rupees}.*?After (\\d+) years, he paid back ${rupees}`), t); return rateFrom(P, A, T); },
    final: (t) => {
      const [P, T, A] = must(new RegExp(`loan of ${rupees}.*?After (\\d+) years, he paid back ${rupees}`), t);
      const [T2, I2] = must(new RegExp(`After (\\d+) years, the interest earned on her deposit was ${rupees}`), t);
      return (I2 * 100) / (rateFrom(P, A, T) * T2);
    },
  },
  // Two banks for the same years, and all the money comes out: deposits and interest.
  'AIGEN_grade5_c8e400d8-61de-499a-8065-2a80ea906940': {
    node: 'gr5_interest', board: 'bar', shape: 'twoBack',
    final: (t) => { const [Pa, Pb, Ra, Rb, T] = must(twoBanks, t); expect(t).toMatch(/withdraws all the money/); return Pa + Pb + interestOf(Pa, Ra, T) + interestOf(Pb, Rb, T); },
  },
  'AIGEN_grade5_ef719755-3b55-403d-a6c2-a196d3f5cb0e': {
    node: 'gr5_interest', board: 'bar', shape: 'twoBack',
    final: (t) => { const [Pa, Ra, Pb, Rb, T] = must(twoBanksAt, t); expect(t).toMatch(/withdrew all the money/); return Pa + Pb + interestOf(Pa, Ra, T) + interestOf(Pb, Rb, T); },
  },
  // Two banks put together, then a spend the lesson's own ending takes away.
  'AIGEN_grade5_f5b795fe-bd8f-4c47-bbd7-a611565c5807': {
    node: 'gr5_interest', board: 'bar', shape: 'twoHandBack',
    mid: (t) => {
      const [all, Pa, Ra, Rb, T] = must(new RegExp(`gave him ${rupees}.*?put ${rupees} in Bank A at (\\d+)%.*?the rest in Bank B at (\\d+)%.*?After (\\d+) years`), t);
      return interestOf(Pa, Ra, T) + interestOf(all - Pa, Rb, T);
    },
    final: (t) => {
      const [all, Pa, Ra, Rb, T] = must(new RegExp(`gave him ${rupees}.*?put ${rupees} in Bank A at (\\d+)%.*?the rest in Bank B at (\\d+)%.*?After (\\d+) years`), t);
      const [bat] = must(new RegExp(`bat worth ${rupees}`), t);
      return interestOf(Pa, Ra, T) + interestOf(all - Pa, Rb, T) - bat;
    },
  },
};

type AnyScene = BarScene;

function problemsOf(scene: AnyScene): string[] {
  return barProblems(scene);
}

/** What the scene rings, as a number. */
function rungOf(scene: AnyScene): number {
  const v = scene.answer.value;
  return v.n / v.d;
}

describe('newly served: the checks find nothing, and the answer agrees with the words', () => {
  for (const [id, e] of Object.entries(NEW)) {
    it(`${e.shape} ${id}`, () => {
      const { r, lesson, living } = serve(e.node, id);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as AnyScene;
      expect(scene.board).toBe(e.board);
      expect(problemsOf(scene)).toEqual([]);
      expect(living!.intro).toEqual(lesson.beats.slice(0, living!.intro.length));
      const keyed = keyedNumber(r);
      const again = e.final(r.questionText);
      expect(Math.abs(again - keyed), `${id}: worked out ${again}, keyed ${keyed}`).toBeLessThan(1e-9);
      if (e.mid) {
        // The scene rings what it works out; the lesson's own ending takes it on to the answer.
        expect(living!.after.length).toBeGreaterThan(0);
        expect(living!.after).toEqual(lesson.beats.slice(lesson.beats.length - living!.after.length));
        expect(Math.abs(rungOf(scene) - e.mid(r.questionText))).toBeLessThan(1e-9);
      } else {
        expect(Math.abs(rungOf(scene) - keyed)).toBeLessThan(1e-9);
      }
      const plan = livingPlan(living!);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
    });
  }
});

// ── One broken scene for every new truth rule ───────────────────────────────

function sceneOf<T>(node: string, id: string): T {
  const s = serve(node, id).living?.scene;
  if (!s) throw new Error(`${id} is not served`);
  return s as unknown as T;
}
function broken<T extends AnyScene>(s: T, mutate: (x: T) => void): string {
  const copy = JSON.parse(JSON.stringify(s)) as T;
  expect(problemsOf(copy)).toEqual([]);
  mutate(copy);
  return problemsOf(copy).join('\n');
}
const Q = (n: number) => ({ n, d: 1 });

/** Mutation tests counted for the report. */
let mutations = 0;
function bites(text: string, re: RegExp): void {
  mutations++;
  expect(text).toMatch(re);
}
/** A broken lesson: the scene is refused (the reader's own rules). */
function refuses(node: string, id: string, beats: TeachBeat[]): void {
  mutations++;
  expect(serve(node, id, beats).living, id).toBeNull();
}

function withText(beats: TeachBeat[], from: string, to: string): TeachBeat[] {
  const copy = JSON.parse(JSON.stringify(beats)) as TeachBeat[];
  let hit = 0;
  for (const b of copy) for (const op of b.board ?? []) if (op.op === 'write' && op.text.includes(from)) { op.text = op.text.replace(from, to); hit++; }
  expect(hit, `"${from}" is in the lesson`).toBeGreaterThan(0);
  return copy;
}
/** A lesson with one more line of working written straight after `after`. */
function withLineAfter(beats: TeachBeat[], after: string, text: string): TeachBeat[] {
  const copy = JSON.parse(JSON.stringify(beats)) as TeachBeat[];
  for (const b of copy) {
    const ops = b.board ?? [];
    const i = ops.findIndex((op) => op.op === 'write' && op.text === after);
    if (i >= 0) { ops.splice(i + 1, 0, { ...ops[i], text } as never); return copy; }
  }
  throw new Error(`"${after}" is not in the lesson`);
}

describe('mutation: each new rule catches a broken scene', () => {
  const C8 = 'AIGEN_grade5_c8e400d8-61de-499a-8065-2a80ea906940';
  const back = sceneOf<BarScene>('gr5_interest', C8);
  const chipFrames = (s: BarScene, id: string) => framesOf(s).filter((f) => f.chip?.id === id);

  it('everything back: both deposits as working, then deposits and interest together, ringed last', () => {
    expect(back.facts?.combine?.amount).toBe('m');
    // N1: the deposits are the two deposits, put together as working, and come back first.
    bites(broken(back, (s) => { s.facts!.combine!.deposits = Q(6000); }), /both deposits together are not the two deposits/);
    bites(broken(back, (s) => { for (const f of framesOf(s)) if (f.ledger === '2,000 + 3,000 = 5,000' || f.ledger === '2000 + 3000 = 5000') delete f.ledger; }), /the deposits are never put together as working/);
    bites(broken(back, (s) => { const f = chipFrames(s, 'm')[0]; f.chip = { ...f.chip!, value: Q(5760) }; }), /the deposits are not the first thing that comes back/);
    // N2: everything back is the deposits and the interest together.
    bites(broken(back, (s) => { const f = chipFrames(s, 'm').pop()!; f.chip = { ...f.chip!, value: Q(5700) }; s.answer.value = Q(5700); }), /everything back is not the deposits and the interest together/);
    // N3: it comes last, after both, and the scene rings it.
    bites(broken(back, (s) => {
      const solve = s.lines[0].frames;
      const last = solve.pop()!;
      solve.splice(solve.findIndex((f) => f.chip?.id === 't'), 0, last);
    }), /everything back is written before the deposits or the interest/);
    bites(broken(back, (s) => { s.answer = { brace: 'chip:t', value: Q(760) }; }), /the scene does not ring everything back/);
    // Only for two interests added, and only with both deposits and the amount chip.
    bites(broken(back, (s) => { s.facts!.combine!.sym = '−'; }), /everything back needs both deposits, the amount chip/);
    bites(broken(back, (s) => { delete s.facts!.combine!.deposits; }), /everything back needs both deposits, the amount chip/);
  });

  it('the builder draws everything back only for two interests added', () => {
    mutations++;
    const accounts = [{ name: 'Bank A', principal: Q(2000), rate: Q(10) }, { name: 'Bank B', principal: Q(3000), rate: Q(6) }] as never;
    expect(buildInterestTwo({ id: 'hand', givens: [], accounts, years: 2, sym: '−', withDeposits: true })).toBeNull();
    const plus = buildInterestTwo({ id: 'hand', givens: [2000, 10, 3000, 6, 2], accounts, years: 2, sym: '+', withDeposits: true, depositsFirst: true });
    expect(plus && problemsOf(plus)).toEqual([]);
    expect(plus && rungOf(plus)).toBe(5760);
  });

  it('the span rule: a step of the lesson the scene would skip refuses it', () => {
    const { lesson } = serve('gr5_interest', C8);
    refuses('gr5_interest', C8, withLineAfter(lesson.beats, '200 × 2 = 400', '400 ÷ 2 = 200'));
    const F5 = 'AIGEN_grade5_f5b795fe-bd8f-4c47-bbd7-a611565c5807';
    refuses('gr5_interest', F5, withLineAfter(serve('gr5_interest', F5).lesson.beats, '540 × 2 = 1,080', '1,080 ÷ 2 = 540'));
    const R3 = 'AIGEN_grade5_347217a1-bd16-4ab1-9072-9b8046e46c79';
    refuses('gr5_interest', R3, withLineAfter(serve('gr5_interest', R3).lesson.beats, '1350 ÷ 3 = 450', '450 × 3 = 1350'));
  });

  it('the clause rule: the deposit, the amount and the years are one person\'s', () => {
    const R3 = 'AIGEN_grade5_347217a1-bd16-4ab1-9072-9b8046e46c79';
    const { lesson } = serve('gr5_interest', R3);
    refuses('gr5_interest', R3, withText(lesson.beats, 'Ravi: ₹4500 becomes ₹5850 in 3 years', 'Ravi: ₹4500 becomes ₹5850'));
    refuses('gr5_interest', R3, withText(lesson.beats, 'Ravi: ₹4500 becomes ₹5850 in 3 years', 'Ravi: ₹4500 becomes ₹5850 in 3 years, not 4 years'));
  });

  it('the banks: each rate belongs to its own bank', () => {
    const F5 = 'AIGEN_grade5_f5b795fe-bd8f-4c47-bbd7-a611565c5807';
    const { lesson } = serve('gr5_interest', F5);
    refuses('gr5_interest', F5, withText(lesson.beats, 'at 10% (Bank B)', 'at 10% (Bank A)'));
  });

  it('the deposits come back in the lesson\'s own order', () => {
    mutations++;
    const solve = back.lines[0].frames.map((f) => f.ledger).filter(Boolean);
    const dep = solve.findIndex((l) => /^2,?000 \+ 3,?000 = 5,?000$/.test(l!));
    const int = solve.findIndex((l) => l === '400 + 360 = 760');
    expect(dep).toBeGreaterThanOrEqual(0);
    expect(dep).toBeLessThan(int);
  });

  it('counts its mutation tests', () => {
    // eslint-disable-next-line no-console
    console.log('number round three mutation tests', mutations);
    expect(mutations).toBeGreaterThanOrEqual(15);
  });
});

// ── What stays refused ──────────────────────────────────────────────────────

describe('refusals', () => {
  it('keeps the interest lessons whose route the board does not draw', () => {
    for (const id of [
      'AIGEN_grade5_13ec64a9-af2a-471b-88ae-9949ae5230a8', // a mixture of two rates: the lesson balances them (alligation)
      'AIGEN_grade5_5a0113bc-f00c-4b37-a9fe-7517b24f372e', // the gap per year gives the time, not one account's strip
      'AIGEN_grade5_76988107-01c2-42ab-908d-90f11043a4c5', // deposit, interest and a spend: the rate is never needed
      'AIGEN_grade5_98c88c51-0e75-4858-a7fa-e778105f4461', // decimal rupees
      'AIGEN_grade5_e15d0d87-8f02-4c13-aebf-ef1157e00ef6', // the lesson multiplies in a step the picture would skip
    ]) expect(serve('gr5_interest', id).living, id).toBeNull();
  });
});
