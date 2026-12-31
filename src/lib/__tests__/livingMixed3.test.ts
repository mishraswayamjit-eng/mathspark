import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';
import { livingLessonFor } from '@/lib/living/registry';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { barProblems } from '@/lib/living/bar/checks';
import { framesOf } from '@/lib/living/bar/board';
import type { BarScene } from '@/lib/living/bar/types';
import { sequenceProblems } from '@/lib/living/sequence/checks';
import type { SequenceScene } from '@/lib/living/sequence/types';
import { digitProblems } from '@/lib/living/factors/digitChecks';
import { stripProblems } from '@/lib/living/factors/stripChecks';
import { sieveProblems } from '@/lib/living/factors/sieveChecks';
import type { DigitScene } from '@/lib/living/factors/digitTypes';
import type { SieveScene, StripScene } from '@/lib/living/factors/divTypes';

// The third mixed round (design/living-maths/boards/mixed-round3.md): every question it newly
// serves in gr5_mixed and gr5_divisibility, each checked against an answer worked out here from
// the question's own words (plain arithmetic, sharing no code with the boards); one broken scene
// for every truth rule the round adds; and the shapes it still refuses.

interface Row { id: string; questionText: string; options: Array<{ id: string; text: string }>; correctAnswer: string }

const BANK: Record<string, Row[]> = {};
function row(node: string, id: string): Row {
  BANK[node] ??= JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as Row[];
  const r = BANK[node].find((x) => x.id === id);
  if (!r) throw new Error(`no bank row ${id}`);
  return r;
}
function keyedText(r: Row): string {
  const opt = r.options.find((o) => o.id === r.correctAnswer) ?? r.options['ABCD'.indexOf(r.correctAnswer)];
  return opt ? opt.text : '';
}
function keyedNumber(r: Row): number {
  const m = /\d+/.exec(keyedText(r).replace(/,/g, ''));
  if (!m) throw new Error(`no number in the key of ${r.id}`);
  return Number(m[0]);
}
function serve(node: string, id: string) {
  const r = row(node, id);
  const lesson = teachFor(id);
  if (!lesson) throw new Error(`no lesson ${id}`);
  return { r, lesson, living: livingLessonFor(node, id, lesson.beats, keyedText(r)) };
}
function must(re: RegExp, text: string): number[] {
  const m = re.exec(text);
  if (!m) throw new Error(`"${text}" does not match ${re}`);
  return m.slice(1).map(Number);
}
const upTo = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const factorsOf = (n: number) => upTo(1, n).filter((d) => n % d === 0);

// ── Answers worked out again from the question text ─────────────────────────

type Board = 'bar' | 'sequence' | 'factors';
/** `mid`: what a scene that hands back rings; `final`: the keyed answer, from the words alone. */
type Expect = { node: string; board: Board; mid?: (t: string) => number; final: (t: string) => number };

