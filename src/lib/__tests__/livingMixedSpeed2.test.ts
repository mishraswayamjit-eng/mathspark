import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';
import { livingLessonFor } from '@/lib/living/registry';
import { barProblems } from '@/lib/living/bar/checks';
import { journeyProblems } from '@/lib/living/journey/checks';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import type { BarScene } from '@/lib/living/bar/types';
import type { JourneyScene } from '@/lib/living/journey/types';

// The second mixed and speed round (design/living-maths/boards/mixed-speed-round2.md): every
// question it newly serves, each checked against an answer worked out here from the question's
// own words (plain arithmetic, sharing no code with the boards); one broken scene for every truth
// rule the round adds; and the shapes it still refuses.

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
function serve(node: string, id: string) {
  const r = row(node, id);
  const lesson = teachFor(id);
  if (!lesson) throw new Error(`no lesson ${id}`);
  return { r, lesson, living: livingLessonFor(node, id, lesson.beats, keyedText(r)) };
}

// ── Answers worked out again from the question text ─────────────────────────

const ORDINALS: Record<string, number> = { thirteenth: 13, fourteenth: 14, fifteenth: 15 };
function keyedNumber(text: string): number {
  const t = text.trim().toLowerCase();
  if (t in ORDINALS) return ORDINALS[t];
  const m = /-?\d+(?:\.\d+)?/.exec(t.replace(/,/g, ''));
  if (!m) throw new Error(`no number in "${text}"`);
  return Number(m[0]);
}
function must(re: RegExp, text: string): number[] {
  const m = re.exec(text);
  if (!m) throw new Error(`"${text}" does not match ${re}`);
  return m.slice(1).map((x) => (/^\d+(\.\d+)?$/.test(x) ? Number(x) : NaN));
}
function people(list: string): number {
  return list.split(/, | and /).length;
}

/** What the scene rings (`mid`, for a scene that hands back) and the final answer, from the words alone. */
type Expect = { node: string; board: 'bar' | 'journey'; mid?: (t: string) => number; final: (t: string) => number };

