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
import { buildInterestRest, buildInterestSame, buildInterestSpend, buildInterestTwoTimes } from '@/lib/living/bar/recipesInterest3';
import type { BarScene } from '@/lib/living/bar/types';
import { sequenceProblems } from '@/lib/living/sequence/checks';
import type { SequenceScene } from '@/lib/living/sequence/types';
import { buildSequenceScene } from '@/lib/living/sequence/build';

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

const sameSplit = new RegExp(`saved ${rupees}.*?(?:deposited|put) ${rupees} in Bank [A-Z] at (\\d+)%.*?After (\\d+) years`);
const restSplit = new RegExp(`put ${rupees} in Bank \\w+ at (\\d+)%.*?the rest in Bank \\w+ at (\\d+)%.*?After (\\d+) years, the total interest earned from both banks together was ${rupees}`);

const twoTimesRe = new RegExp(`After (\\d+) years, (?:his|the total) amount.*?became ${rupees}.*?After (\\d+) years(?: from the start)?, (?:his|the total) amount became ${rupees}`);
const partsRe = new RegExp(`received ${rupees}.*?After (\\d+) years, she used the interest earned to buy books worth ${rupees} and still had ${rupees} of interest money left`);

// The deposit, the interest earned and the spending; the rate only says how many years it took.
const spendRe = new RegExp(`(?:gave him|gifted him) ${rupees}.*?interest at (\\d+)% per annum.*?the interest he earned was ${rupees}.*?used ${rupees}`);
const spendLeft = (t: string) => {
  const [P, R, I, S] = must(spendRe, t);
  // The story holds together: a whole number of years of P × R ÷ 100.
  expect(Number.isInteger(I / ((P * R) / 100))).toBe(true);
  return P + I - S;
};