const NEW: Record<string, Expect> = {
  // The lesson's own bar: a whole, the parts we know, the equal parts we find.
  EXT_G5_WS_B2_020: {
    node: 'gr5_mixed', board: 'bar',
    final: (t) => { const [start, left, joined, passed] = must(/there were (\d+) students.*?(\d+) students left and (\d+) students joined.*?If (\d+) students passed/, t); return start - left + joined - passed; },
  },
  EXT_G5_WS_B2_019: {
    node: 'gr5_mixed', board: 'bar',
    // Suman's age in the sum year, then the year Suman was born.
    mid: (t) => { const [y, sum, age, y2] = must(/in the year (\d{4}) was (\d+) years\. If \w+ celebrated his (\d+)\w* birthday in the year (\d{4})/, t); return sum - (age + (y - y2)); },
    final: (t) => { const [y, sum, age, y2] = must(/in the year (\d{4}) was (\d+) years\. If \w+ celebrated his (\d+)\w* birthday in the year (\d{4})/, t); return y - (sum - (age + (y - y2))); },
  },
  EXT_G5_WS_B3_031: {
    node: 'gr5_mixed', board: 'bar',
    mid: (t) => { const [a, o, total, each] = must(/cost of (\d+) apples and (\d+) oranges together is Rs\. (\d+)\. If the price of each orange is Rs\. (\d+)/, t); return (total - o * each) / a; },
    final: (t) => {
      const [a, o, total, each] = must(/cost of (\d+) apples and (\d+) oranges together is Rs\. (\d+)\. If the price of each orange is Rs\. (\d+)/, t);
      const [a2, o2] = must(/how much will (\d+) apples and (\d+) oranges cost/, t);
      return a2 * ((total - o * each) / a) + o2 * each;
    },
  },
  // Equal numbers of notes or stamps: one of each makes a set.
  EXT_G5_WS_B3_032: {
    node: 'gr5_mixed', board: 'bar',
    final: (t) => { const [a, b, c, all] = must(/Rs\. (\d+), Rs\. (\d+) and Rs\. (\d+)\. If she has Rs\. (\d+) in all/, t); return all / (a + b + c); },
  },
  EXT_G5_WS_B3_033: {
    node: 'gr5_mixed', board: 'bar',
    mid: (t) => { const [a, b, c, rs] = must(/stamps of (\d+) paise, (\d+) paise and (\d+) paise\. She paid Rs\. (\d+) in all/, t); return (rs * 100) / (a + b + c); },
    final: (t) => { const [a, b, c, rs] = must(/stamps of (\d+) paise, (\d+) paise and (\d+) paise\. She paid Rs\. (\d+) in all/, t); return 3 * ((rs * 100) / (a + b + c)); },
  },
  // The sequence strip, with the narrow mixed readers.
  EXT_G5_WS_01_018: {
    node: 'gr5_mixed', board: 'sequence',
    final: (t) => { const [n, from] = must(/(\d+)\w\w even number prior to (\d+)/, t); return upTo(1, from - 1).reverse().filter((x) => x % 2 === 0)[n - 1]; },
  },
  EXT_G5_WS_B2_014: {
    node: 'gr5_mixed', board: 'sequence',
    final: (t) => {
      const [total] = must(/add up to (\d+)/, t);
      expect(t).toMatch(/Five consecutive even numbers/);
      expect(t).toMatch(/fourth number/);
      const first = upTo(0, total).find((a) => a % 2 === 0 && a + (a + 2) + (a + 4) + (a + 6) + (a + 8) === total)!;
      return first + 6;
    },
  },
  EXT_G5_WS_B2_028: {
    node: 'gr5_mixed', board: 'sequence',
    final: (t) => {
      const [year] = must(/February (\d{4})/, t);
      const days = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
      return upTo(1, days).reduce((s, d) => s + d, 0);
    },
  },
  // The factor tree board: the most groups, the remainder of a sum, exactly three factors.
  'AIGEN_grade5_c2bc13fb-2c18-4a24-8b13-564560d9871e': {
    node: 'gr5_divisibility', board: 'factors',
    final: (t) => { const [n] = must(/has (\d+) chocolates/, t); const [k] = must(/more than (\d+) chocolates/, t); return Math.max(...factorsOf(n).filter((g) => n / g > k)); },
  },
  G5A_DIVISIBILITY_008: {
    node: 'gr5_divisibility', board: 'factors',
    final: (t) => {
      const [[d, r1], [d2, r2]] = Array.from(t.matchAll(/divided by (\d+), the remainder is (\d+)/g)).map((m) => [Number(m[1]), Number(m[2])]);
      expect(d2).toBe(d);
      const seen = new Set<number>();
      for (const a of upTo(1, 120)) for (const b of upTo(1, 120)) if (a % d === r1 && b % d === r2) seen.add((a + b) % d);
      expect(seen.size).toBe(1);
      return Array.from(seen)[0];
    },
  },
  G5A_DIVISIBILITY_003: {
    node: 'gr5_divisibility', board: 'factors',
    final: (t) => { const [lo, hi] = must(/from (\d+) to (\d+) have exactly three factors/, t); return upTo(lo, hi).filter((n) => factorsOf(n).length === 3).length; },
  },
};

type AnyScene = BarScene | SequenceScene | DigitScene | StripScene | SieveScene;

function problemsOf(scene: AnyScene): string[] {
  if (scene.board === 'bar') return barProblems(scene as BarScene);
  if (scene.board === 'sequence') return sequenceProblems(scene as SequenceScene);
  const goal = (scene as { goal: string }).goal;
  if (goal === 'digits') return digitProblems(scene as DigitScene);
  if (goal === 'strip') return stripProblems(scene as StripScene);
  return sieveProblems(scene as SieveScene);
}

/** What the scene rings, as a number. */
function rungOf(scene: AnyScene): number {
  if (scene.board === 'bar') { const v = (scene as BarScene).answer.value; return v.n / v.d; }
  if (scene.board === 'sequence') { const p = (scene as SequenceScene).expect.printed; return Number(p[p.length - 1]); }
  return (scene as DigitScene | StripScene | SieveScene).answer;
}