const NEW: Record<string, Expect> = {
  // One age moved twice, ages given only as a sum.
  EXT_G5_WS_B2_015: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [a, b, c] = must(/(\d+) years hence, \w+ will be (\d+) years old.*?(\d+) years ago/, t); return b - a - c; } },
  EXT_G5_WS_B2_016: {
    node: 'gr5_mixed', board: 'bar',
    final: (t) => { const m = /ages of (.+?) add up to (\d+) years.*?(\d+) years ago/.exec(t)!; return Number(m[2]) - people(m[1]) * Number(m[3]); },
  },
  EXT_G5_WS_B2_017: {
    node: 'gr5_mixed', board: 'bar',
    final: (t) => { const m = /In (\d{4}), the sum of the ages of (.+?) was (\d+) years.*?in the year (\d{4})/.exec(t)!; return Number(m[3]) + people(m[2]) * (Number(m[4]) - Number(m[1])); },
  },
  EXT_G5_WS_B2_018: {
    node: 'gr5_mixed', board: 'bar',
    final: (t) => { const m = /(\d+) years from now the ages of (.+?) will add up to (\d+) years.*?(\d+) years ago/.exec(t)!; return Number(m[3]) - people(m[2]) * (Number(m[1]) + Number(m[4])); },
  },
  // A balance put right: the wrong entry counted the amount the wrong way, so it moves twice.
  EXT_G5_WS_B2_024: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [x, b] = must(/expenditure of Rs\. (\d+) was considered as income.*?balance was Rs\. (\d+)/, t); return b - 2 * x; } },
  EXT_G5_WS_B2_025: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [x, b] = must(/income of Rs\. (\d+) was written as expenditure.*?balance was Rs\. (\d+)/, t); return b + 2 * x; } },
  // One share given and how many more or fewer the other has.
  EXT_G5_WS_B2_022: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [f, g] = must(/(\d+) fewer boys than girls.*?girls is (\d+)/, t); return g + (g - f); } },
  EXT_G5_WS_B2_023: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [a, m] = must(/received (\d+) votes.*?majority of (\d+)/, t); return a + (a + m); } },
  // Long names that now fit.
  VAR2_EXT_G5_WS_B2_012_04_p2b: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [, a, , b, k] = must(/(\w+) is (\d+) years old and (\w+) is (\d+) years old.*?after (\d+) years/, t); return a + b + 2 * k; } },
  VAR2_EXT_G5_WS_B2_013_02: { node: 'gr5_mixed', board: 'bar', final: ratioAge },
  VAR2_EXT_G5_WS_B2_015_02: { node: 'gr5_mixed', board: 'bar', final: ratioAge },
  // An average with a newcomer.
  VAR_EXT_G5_WS_B2_012_02: { node: 'gr5_mixed', board: 'bar', final: newAverage },
  VAR_EXT_G5_WS_B2_013_02: { node: 'gr5_mixed', board: 'bar', final: newAverage },
  VAR_EXT_G5_WS_B2_013_05_b2: { node: 'gr5_mixed', board: 'bar', final: newAverage },
  // A queue or a staircase counted from both ends.
  EXT_G5_WS_01_017: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [a, b, c] = must(/(\d+)(?:st|nd|rd|th) from the beginning.*?(\d+)(?:st|nd|rd|th) from the end.*?(\d+) people/, t); return a + b + c; } },
  EXT_G5_WS_B3_034: {
    node: 'gr5_mixed', board: 'bar',
    mid: (t) => { const [a, b] = must(/(\d+)(?:st|nd|rd|th) step.*?from the bottom and (\d+)(?:st|nd|rd|th) from top/, t); return a + b - 1; },
    final: (t) => { const [a, b] = must(/(\d+)(?:st|nd|rd|th) step.*?from the bottom and (\d+)(?:st|nd|rd|th) from top/, t); return (a + b - 1 + 1) / 2; },
  },
  EXT_G5_WS_B3_035: {
    node: 'gr5_mixed', board: 'bar',
    mid: (t) => { const [a, b] = must(/(\d+)(?:st|nd|rd|th) from the front and (\d+)(?:st|nd|rd|th) from the back/, t); return a + b - 1; },
    final: (t) => { const [a, b] = must(/(\d+)(?:st|nd|rd|th) from the front and (\d+)(?:st|nd|rd|th) from the back/, t); const middle = (a + b - 1 + 1) / 2; return Math.abs(a - middle) - 1; },
  },
  // Two groups that overlap.
  EXT_G5_WS_B2_026: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [n, a, b, c] = must(/class of (\d+) students, exactly (\d+) have been to \w+ and exactly (\d+) have been to \w+\. (\d+) students have been to both/, t); return n - (a + b - c); } },
  EXT_G5_WS_B2_027: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [n, h] = must(/there are (\d+) students in all.*?(\d+) students speak Hindi/, t); return n - h; } },
  // Two neighbouring multiples.
  EXT_G5_WS_B3_027: { node: 'gr5_mixed', board: 'bar', final: (t) => { const [k, s] = must(/two consecutive multiples of (\d+) is (\d+)/, t); return (s + k) / 2; } },
  // A second mover who keeps pace at one steady speed.
  'AIGEN_grade5_7c4fc3bc-d48a-4421-952e-19b607aebd1b': {
    node: 'gr5_speed', board: 'journey',
    final: (t) => { const [d, a, b] = must(/park that is (\d+) km away\. He jogs at (\d+) km\/hr to the park and walks back home at (\d+) km\/hr/, t); return (2 * d) / (d / a + d / b); },
  },
  'AIGEN_grade5_a6765258-aa69-4276-8490-060e8e11c0d8': {
    node: 'gr5_speed', board: 'journey',
    final: (t) => {
      const [d1, s1, d2, s2, d3, s3] = must(/first (\d+) km at (\d+) km\/hr.*?next (\d+) km at (\d+) km\/hr.*?last (\d+) km at (\d+) km\/hr/, t);
      const [whole] = must(/entire (\d+) km/, t);
      if (whole !== d1 + d2 + d3) throw new Error('the bus does not go the same way');
      return whole / (d1 / s1 + d2 / s2 + d3 / s3);
    },
  },
};

function ratioAge(t: string): number {
  const m = /ages of (\w+) and (\w+) are in the ratio (\d+):(\d+)\. If (\w+) is (\d+)/.exec(t)!;
  const [r1, r2, v] = [Number(m[3]), Number(m[4]), Number(m[6])];
  return m[5] === m[1] ? (v * r2) / r1 : (v * r1) / r2;
}
function newAverage(t: string): number {
  const [n, mean, x] = must(/average of (\d+) numbers is (\d+)\. When a new number (\d+) is added/, t);
  return (n * mean + x) / (n + 1);
}

function problemsOf(scene: BarScene | JourneyScene): string[] {
  return scene.board === 'journey' ? journeyProblems(scene as JourneyScene) : barProblems(scene as BarScene);
}