const NEW: Record<string, Expect> = {
  // Deposit and interest taken out, then some spent: what is left.
  'AIGEN_grade5_b9f2d16b-25bc-4c4a-89f1-707435ea6dd2': { node: 'gr5_interest', board: 'bar', shape: 'amountSpend', final: spendLeft },
  'AIGEN_grade5_76988107-01c2-42ab-908d-90f11043a4c5': { node: 'gr5_interest', board: 'bar', shape: 'amountSpend', final: spendLeft },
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
  // Savings split between two banks that give the same interest: the second bank's rate.
  'AIGEN_grade5_3164e238-0710-4f5f-b9b8-e092e43e5e37': {
    node: 'gr5_interest', board: 'bar', shape: 'sameRate',
    final: (t) => { const [W, Pa, Ra, T] = must(sameSplit, t); expect(t).toMatch(/same amount of interest/); return (interestOf(Pa, Ra, T) * 100) / ((W - Pa) * T); },
  },
  'AIGEN_grade5_b9233dff-d528-458a-82d3-73a188067064': {
    node: 'gr5_interest', board: 'bar', shape: 'sameRate',
    final: (t) => { const [W, Pa, Ra, T] = must(sameSplit, t); expect(t).toMatch(/same amount of interest/); return (interestOf(Pa, Ra, T) * 100) / ((W - Pa) * T); },
  },
  // The interest from two banks together: the money in the second bank.
  'AIGEN_grade5_7f6507a5-3ca4-4d6d-8aa5-a7276edeb893': {
    node: 'gr5_interest', board: 'bar', shape: 'restDeposit',
    final: (t) => { const [Pa, Ra, Rb, T, W] = must(restSplit, t); return ((W - interestOf(Pa, Ra, T)) * 100) / (Rb * T); },
  },
  'AIGEN_grade5_838c8ba1-d8b0-49c1-b7db-fba22302b71d': {
    node: 'gr5_interest', board: 'bar', shape: 'restDeposit',
    final: (t) => { const [Pa, Ra, Rb, T, W] = must(restSplit, t); return ((W - interestOf(Pa, Ra, T)) * 100) / (Rb * T); },
  },
  // One deposit at two times: the years between, one year, the deposit (then the rate).
  'AIGEN_grade5_20e7bc3c-6c20-4817-9589-5aad512377a4': {
    node: 'gr5_interest', board: 'bar', shape: 'twoTimes',
    final: (t) => { const [T1, A1, T2, A2] = must(twoTimesRe, t); const Y = (A2 - A1) / (T2 - T1); return (Y * 100) / (A1 - T1 * Y); },
  },
  'AIGEN_grade5_a133bece-80e9-4082-a185-a8b191b3d3c8': {
    node: 'gr5_interest', board: 'bar', shape: 'twoTimes',
    mid: (t) => { const [T1, A1, T2, A2] = must(twoTimesRe, t); return A1 - (T1 * (A2 - A1)) / (T2 - T1); },
    // The key names the principal first.
    final: (t) => { const [T1, A1, T2, A2] = must(twoTimesRe, t); return A1 - (T1 * (A2 - A1)) / (T2 - T1); },
  },
  // The interest given as spent and left: the rate, then a new deposit at that rate.
  'AIGEN_grade5_ac8c904a-97de-47ef-977a-08f81faff5da': {
    node: 'gr5_interest', board: 'bar', shape: 'partsRate',
    mid: (t) => { const [P, T, S, L] = must(partsRe, t); return ((S + L) / T) / (P / 100); },
    final: (t) => { const [P, T, S, L] = must(partsRe, t); const [T2] = must(/after (\d+) years\?/, t); return interestOf(P + L, ((S + L) / T) / (P / 100), T2); },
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

  const SAME = 'AIGEN_grade5_3164e238-0710-4f5f-b9b8-e092e43e5e37';
  const REST = 'AIGEN_grade5_7f6507a5-3ca4-4d6d-8aa5-a7276edeb893';

  it('the same interest from both: equal years and interest, one year each, the rest, the rate ringed', () => {
    const same = sceneOf<BarScene>('gr5_interest', SAME);
    expect(same.facts?.pair?.kind).toBe('same');
    const at = (s: BarScene, ledger: string) => framesOf(s).find((f) => f.ledger === ledger)!;
    // S1
    bites(broken(same, (s) => { s.facts!.interest![1].years = 5; s.facts!.interest![1].interest = Q(500); }), /the two accounts do not earn the same interest in the same years/);
    // S2
    bites(broken(same, (s) => { s.bars[2].parts.pop(); }), /one year of each account is not drawn side by side/);
    bites(broken(same, (s) => { for (const f of framesOf(s)) f.write = f.write?.filter((w) => w.at !== 'part:yb'); }), /one year of the second account is not written after the first and before the rate/);
    // S3
    bites(broken(same, (s) => { s.facts!.pair!.whole = Q(7000); }), /the savings are not the two deposits together/);
    bites(broken(same, (s) => { delete at(s, '6000 − 2000 = 4000').ledger; }), /the second deposit is never worked out as the rest/);
    // S4
    bites(broken(same, (s) => { s.answer.value = Q(5); }), /the scene does not ring the second account's rate/);
    bites(broken(same, (s) => { delete framesOf(s).find((f) => f.ring)!.ring; at(s, '4000 ÷ 100 = 40').ring = 'chip:r'; }), /the rate is not one year shared over the hundreds/);
  });

  it('the interest together: the first bank\'s years, the rest, rate × years each, the deposit ringed', () => {
    const rest = sceneOf<BarScene>('gr5_interest', REST);
    expect(rest.facts?.pair?.kind).toBe('rest');
    const at = (s: BarScene, ledger: string) => framesOf(s).find((f) => f.ledger === ledger)!;
    // Q1
    bites(broken(rest, (s) => { s.facts!.pair!.whole = Q(4500); }), /the interest together is not the two accounts' interest/);
    // Q2
    bites(broken(rest, (s) => { s.bars[0].parts[s.bars[0].parts.length - 1].units = Q(8); }), /the interest bar is not the first account's years and then the second account's interest/);
    // Q3
    bites(broken(rest, (s) => { delete at(s, '4480 − 1600 = 2880').ledger; }), /the second account's interest is never worked out as the rest/);
    bites(broken(rest, (s) => { delete at(s, '8 × 4 = 32').ledger; }), /each hundred's interest over the years is never worked out/);
    bites(broken(rest, (s) => { delete at(s, '2880 ÷ 32 = 90').ledger; }), /the hundreds are never worked out from the interest/);
    bites(broken(rest, (s) => {
      const solve = s.lines[0].frames;
      const i = solve.findIndex((f) => f.ledger === '4480 − 1600 = 2880');
      const [f] = solve.splice(i, 1);
      solve.push(f);
    }), /the hundreds are worked out before the interest they share/);
    // Q4
    bites(broken(rest, (s) => { s.answer = { brace: 'ib', value: Q(2880) }; }), /the scene does not ring the second account's deposit on its hundreds/);
    bites(broken(rest, (s) => { delete at(s, '90 × 100 = 9000').ledger; }), /the deposit is not the hundreds made back into rupees/);
    bites(broken(rest, (s) => { delete s.facts!.interest![1].hundreds; }), /the second account is not drawn as hundreds/);
  });

  it('one deposit at two times: each amount, each bar, the years between, the deposit', () => {
    const TT = 'AIGEN_grade5_20e7bc3c-6c20-4817-9589-5aad512377a4';
    const DEP = 'AIGEN_grade5_a133bece-80e9-4082-a185-a8b191b3d3c8';
    const tt = sceneOf<BarScene>('gr5_interest', TT);
    const dep = sceneOf<BarScene>('gr5_interest', DEP);
    const at = (s: BarScene, ledger: string) => framesOf(s).find((f) => f.ledger === ledger)!;
    // W1
    bites(broken(tt, (s) => { s.facts!.twoTimes!.early.amount = Q(7900); }), /the amount after 3 years is not the deposit and 3 years of interest/);
    bites(broken(tt, (s) => { s.facts!.twoTimes!.late.years = 3; }), /the late years are not more than the early years/);
    // W2
    bites(broken(tt, (s) => { s.bars[0].parts[0].units = Q(11); }), /bar E is not the deposit and then its 3 years/);
    // W3
    bites(broken(tt, (s) => { delete at(s, '9000 − 7800 = 1200').ledger; }), /the years between are not worked out from the two amounts/);
    // W4
    bites(broken(tt, (s) => { delete at(s, '7800 − 1800 = 6000').ledger; }), /the deposit is not the early amount with its interest taken off/);
    // W5
    bites(broken(dep, (s) => { s.answer = { brace: 'ei', value: Q(1500) }; }), /the scene does not ring the deposit/);
    // The reader: the story card's one line of two amounts, and nothing skipped.
    const beats = serve('gr5_interest', TT).lesson.beats;
    refuses('gr5_interest', TT, withText(beats, 'After 5 years: ₹9000', 'After 5 years ₹9000'));
    refuses('gr5_interest', TT, withLineAfter(beats, '3 × 600 = 1800', '1800 ÷ 3 = 600'));
    // The 7 years' interest the key also names: 7 years of one year's interest.
    const r = row('gr5_interest', DEP);
    const [T1, A1, T2, A2] = must(twoTimesRe, r.questionText);
    expect(keyedText(r).replace(/,/g, '')).toContain(`₹${(7 * (A2 - A1)) / (T2 - T1)}`);
    void A1; void T1;
  });

  it('deposit and interest taken out, then some spent: the amount first, then what is left', () => {
    const SP = 'AIGEN_grade5_b9f2d16b-25bc-4c4a-89f1-707435ea6dd2';
    const sp = sceneOf<BarScene>('gr5_interest', SP);
    const ledgerAt = (s: BarScene, text: string) => framesOf(s).find((f) => f.ledger === text)!;
    // M1
    bites(broken(sp, (s) => { s.facts!.spend!.rate = Q(7); }), /the interest is not a whole number of years at the rate/);
    // M2
    bites(broken(sp, (s) => { s.bars[0].parts[0].units = Q(810); s.bars[0].parts[1].units = Q(4500); }), /the amount bar is not the deposit and then the interest/);
    // M3
    bites(broken(sp, (s) => { s.bars[1].parts[0].units = Q(2500); s.bars[1].parts[1].units = Q(2810); }), /the spending bar is not the same money/);
    // M4
    bites(broken(sp, (s) => { delete ledgerAt(s, '4500 + 810 = 5310').ledger; }), /never worked out as the deposit and the interest together/);
    bites(broken(sp, (s) => { delete ledgerAt(s, '5310 − 2000 = 3310').ledger; }), /what is left is not the money taken out less the spending/);
    bites(broken(sp, (s) => { const fr = s.lines[0].frames; [fr[1], fr[3]] = [fr[3], fr[1]]; }), /the spending comes off before the money taken out is worked out/);
    // M5
    bites(broken(sp, (s) => { s.answer = { brace: 'amt', value: Q(5310) }; }), /the scene does not ring what is left/);
    // The reader: one story-card line with the deposit, the interest and the spending; the very
    // next line takes the spending off; one rate that the story gives.
    const beats = serve('gr5_interest', SP).lesson.beats;
    refuses('gr5_interest', SP, withText(beats, 'Interest ₹810.', '₹810.'));
    refuses('gr5_interest', SP, withLineAfter(beats, '4,500 + 810 = 5,310', '5,310 − 810 = 4,500'));
    const noRate = JSON.parse(JSON.stringify(beats)) as TeachBeat[];
    for (const b of noRate) b.say = b.say.replace('at 6 per cent a year ', '').replace('the 6 per cent', 'the rate');
    expect(noRate.slice(0, 2).map((b) => b.say).join(' ')).not.toMatch(/per cent/);
    refuses('gr5_interest', SP, noRate);
    // The builder: a rate that does not make whole years is refused.
    expect(buildInterestSpend({ id: 'hand', givens: [], deposit: Q(4500), interest: Q(810), rate: Q(7), spend: Q(2000) })).toBeNull();
    expect(buildInterestSpend({ id: 'hand', givens: [], deposit: Q(4500), interest: Q(810), rate: Q(6), spend: Q(6000) })).toBeNull();
  });

  it('the interest as two parts: put together first, then the rate', () => {
    const PR = 'AIGEN_grade5_ac8c904a-97de-47ef-977a-08f81faff5da';
    const pr = sceneOf<BarScene>('gr5_interest', PR);
    bites(broken(pr, (s) => { s.facts!.interest![0].parts = [Q(4000), Q(1800)]; }), /the two parts do not make the interest/);
    bites(broken(pr, (s) => { delete framesOf(s).find((f) => f.ledger === '4200 + 1800 = 6000')!.ledger; }), /the interest is not first written as its two parts together/);
    const beats = serve('gr5_interest', PR).lesson.beats;
    refuses('gr5_interest', PR, withText(beats, '₹4,200 spent, ₹1,800 left', '₹4,200 and ₹1,800'));
    refuses('gr5_interest', PR, withText(beats, '₹30,000 for 4 years.', '₹30,000 for some years.'));
    refuses('gr5_interest', PR, withLineAfter(beats, '6,000 ÷ 4 = 1,500', '1,500 × 4 = 6,000'));
  });

  it('the pair builders refuse untidy numbers', () => {
    mutations++;
    const first = { name: 'Bank A', principal: Q(2000), rate: Q(5) };
    expect(buildInterestSame({ id: 'hand', givens: [], whole: Q(5000), first, second: { name: 'Bank B' }, years: 4 })).toBeNull();
    expect(buildInterestRest({ id: 'hand', givens: [], first: { ...first, principal: Q(8000) }, second: { name: 'Bank B', rate: Q(8) }, years: 4, total: Q(4500) })).toBeNull();
    expect(buildInterestTwoTimes({ id: 'hand', givens: [], early: { years: 3, amount: Q(7800) }, late: { years: 5, amount: Q(9100) }, ask: 'rate' })).toBeNull();
  });

  it('the pair readers: the story card says what the scene draws, and nothing is skipped', () => {
    const same = serve('gr5_interest', SAME).lesson.beats;
    refuses('gr5_interest', SAME, withText(same, 'same interest from both', 'interest from both'));
    refuses('gr5_interest', SAME, withText(same, 'Bank B: the rest', 'Bank A: the rest'));
    refuses('gr5_interest', SAME, withLineAfter(same, '2000 ÷ 100 = 20', '20 × 4 = 80'));
    const rest = serve('gr5_interest', REST).lesson.beats;
    refuses('gr5_interest', REST, withText(rest, 'Bank B: ? at 8%', 'Bank B at 8%'));
    refuses('gr5_interest', REST, withText(rest, 'Bank B: ? at 8%', 'Bank B: ? at 9%'));
    refuses('gr5_interest', REST, withText(rest, 'total interest', 'interest'));
    refuses('gr5_interest', REST, withLineAfter(rest, '400 × 4 = 1600', '1600 ÷ 4 = 400'));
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
      'AIGEN_grade5_5a0113bc-f00c-4b37-a9fe-7517b24f372e', // the gap per year gives the time, not one account's strip
      'AIGEN_grade5_98c88c51-0e75-4858-a7fa-e778105f4461', // decimal rupees
      'AIGEN_grade5_e15d0d87-8f02-4c13-aebf-ef1157e00ef6', // the lesson multiplies in a step the picture would skip
    ]) expect(serve('gr5_interest', id).living, id).toBeNull();
  });
  it('a sum split between two rates is drawn the lesson\'s own way: pretend it is all at one rate (round four)', () => {
    // Its lesson pretends every rupee is at 5%, and the gap in pieces of (8 − 5) × 3 gives Account B's hundreds:
    // exactly the picture of src/lib/living/bar/recipesInterest4.ts, which hands back to the lesson's own 60 × 100 = 6000.
    const { living } = serve('gr5_interest', 'AIGEN_grade5_13ec64a9-af2a-471b-88ae-9949ae5230a8');
    expect(living).not.toBeNull();
    expect(living?.scene.board).toBe('bar');
    expect((living?.scene as BarScene | undefined)?.answer.value).toEqual({ n: 60, d: 1 });
    expect(living?.after.length).toBeGreaterThan(0);
  });
});

// ── The sequence strip, built from rows ─────────────────────────────────────

/**
 * The printed pattern solved again from the question's words alone: each printed term taken apart
 * as a square, a cube, a top over a bottom or a repeated digit; the parts must go up by one whole
 * step; the gaps are filled and printed the same way. Returns the answers, joined as a key is.
 */
function solvePattern(text: string): { how: string; answer: string } {
  const tail = text.split(/[.?]\s+/).pop() as string;
  const items = tail.split(',').map((x) => x.trim()).filter((x) => x !== '');
  const gap = (x: string) => /^(?:\.\.\.|\?|\*|\[box\])$/.test(x);
  const ways: Array<{ how: string; parts: (x: string) => number[] | null; join: (v: number[]) => string }> = [
    { how: 'square', parts: (x) => { const r = Math.round(Math.sqrt(Number(x))); return /^\d+$/.test(x) && r * r === Number(x) ? [r] : null; }, join: ([a]) => String(a * a) },
    { how: 'cube', parts: (x) => { const r = Math.round(Math.cbrt(Number(x))); return /^\d+$/.test(x) && r * r * r === Number(x) ? [r] : null; }, join: ([a]) => String(a * a * a) },
    { how: 'frac', parts: (x) => { const m = /^(\d+)\/(\d+)$/.exec(x); return m ? [Number(m[1]), Number(m[2])] : null; }, join: ([a, b]) => `${a}/${b}` },
    { how: 'repdigit', parts: (x) => (/^(\d)\1*$/.test(x) ? [Number(x[0]), x.length] : null), join: ([a, b]) => String(a).repeat(b) },
  ];
  const found: Array<{ how: string; answer: string }> = [];
  for (const w of ways) {
    const known = items.map((x, i) => ({ i, p: gap(x) ? null : w.parts(x) })).filter((x) => !gap(items[x.i]));
    if (known.some((k) => !k.p) || known.length < 3) continue;
    const n = known[0].p!.length;
    const rows: Array<(i: number) => number> = [];
    let ok = true;
    for (let r = 0; r < n; r++) {
      const [a, b] = known;
      const step = (b.p![r] - a.p![r]) / (b.i - a.i);
      const at = (i: number) => a.p![r] + (i - a.i) * step;
      if (!Number.isInteger(step) || known.some((k) => k.p![r] !== at(k.i))) ok = false;
      rows.push(at);
    }
    // The repeated-digit and square readings of 4, 9 or 1 overlap: keep a reading only if every
    // printed term is made by it, then require exactly one.
    if (!ok) continue;
    const answer = items.map((x, i) => (gap(x) ? w.join(rows.map((f) => f(i))) : null)).filter((x): x is string => x !== null).join(', ');
    found.push({ how: w.how, answer });
  }
  if (found.length !== 1) throw new Error(`${found.length} readings of "${tail}"`);
  return found[0];
}

const BUILT: Record<string, string> = {
  IPMTB_grade5_ch03_q016: 'frac',
  IPMTB_grade5_ch03_q037: 'frac',
  IPMTB_grade5_ch03_q045: 'frac',
  IPMTB_grade5_ch03_q024: 'square',
  IPMTB_grade5_ch03_q039: 'square',
  IPMTB_grade5_ch03_q029: 'cube',
  IPMTB_grade5_ch03_q022: 'repdigit',
};

describe('newly served on the sequence strip: built from rows', () => {
  for (const [id, how] of Object.entries(BUILT)) {
    it(`${how} ${id}`, () => {
      const { r, lesson, living } = serve('gr5_sequences', id);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as unknown as SequenceScene;
      expect(scene.board).toBe('sequence');
      expect(scene.mode).toBe('built');
      expect(scene.built?.maker).toBe(how);
      expect(sequenceProblems(scene)).toEqual([]);
      expect(living!.intro).toEqual(lesson.beats.slice(0, living!.intro.length));
      expect(living!.after).toEqual([]);
      const again = solvePattern(r.questionText);
      expect(again.how).toBe(how);
      expect(again.answer).toBe(keyedText(r).trim());
      expect(scene.expect.printed.join(', ')).toBe(again.answer);
      const plan = livingPlan(living!);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
    });
  }
});

describe('mutation: the built strip\'s rules catch a broken scene', () => {
  const seq = (id: string) => serve('gr5_sequences', id).living!.scene as unknown as SequenceScene;
  const brokenSeq = (s: SequenceScene, mutate: (x: SequenceScene) => void): string => {
    const copy = JSON.parse(JSON.stringify(s)) as SequenceScene;
    expect(sequenceProblems(copy)).toEqual([]);
    mutate(copy);
    return sequenceProblems(copy).join('\n');
  };
  const frames = (s: SequenceScene) => s.lines.flatMap((l) => l.frames);
  const sq = seq('IPMTB_grade5_ch03_q039');
  const fr = seq('IPMTB_grade5_ch03_q045');
  const unit = seq('IPMTB_grade5_ch03_q016');
  const rep = seq('IPMTB_grade5_ch03_q022');

  it('each printed term is made the way the scene says', () => {
    bites(brokenSeq(sq, (s) => { s.built!.maker = 'cube'; }), /a printed term is not made that way \(cube\)/);
    bites(brokenSeq(sq, (s) => { s.built!.rows[0].step = Q(3); }), /the scene states row 1 differently/);
    bites(brokenSeq(fr, (s) => { s.given = s.given.slice(1); }), /fewer than three printed terms show the rows|is not the question's/);
    bites(brokenSeq(sq, (s) => { s.rule = { kind: 'add', step: Q(16) }; }), /built mode and the built rule go together/);
    bites(brokenSeq(rep, (s) => { s.built!.rows.pop(); }), /a repdigit term is made from 2 rows/);
  });

  it('every box is what its rows make, printed that way', () => {
    // 2/1 is the same value as 8/4, but its rows make 8/4.
    bites(brokenSeq(fr, (s) => { const b = s.boxes.find((x) => !x.given)!; b.text = '2/1'; s.expect.printed = ['2/1']; }), /prints "2\/1", but its rows make "8\/4"/);
  });

  it('chips sit under their boxes with their row values, and follow the chip before them', () => {
    bites(brokenSeq(sq, (s) => { const c = s.chips.find((x) => x.under === 'b2')!; c.value = Q(6); c.text = '6'; }), /chip u0_2 is not row 1's value under 25/);
    bites(brokenSeq(sq, (s) => { const c = s.chips.find((x) => x.under === 'b4')!; delete c.prev; }), /chip u0_4 is read off a box that is not printed/);
    bites(brokenSeq(sq, (s) => {
      s.arcs = s.arcs.filter((a) => a.to !== 'u0_4');
      for (const f of frames(s)) if (f.arcs) f.arcs = f.arcs.filter((a) => a !== 'ku0_4');
    }), /chip u0_4 is not joined to the chip before it/);
    bites(brokenSeq(sq, (s) => { const a = s.arcs.find((x) => x.to === 'u0_4')!; a.by = Q(3); a.text = '+3'; }), /little arc ku0_4 is not its row's step/);
    bites(brokenSeq(unit, (s) => { const c = s.chips.find((x) => x.under === 'b6' && x.row === 0)!; c.value = Q(2); c.text = '2'; }), /chip u0_6 changes in a row that stays the same|is not row 1's value/);
    bites(brokenSeq(sq, (s) => { const c = s.chips.find((x) => x.under === 'b4')!; c.prev = 'u0_2'; }), /does not follow the chip before it in its row/);
  });

  it('a top over a bottom (a digit and a count) is filled from its own two chips', () => {
    bites(brokenSeq(fr, (s) => { for (const f of frames(s)) for (const fl of f.fill ?? []) fl.from = fl.from.slice(0, 1); }), /is not filled from its own two chips/);
    bites(brokenSeq(rep, (s) => { for (const f of frames(s)) for (const fl of f.fill ?? []) fl.from = [...fl.from].reverse(); }), /is not filled from its own two chips/);
  });

  it('the reader: the lesson\'s own rows and fill lines must be the scene\'s', () => {
    const F = 'IPMTB_grade5_ch03_q045';
    refuses('gr5_sequences', F, withText(serve('gr5_sequences', F).lesson.beats, 'tops: 2, 4, 6, 8', 'tops: 2, 4, 6, 9'));
    const S = 'IPMTB_grade5_ch03_q039';
    refuses('gr5_sequences', S, withText(serve('gr5_sequences', S).lesson.beats, '9 × 9 = 81', '81 = 9 × 9'));
    const T = 'IPMTB_grade5_ch03_q024';
    refuses('gr5_sequences', T, withText(serve('gr5_sequences', T).lesson.beats, 'squaring: ', 'bases: '));
  });

  it('counts its mutation tests (with the interest ones)', () => {
    // eslint-disable-next-line no-console
    console.log('number round three mutation tests so far', mutations);
    expect(mutations).toBeGreaterThanOrEqual(30);
  });
});

describe('refusals on the sequence strip', () => {
  it('keeps the patterns the built strip does not draw', () => {
    for (const id of [
      'IPMTB_grade5_ch03_q002', // 55555, 4444, 333: the lesson tries 222 and 2, it never writes the rows
      'IPMTB_grade5_ch03_q030', // 1111111: seven digits, too long for a box on a phone
      'IPMTB_grade5_ch03_q026', // 123, 132, 231: the digits are shuffled, not a row
    ]) expect(serve('gr5_sequences', id).living, id).toBeNull();
  });
});

// ── Prime jumps (gr5_sequences, on the sequence strip) ─────────────────────────

/**
 * The key worked out again from the question's words alone: the printed terms, their jumps (all
 * one way), each jump a prime and the next prime after the one before (by trial division here),
 * then the next primes added (or taken) until the place asked.
 */
function solvePrimes(text: string): number {
  const terms = (/((?:\d+,\s*){4,}\d+),\s*…/.exec(text) as RegExpExecArray)[1].split(/,\s*/).map(Number);
  const want = Number((/(\d+)(?:st|nd|rd|th) term/.exec(text) as RegExpExecArray)[1]);
  const prime = (n: number) => n > 1 && Array.from({ length: n - 2 }, (_, i) => i + 2).every((k) => n % k !== 0);
  const after = (n: number) => { let k = n + 1; while (!prime(k)) k++; return k; };
  const jumps = terms.slice(1).map((t, i) => t - terms[i]);
  const dir = Math.sign(jumps[0]);
  const sizes = jumps.map(Math.abs);
  if (jumps.some((j) => Math.sign(j) !== dir) || !prime(sizes[0]) || sizes.some((x, i) => i > 0 && x !== after(sizes[i - 1]))) throw new Error('the jumps are not the primes in order');
  let v = terms[terms.length - 1];
  let j = sizes[sizes.length - 1];
  for (let p = terms.length + 1; p <= want; p++) { j = after(j); v += dir * j; }
  return v;
}

const PRIMES = ['EXT_G5_FP_2019_040', 'EXT_G5_FP_2021_025', 'EXT_G5_FP_2023_026'];

describe('newly served on the sequence strip: prime jumps', () => {
  for (const id of PRIMES) {
    it(`primes ${id}`, () => {
      const { r, lesson, living } = serve('gr5_sequences', id);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as unknown as SequenceScene;
      expect(scene.mode).toBe('growing');
      expect(scene.rule.kind).toBe('primes');
      expect(sequenceProblems(scene)).toEqual([]);
      expect(living!.intro).toEqual(lesson.beats.slice(0, living!.intro.length));
      expect(living!.after).toEqual([]);
      expect(String(solvePrimes(r.questionText))).toBe(keyedText(r).trim());
      expect(scene.expect.printed).toEqual([keyedText(r).trim()]);
      const plan = livingPlan(living!);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
    });
  }
});

describe('mutation: the prime-jump rules catch a broken scene or lesson', () => {
  const brokenSeq = (s: SequenceScene, mutate: (x: SequenceScene) => void): string => {
    const copy = JSON.parse(JSON.stringify(s)) as SequenceScene;
    expect(sequenceProblems(copy)).toEqual([]);
    mutate(copy);
    return sequenceProblems(copy).join('\n');
  };
  const frames = (s: SequenceScene) => s.lines.flatMap((l) => l.frames);
  const up = serve('gr5_sequences', 'EXT_G5_FP_2019_040').living!.scene as unknown as SequenceScene;
  const down = serve('gr5_sequences', 'EXT_G5_FP_2023_026').living!.scene as unknown as SequenceScene;
  const chip = (s: SequenceScene, text: string) => s.chips.find((c) => c.text === text)!;

  it('rule 24: the printed jumps, the jumps row, the next primes and the words', () => {
    // Fewer than five printed terms in a row.
    bites(brokenSeq(up, (s) => { s.given = s.given.slice(0, 4); const b = s.boxes.find((x) => x.pos === 5)!; b.given = false; }), /prime jumps need five printed terms in a row/);
    // A printed jump that is not the next prime (27 printed as 29: jumps 2, 3, 5, 9).
    bites(brokenSeq(up, (s) => { s.given[4].text = '29'; }), /the jumps are not the prime numbers in order/);
    // The rule starting on another jump.
    bites(brokenSeq(up, (s) => { s.rule.step = { n: 3, d: 1 }; }), /the scene states different jumps/);
    // A new jump that skips a prime (13 written as 17), and one that is not prime (11 as 9).
    bites(brokenSeq(up, (s) => { const c = chip(s, '13'); c.value = { n: 17, d: 1 }; c.text = '17'; }), /is not the next prime after the chip before it/);
    bites(brokenSeq(up, (s) => { const c = chip(s, '11'); c.value = { n: 9, d: 1 }; c.text = '9'; }), /chip c5 is not a prime/);
    // A little arc between two chips, as if the primes grew by a fixed step.
    bites(brokenSeq(up, (s) => { s.arcs.push({ id: 'k6', from: 'c5', to: 'c6', op: '+', by: { n: 2, d: 1 }, text: '+2', tier: 2, fits: true }); }), /prime jumps have no little arcs/);
    // The words: never "the prime numbers", or a new jump not said as the next prime.
    bites(brokenSeq(up, (s) => { for (const f of frames(s)) f.say = f.say.replace(/the prime numbers/gi, 'special numbers'); }), /never says the jumps are the prime numbers/);
    bites(brokenSeq(down, (s) => { const f = frames(s).find((x) => x.chips?.includes(chip(s, '17').id))!; f.say = 'Then 17.'; }), /chip c7 is not said as the next prime after 13/);
    // A growing scene cannot call itself primes.
    bites(brokenSeq(up, (s) => { s.mode = 'fill'; }), /prime jumps belong to growing mode/);
  });

  it('the builder tries primes only when the lesson names them and nothing else fits', () => {
    mutations++;
    const terms = [10, 12, 15, 20, 27].map((v, k) => ({ pos: k + 1, text: String(v) }));
    const ok = buildSequenceScene({ id: 'hand', mode: 'growing', target: 8, terms, growingTaught: true, primesTaught: true });
    expect(ok && sequenceProblems(ok)).toEqual([]);
    expect(buildSequenceScene({ id: 'hand', mode: 'growing', target: 8, terms, growingTaught: true })).toBeNull();
    // Jumps 2, 3, 5, 9 are not the primes; 3, 5, 7, 11 leave nothing out but four terms do not settle it.
    expect(buildSequenceScene({ id: 'hand', mode: 'growing', target: 8, terms: [10, 12, 15, 20, 29].map((v, k) => ({ pos: k + 1, text: String(v) })), growingTaught: true, primesTaught: true })).toBeNull();
    expect(buildSequenceScene({ id: 'hand', mode: 'growing', target: 8, terms: [1, 4, 9, 16].map((v, k) => ({ pos: k + 1, text: String(v) })), growingTaught: true, primesTaught: true })?.rule.kind).toBe('growing');
  });

  it('the reader: the lesson names the primes, writes its jumps and its next jumps', () => {
    const A = 'EXT_G5_FP_2019_040';
    const beats = serve('gr5_sequences', A).lesson.beats;
    refuses('gr5_sequences', A, withText(beats, 'Next jumps: 11, 13, 17', 'Next jumps: 9, 11, 13'));
    refuses('gr5_sequences', A, withText(beats, 'Next jumps: 11, 13, 17', 'Then: 11, 13, 17'));
    const unnamed = JSON.parse(JSON.stringify(beats)) as TeachBeat[];
    for (const b of unnamed) b.say = b.say.replace(/prime numbers?|primes?/gi, 'special numbers');
    refuses('gr5_sequences', A, unnamed);
  });
});

// ── Steps from a start written with a letter (gr5_placevalue, on the sequence strip) ──

/**
 * The key worked out again from the question's words alone: the start "(x + 37)", whether it is
 * even or odd (a two-digit prime is odd), the Nth odd (even) number after or before it. From a
 * start of the other kind the 1st is 1 away and each next one 2 further: 2N − 1 away.
 */
function solveSteps(text: string): string {
  const [, letter, sign, c] = /\((\w) ([+−]) (\d+)\)/.exec(text) as RegExpExecArray;
  const [, n, kind] = /(\d+)(?:st|nd|rd|th) (?:consecutive )?(odd|even) number/.exec(text) as RegExpExecArray;
  const startKind = /prime/.test(text) ? 'odd' : (/(?:is|represents) an? (even|odd) number/.exec(text) as RegExpExecArray)[1];
  if (startKind === kind) throw new Error('the start is the kind counted');
  const away = 2 * Number(n) - 1;
  const back = /\b(before|prior)\b/.test(text);
  const k = (sign === '+' ? 1 : -1) * Number(c) + (back ? -away : away);
  return `${letter}${k < 0 ? '−' : '+'}${Math.abs(k)}`;
}
const tidyKey = (t: string) => t.replace(/[()\s]/g, '').replace(/-/g, '−');

const STEPS = ['EXT_G5_FP_2016_040', 'EXT_G5_FP_2017_028', 'EXT_G5_FP_2018_033', 'EXT_G5_FP_2022_008', 'EXT_G5_FP_2023_011'];

describe('newly served on the sequence strip: steps from a start', () => {
  for (const id of STEPS) {
    it(`steps ${id}`, () => {
      const { r, lesson, living } = serve('gr5_placevalue', id);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as unknown as SequenceScene;
      expect(scene.board).toBe('sequence');
      expect(scene.mode).toBe('far');
      expect(scene.offsets).toBeDefined();
      expect(sequenceProblems(scene)).toEqual([]);
      expect(living!.intro).toEqual(lesson.beats.slice(0, living!.intro.length));
      // The key, from the words alone.
      expect(solveSteps(r.questionText)).toBe(tidyKey(keyedText(r)));
      // The scene rings 2N − 1, and the lesson's own ending puts it on the start.
      const n = Number(/(\d+)(?:st|nd|rd|th) (?:consecutive )?(?:odd|even) number/.exec(r.questionText)![1]);
      expect(scene.expect.printed).toEqual([String(2 * n - 1)]);
      expect(living!.after.length).toBeGreaterThan(0);
      expect(living!.after).toEqual(lesson.beats.slice(lesson.beats.length - living!.after.length));
      const plan = livingPlan(living!);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
    });
  }
});

describe('mutation: the steps-from-a-start rules catch a broken scene or lesson', () => {
  const steps = (id: string) => serve('gr5_placevalue', id).living!.scene as unknown as SequenceScene;
  const brokenSeq = (s: SequenceScene, mutate: (x: SequenceScene) => void): string => {
    const copy = JSON.parse(JSON.stringify(s)) as SequenceScene;
    expect(sequenceProblems(copy)).toEqual([]);
    mutate(copy);
    return sequenceProblems(copy).join('\n');
  };
  const frames = (s: SequenceScene) => s.lines.flatMap((l) => l.frames);
  const after = steps('EXT_G5_FP_2016_040');
  const before = steps('EXT_G5_FP_2018_033');

  it('rule 23: the start, its kind, the steps and the words', () => {
    bites(brokenSeq(after, (s) => { s.offsets!.startKind = 'odd'; }), /from an odd start the odd numbers are 2 apart from the start itself/);
    bites(brokenSeq(after, (s) => { s.offsets!.start = '(9)'; }), /steps from a start: the start, the kind or the way is not one we know/);
    bites(brokenSeq(after, (s) => { s.counted = { from: 9, kind: 'odd', dir: 'after' }; }), /only a far term is counted in steps from a start/);
    bites(brokenSeq(after, (s) => { frames(s)[0].say = frames(s)[0].say.replace('more than the start', 'more'); }), /the strip does not say each step is more than the start/);
    bites(brokenSeq(before, (s) => { s.offsets!.dir = 'after'; }), /the strip does not say each step is more than the start/);
    bites(brokenSeq(after, (s) => { const f = frames(s).find((x) => (x.ringBoxes ?? []).length > 0)!; f.say = f.say.replace('more than the start', 'in all'); }), /the answer is not said as more than the start/);
  });

  it('the builder counts steps only from a start of the other kind, 1, 3, 5 away', () => {
    mutations++;
    const offsets = { start: '(x + 37)', startSaid: 'x plus 37', startKind: 'even' as const, kind: 'odd' as const, dir: 'after' as const };
    const ok = buildSequenceScene({ id: 'hand', mode: 'far', target: 17, terms: [1, 3, 5].map((v, k) => ({ pos: k + 1, text: String(v) })), offsets });
    expect(ok && sequenceProblems(ok)).toEqual([]);
    expect(buildSequenceScene({ id: 'hand', mode: 'far', target: 17, terms: [2, 4, 6].map((v, k) => ({ pos: k + 1, text: String(v) })), offsets })).toBeNull();
    expect(buildSequenceScene({ id: 'hand', mode: 'far', target: 17, terms: [1, 3, 5].map((v, k) => ({ pos: k + 1, text: String(v) })), offsets: { ...offsets, startKind: 'odd' } })).toBeNull();
  });

  it('the reader: the question line, the steps, the count and the hand-back are the lesson\'s own', () => {
    const A = 'EXT_G5_FP_2016_040';
    const beats = serve('gr5_placevalue', A).lesson.beats;
    refuses('gr5_placevalue', A, withText(beats, '(f − 9) is even.', '(f − 9) is odd.'));
    refuses('gr5_placevalue', A, withText(beats, 'start + 5', 'start + 7'));
    refuses('gr5_placevalue', A, withText(beats, '(f − 9) + 49', '(f − 9) + 50'));
    refuses('gr5_placevalue', A, withLineAfter(beats, '24 × 2 = 48', '48 ÷ 2 = 24'));
    const P = 'EXT_G5_FP_2023_011';
    refuses('gr5_placevalue', P, withText(serve('gr5_placevalue', P).lesson.beats, '2-digit prime, so (M + 46) is odd', 'so it is odd'));
  });

  it('counted from a number in this chapter: the run straight after, the lesson\'s own rows', () => {
    const C = 'EXT_G5_FP_2019_014';
    const beats = serve('gr5_placevalue', C).lesson.beats;
    refuses('gr5_placevalue', C, withText(beats, '28, 30, 32, 34, …', '28, 30, 32, 34'));
    refuses('gr5_placevalue', C, withText(beats, '26 × 2 = 52', '2 × 26 = 52'));
  });

  it('counts every mutation test of the round', () => {
    // eslint-disable-next-line no-console
    console.log('number round three mutation tests in all', mutations);
    expect(mutations).toBeGreaterThanOrEqual(60);
  });
});

describe('newly served on the sequence strip: counted from a number (gr5_placevalue)', () => {
  it('EXT_G5_FP_2019_014: the 27th even number after 27', () => {
    const { r, lesson, living } = serve('gr5_placevalue', 'EXT_G5_FP_2019_014');
    expect(living).not.toBeNull();
    const scene = living!.scene as unknown as SequenceScene;
    expect(scene.mode).toBe('far');
    expect(scene.counted).toEqual({ from: 27, kind: 'even', dir: 'after' });
    expect(sequenceProblems(scene)).toEqual([]);
    expect(living!.intro).toEqual(lesson.beats.slice(0, living!.intro.length));
    // From the words alone: the nearest even number after the number, then 2 apart.
    const [, n, kind, from] = /The (\d+)(?:st|nd|rd|th) (even|odd) number coming after (\d+)/.exec(r.questionText)!;
    let first = Number(from) + 1;
    if (first % 2 !== (kind === 'even' ? 0 : 1)) first++;
    const again = first + (Number(n) - 1) * 2;
    expect(String(again)).toBe(keyedText(r).trim());
    expect(scene.expect.printed).toEqual([String(again)]);
  });
});

describe('refusals: steps from a start', () => {
  it('keeps the lesson that walks each number one by one', () => {
    // It writes x + 22, x + 24, x + 26 one at a time: no count of jumps for the strip to show.
    expect(serve('gr5_placevalue', 'EXT_G5_FP_2020_005').living).toBeNull();
  });
});