describe('newly served: the checks find nothing, and the answer agrees with the words', () => {
  for (const [id, e] of Object.entries(NEW)) {
    it(id, () => {
      const { r, lesson, living } = serve(e.node, id);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as AnyScene;
      expect(scene.board).toBe(e.board);
      expect(problemsOf(scene)).toEqual([]);
      expect(living!.intro).toEqual(lesson.beats.slice(0, living!.intro.length));
      const keyed = keyedNumber(r);
      const again = e.final(r.questionText);
      expect(again, `${id}: worked out ${again}, keyed ${keyed}`).toBe(keyed);
      if (e.mid) {
        // The scene rings what it works out; the lesson's own ending takes it on to the answer.
        expect(living!.after.length).toBeGreaterThan(0);
        expect(living!.after).toEqual(lesson.beats.slice(lesson.beats.length - living!.after.length));
        expect(rungOf(scene)).toBe(e.mid(r.questionText));
      } else {
        expect(living!.after).toEqual([]);
        expect(rungOf(scene)).toBe(keyed);
      }
      const plan = livingPlan(living!);
      for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
      expect(plan.asks.filter(Boolean).length).toBeLessThanOrEqual(2);
    });
  }

  it('serves at least 48 of gr5_mixed and 45 of gr5_divisibility (with the census)', () => {
    const served = (node: string) => {
      const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', `${node}.json`), 'utf8')) as Row[];
      return rows.filter((x) => { const l = teachFor(x.id); return l && livingLessonFor(node, x.id, l.beats, keyedText(x)); }).length;
    };
    expect(served('gr5_mixed')).toBeGreaterThanOrEqual(48);
    expect(served('gr5_divisibility')).toBeGreaterThanOrEqual(45);
  });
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

describe('mutation: each new rule catches a broken scene', () => {
  const one = sceneOf<BarScene>('gr5_mixed', 'EXT_G5_WS_B2_020');
  const two = sceneOf<BarScene>('gr5_mixed', 'EXT_G5_WS_B3_031');
  const notes = sceneOf<BarScene>('gr5_mixed', 'EXT_G5_WS_B3_032');
  const stamps = sceneOf<BarScene>('gr5_mixed', 'EXT_G5_WS_B3_033');
  const counted = sceneOf<SequenceScene>('gr5_mixed', 'EXT_G5_WS_01_018');
  const place = sceneOf<SequenceScene>('gr5_mixed', 'EXT_G5_WS_B2_014');
  const most = sceneOf<DigitScene>('gr5_divisibility', 'AIGEN_grade5_c2bc13fb-2c18-4a24-8b13-564560d9871e');
  const rem = sceneOf<StripScene>('gr5_divisibility', 'G5A_DIVISIBILITY_008');
  const three = sceneOf<SieveScene>('gr5_divisibility', 'G5A_DIVISIBILITY_003');

  it('the lesson\'s own bar: the whole, the known parts, the parts found', () => {
    bites(broken(one, (s) => { s.facts!.partWhole!.total = Q(1035); }), /picture: the bar is not the whole|picture: the answer is not/);
    bites(broken(one, (s) => { s.answer.brace = s.facts!.partWhole!.wholeBrace; }), /picture: the ring is not on one part we find/);
    bites(broken(one, (s) => { for (const f of framesOf(s)) if (f.ledger && / − /.test(f.ledger)) delete f.ledger; }), /picture: the known parts are never taken away/);
    bites(broken(one, (s) => { s.facts!.partWhole!.known = []; }), /picture: a whole needs parts we know and parts we find/);
    bites(broken(two, (s) => { s.braces.find((b) => b.id === s.facts!.partWhole!.restBrace)!.parts.pop(); }), /picture: the brace for what is left does not cover/);
    bites(broken(two, (s) => { s.braces.find((b) => b.id === s.facts!.partWhole!.knownBrace)!.parts.pop(); }), /picture: the brace for the known parts does not cover/);
    bites(broken(two, (s) => { for (const f of framesOf(s)) if (f.ledger && / ÷ /.test(f.ledger)) delete f.ledger; }), /picture: what is left is not shared equally on the ringed move/);
    bites(broken(two, (s) => { s.facts!.partWhole!.unknown.reverse(); s.facts!.partWhole!.unknown.push(s.facts!.partWhole!.known.shift()!); }), /picture: (every part is either known or found|the parts we find are not|the parts we know)/);
    bites(broken(two, (s) => { s.givens = s.givens.filter((g) => g !== 85); }), /picture: the whole is not a number the story gives/);
    bites(broken(two, (s) => {
      const id = s.facts!.partWhole!.unknown[0];
      framesOf(s)[0].write = [...(framesOf(s)[0].write ?? []), { at: 'part:' + id, value: Q(20), text: '20' } as never];
    }), /picture: the part \S+ is written before it is worked out/);
  });

  it('notes and stamps in sets: one of each in a set, the whole in equal sets, the chip counts them', () => {
    bites(broken(notes, (s) => { s.facts!.bundles!.items = [Q(5), Q(10), Q(25)]; }), /bundles: the set is not one of each value/);
    bites(broken(notes, (s) => { s.facts!.bundles!.items = [Q(5), Q(5), Q(20)]; }), /bundles: the values are two or more different whole numbers/);
    bites(broken(notes, (s) => { s.answer.value = Q(27); }), /bundles: the ring is not the number of sets/);
    bites(broken(notes, (s) => { for (const f of framesOf(s)) if (f.chip?.id === s.facts!.bundles!.chip) f.chip = { ...f.chip, value: Q(25), text: '25 sets' }; }), /bundles: the chip does not say how many sets are drawn/);
    bites(broken(notes, (s) => { s.braces.find((b) => b.id === s.facts!.bundles!.allBrace)!.parts.pop(); }), /bundles: the brace for everything does not cover it/);
    bites(broken(stamps, (s) => {
      const fs = framesOf(s);
      const cut = fs.find((f) => (f.cut ?? []).includes(s.facts!.bundles!.all))!;
      const at = fs.indexOf(cut);
      fs[0].cut = [...(fs[0].cut ?? []), s.facts!.bundles!.all];
      if (at !== 0) cut.cut = cut.cut!.filter((x) => x !== s.facts!.bundles!.all);
    }), /bundles: everything is cut into sets before the sets are counted/);
  });

  it('counted from a number: the 1st is the nearest of its kind, every term of that kind, 2 apart', () => {
    bites(broken(counted, (s) => { s.counted!.from = 107; }), /the 1st even number before 107 is 106/);
    bites(broken(counted, (s) => { s.counted!.kind = 'odd'; }), /is not odd|1st odd number/);
    bites(broken(counted, (s) => { s.counted!.dir = 'after'; }), /1st even number after 105|go up by 2/);
  });

  it('a middle from a total: the total shared by the count, the place ringed, every box added back', () => {
    bites(broken(place, (s) => { s.stated!.sum = Q(85); }), /the average times the count is not the total/);
    bites(broken(place, (s) => { s.place = 9; }), /the place asked for is not on the strip/);
    bites(broken(place, (s) => { s.pick = 'largest'; }), /a place and an end cannot both be asked/);
    bites(broken(place, (s) => { const mid = s.lines.find((l) => l.kind === 'middle')!; mid.frames[0].from = { ...mid.frames[0].from, t0: ['tag:last'] }; }), /the total in the middle row is not the one the question gives/);
    bites(broken(place, (s) => { for (const l of s.lines) for (const f of l.frames) if (f.ringBoxes) delete f.ringBoxes; }), /the place asked for is never ringed/);
  });

  it('the most groups: the greatest factor whose partner is more than the rule, and the next one up checked', () => {
    bites(broken(most, (s) => { s.answer = 12; }), /the answer is 14, not 12/);
    bites(broken(most, (s) => { s.factorAsk = { kind: 'most', more: 6 }; }), /the answer is 12, not 14|a share of 6 is not more than 6/);
    bites(broken(most, (s) => { const c = s.rows.find((r) => r.id === 'c')!; c.tokens[2].text = '28'; c.tokens[4].text = '3'; c.text = c.tokens.map((t) => t.text).join(' '); }), /the check is not the next factor up/);
    bites(broken(most, (s) => { for (const l of s.lines) for (const f of l.frames) if (f.from?.['r:res:s']) f.from['r:res:s'] = ['n:n0']; }), /the share and the groups do not come from their pair|comes from nothing/);
  });

  it('the remainder of a sum: the picked numbers, the remainders added, one step taken out', () => {
    bites(broken(rem, (s) => { s.sumOf = [12, 17]; }), /a picked number does not leave its remainder/);
    bites(broken(rem, (s) => { s.sumOf = [13, 25]; }), /the picked numbers make 38, not 29/);
    bites(broken(rem, (s) => { s.remainders = [4, 6]; }), /the remainders make 10, which does not leave 2|a remainder is not a given one/);
    bites(broken(rem, (s) => { s.points = s.points.filter((p) => p.id !== 'p2'); }), /the multiples drawn are not 1 to 4 steps|a point that is not there/);
    bites(broken(rem, (s) => { const c = s.lines.find((l) => l.kind === 'check')!; c.kind = 'work'; for (const f of c.frames) delete f.tick; }), /no check that 9 and 2 make 11/);
  });

  it('exactly three factors: the squares only, crossed by their own factor count', () => {
    bites(broken(three, (s) => { s.givens = [1, 70]; }), /the list is not the square numbers up to 70/);
    bites(broken(three, (s) => { for (const l of s.lines) for (const f of l.frames) if (f.cross) f.cross = { ...f.cross, cells: f.cross.cells.filter((c) => c !== 'c16') }; }), /crosses 1 36, not 1 16 36|crosses .* not/);
    bites(broken(three, (s) => { s.primes = true; }), /three factors is one clue, with no prime sieve|the primes are never ringed/);
  });

  it('counts its mutation tests', () => {
    // eslint-disable-next-line no-console
    console.log('mixed round three mutation tests', mutations);
    expect(mutations).toBeGreaterThanOrEqual(30);
  });
});

// ── What stays refused ──────────────────────────────────────────────────────

function withText(beats: TeachBeat[], from: string, to: string): TeachBeat[] {
  const copy = JSON.parse(JSON.stringify(beats)) as TeachBeat[];
  for (const b of copy) for (const op of b.board ?? []) if (op.op === 'write' && op.text.includes(from)) op.text = op.text.replace(from, to);
  return copy;
}

describe('refusals', () => {
  it('keeps the lessons whose route the boards do not draw', () => {
    for (const [node, id] of [
      ['gr5_mixed', 'EXT_G5_WS_B3_026'], // halves first, then one either side
      ['gr5_mixed', 'EXT_G5_WS_B5_023'], // the lesson's route is the square pattern
      ['gr5_mixed', 'EXT_G5_WS_B2_029'], // handshakes
      ['gr5_mixed', 'EXT_G5_WS_01_020'], // a letter key, K − 23
      ['gr5_divisibility', 'G5A_DIVISIBILITY_004'], // several numbers, one a square
      ['gr5_divisibility', 'AIGEN_grade5_24d92d6d-e0e5-49c9-a5e9-9d4d08e2d87e'], // tests 42 itself
    ]) expect(serve(node, id).living, id).toBeNull();
  });
  it('refuses the remainder of a sum when the lesson does not make 29 from its own numbers', () => {
    const id = 'G5A_DIVISIBILITY_008';
    const { r, lesson } = serve('gr5_divisibility', id);
    expect(livingLessonFor('gr5_divisibility', id, withText(lesson.beats, '9 + 4 = 13', '9 + 5 = 14'), keyedText(r))).toBeNull();
    expect(livingLessonFor('gr5_divisibility', id, withText(lesson.beats, '4 + 7 = 11', '4 + 7 = 12'), keyedText(r))).toBeNull();
  });
  it('refuses the most groups when the lesson never shares the number out by the answer', () => {
    const id = 'AIGEN_grade5_c2bc13fb-2c18-4a24-8b13-564560d9871e';
    const { r, lesson } = serve('gr5_divisibility', id);
    const living = livingLessonFor('gr5_divisibility', id, withText(lesson.beats, '84 ÷ 14 = 6', '84 ÷ 12 = 7'), keyedText(r));
    expect(living === null || (living.scene as unknown as { goal: string }).goal !== 'digits').toBe(true);
  });
  it('refuses exactly three factors when the lesson lists the squares wrongly', () => {
    const id = 'G5A_DIVISIBILITY_003';
    const { r, lesson } = serve('gr5_divisibility', id);
    expect(livingLessonFor('gr5_divisibility', id, withText(lesson.beats, '1, 4, 9, 16, 25, 36, 49', '1, 4, 9, 16, 25, 36'), keyedText(r))).toBeNull();
  });
  it('refuses a picture bar whose whole the story does not give', () => {
    const id = 'EXT_G5_WS_B2_020';
    const { r, lesson } = serve('gr5_mixed', id);
    const beats = JSON.parse(JSON.stringify(lesson.beats).replace('"brace":"1034 students"', '"brace":"1035 students"')) as TeachBeat[];
    expect(JSON.stringify(beats)).toContain('1035 students');
    expect(livingLessonFor('gr5_mixed', id, beats, keyedText(r))).toBeNull();
  });
});