describe('newly served: the checks find nothing, and the answer agrees with the words', () => {
  for (const [id, e] of Object.entries(NEW)) {
    it(id, () => {
      const { r, lesson, living } = serve(e.node, id);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as BarScene | JourneyScene;
      expect(scene.board).toBe(e.board);
      expect(problemsOf(scene)).toEqual([]);
      const keyed = keyedNumber(keyedText(r));
      const again = e.final(r.questionText);
      expect(Math.abs(again - keyed), `${id}: worked out ${again}, keyed ${keyed}`).toBeLessThan(1e-9);
      const rung = Number((scene.answer.value as { n: number; d: number }).n) / Number((scene.answer.value as { n: number; d: number }).d);
      if (e.mid) {
        // The scene rings the whole line; the lesson's own ending takes it on to the answer.
        expect(living!.after.length).toBeGreaterThan(0);
        expect(living!.after).toEqual(lesson.beats.slice(lesson.beats.length - living!.after.length));
        expect(Math.abs(rung - e.mid(r.questionText))).toBeLessThan(1e-9);
      } else {
        expect(living!.after).toEqual([]);
        expect(Math.abs(rung - keyed)).toBeLessThan(1e-9);
      }
      for (const line of livingSpokenLines(livingPlan(living!))) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
    });
  }
});

// ── One broken scene for every new truth rule ───────────────────────────────

function bar(node: string, id: string): BarScene {
  const s = serve(node, id).living?.scene as BarScene | undefined;
  if (!s || s.board !== 'bar') throw new Error(`${id} is not a bar scene`);
  return s;
}
function journey(id: string): JourneyScene {
  const s = serve('gr5_speed', id).living?.scene as JourneyScene | undefined;
  if (!s || s.board !== 'journey') throw new Error(`${id} is not a journey scene`);
  return s;
}
function brokenBar(s: BarScene, mutate: (x: BarScene) => void): string {
  const copy = JSON.parse(JSON.stringify(s)) as BarScene;
  expect(barProblems(copy)).toEqual([]);
  mutate(copy);
  return barProblems(copy).join('\n');
}
function brokenJourney(s: JourneyScene, mutate: (x: JourneyScene) => void): string {
  const copy = JSON.parse(JSON.stringify(s)) as JourneyScene;
  expect(journeyProblems(copy)).toEqual([]);
  mutate(copy);
  return journeyProblems(copy).join('\n');
}
const Q = (n: number) => ({ n, d: 1 });

describe('mutation: each new rule catches a broken scene', () => {
  const ratio = bar('gr5_mixed', 'VAR2_EXT_G5_WS_B2_013_02');
  const sum = bar('gr5_mixed', 'EXT_G5_WS_B2_016');
  const balance = bar('gr5_mixed', 'EXT_G5_WS_B2_024');
  const join = bar('gr5_mixed', 'VAR_EXT_G5_WS_B2_012_02');
  const more = bar('gr5_mixed', 'EXT_G5_WS_B2_022');
  const queue = bar('gr5_mixed', 'EXT_G5_WS_01_017');
  const stairs = bar('gr5_mixed', 'EXT_G5_WS_B3_034');
  const neither = bar('gr5_mixed', 'EXT_G5_WS_B2_026');
  const only = bar('gr5_mixed', 'EXT_G5_WS_B2_027');
  const next = bar('gr5_mixed', 'EXT_G5_WS_B3_027');
  const keepPace = journey('AIGEN_grade5_a6765258-aa69-4276-8490-060e8e11c0d8');

  it('a long name fits only where it measures inside the name column at 12px', () => {
    const long = ratio.bars.find((b) => b.name.length > 8);
    expect(long).toBeDefined();
    expect(brokenBar(ratio, (s) => { s.bars.find((b) => b.name === long!.name)!.name = 'Chandrasekhar'; })).toMatch(/too long for a phone/);
    expect(brokenBar(ratio, (s) => { delete s.large; })).toMatch(/too long for a phone/);
  });
  it('steps: every person moves by the step, and the asked total follows', () => {
    expect(brokenBar(sum, (s) => { s.facts!.steps!.known = Q(26); })).toMatch(/total asked is not the known total moved/);
    expect(brokenBar(sum, (s) => { s.facts!.steps!.per = 3; })).toMatch(/every person who moves must be named|total asked is not/);
    expect(brokenBar(balance, (s) => { s.bars[0].parts[1].units = Q(500); })).toMatch(/piece \S+ is not 600|tape is not the larger total/);
  });
  it('an average with a newcomer: the last piece is the newcomer, two tapes of one length', () => {
    expect(brokenBar(join, (s) => { s.facts!.averageJoin!.added = Q(77); })).toMatch(/last piece is not the newcomer/);
    expect(brokenBar(join, (s) => { s.facts!.averageJoin!.newMean = Q(53); })).toMatch(/new level is not|ring is not the new average/);
  });
  it('one share and how many more: the extra piece is the gap, the chip says both', () => {
    expect(brokenBar(more, (s) => { s.facts!.moreTotal!.gap = Q(12); })).toMatch(/extra piece is not the gap/);
    expect(brokenBar(more, (s) => { s.facts!.moreTotal!.value = Q(41); })).toMatch(/is not the 41 the story gives/);
  });
  it('a queue: the stretches are the two counts and the people between', () => {
    expect(brokenBar(queue, (s) => { s.facts!.line!.between = 6; })).toMatch(/stretches are not the front count/);
    expect(brokenBar(queue, (s) => { s.braces.find((b) => b.id === 'fr')!.parts = ['f', 'm']; })).toMatch(/count from one end does not cover its own stretch/);
  });
  it('a staircase: the person counted from both ends is one place inside both counts', () => {
    expect(brokenBar(stairs, (s) => { s.facts!.line!.front = 12; })).toMatch(/two counts do not both include the person/);
    expect(brokenBar(stairs, (s) => { s.braces.find((b) => b.id === 'bk')!.parts = ['b']; })).toMatch(/does not reach the person/);
  });
  it('two groups: the overlap is in both braces, and the tape is everyone', () => {
    expect(brokenBar(neither, (s) => { s.facts!.sets!.both = Q(7); })).toMatch(/overlap is not the number in both/);
    expect(brokenBar(neither, (s) => { s.braces.find((b) => b.id === 'B')!.parts = ['b']; })).toMatch(/second brace does not cover both/);
    expect(brokenBar(only, (s) => { s.facts!.sets!.total = Q(31); })).toMatch(/tape is not everyone/);
  });
  it('two neighbours: they are one step apart and both of their kind', () => {
    expect(brokenBar(next, (s) => { s.facts!.consecutive!.step = 3; })).toMatch(/gap between two neighbours is 3/);
    expect(brokenBar(next, (s) => { s.facts!.consecutive!.kind = 'odd'; })).toMatch(/not both odd numbers/);
  });
  it('a second mover: the whole distance, and the ring on the average', () => {
    expect(brokenJourney(keepPace, (s) => { s.twin!.dist = Q(301); })).toMatch(/does not cover the trip's whole distance/);
    expect(brokenJourney(keepPace, (s) => { s.answer = { at: 'total:time', value: Q(6) }; })).toMatch(/ring must be on it/);
  });
});

// ── What stays refused ──────────────────────────────────────────────────────

function withStory(beats: TeachBeat[], from: string, to: string): TeachBeat[] {
  const copy = JSON.parse(JSON.stringify(beats)) as TeachBeat[];
  for (const b of copy) for (const op of b.board ?? []) if (op.op === 'write' && op.text.includes(from)) op.text = op.text.replace(from, to);
  return copy;
}

describe('refusals', () => {
  it('keeps the lessons whose working the board does not draw', () => {
    for (const [node, id] of [
      ['gr5_mixed', 'EXT_G5_WS_B3_026'], // halves first, then one either side: not a bar with a gap
      ['gr5_mixed', 'VAR_EXT_G5_WS_B2_012_04'], // an average whose smallest number is too thin to label
      // EXT_G5_WS_B2_014 (five consecutive numbers) left this list in mixed round three: the
      // sequence board, the later board it waited for, now serves it (livingMixed3.test.ts).
      ['gr5_speed', 'EXT_G5_FP_2024_008'], // a speed given as "17 km/hr slower": not read yet
      ['gr5_speed', 'AIGEN_grade5_4a0451d9-932e-40a5-b895-2ac2b7d2e2cd'], // half the time at each speed
    ]) expect(serve(node, id).living, id).toBeNull();
  });
  it('refuses a second mover who does not go the same distance', () => {
    const id = 'AIGEN_grade5_a6765258-aa69-4276-8490-060e8e11c0d8';
    const { r, lesson } = serve('gr5_speed', id);
    expect(livingLessonFor('gr5_speed', id, withStory(lesson.beats, 'Bus: 300 km', 'Bus: 320 km'), keyedText(r))).toBeNull();
  });
  it('refuses a queue whose sum the lesson does not write', () => {
    const id = 'EXT_G5_WS_01_017';
    const { r, lesson } = serve('gr5_mixed', id);
    expect(livingLessonFor('gr5_mixed', id, withStory(lesson.beats, '10 + 5 + 8 = 23', '10 + 13 = 23'), keyedText(r))).toBeNull();
  });
});
