import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { q, type Q } from '@/lib/living/build/rational';
import { buildCrossingThree, buildHalfNext, buildTurnRest } from '@/lib/living/geometry/buildRound2Angles';
import { buildExterior, buildIsoPlus, buildReach, buildTriParts } from '@/lib/living/geometry/buildRound2Triangles';
import { geometryProblems } from '@/lib/living/geometry/checks';
import { geometryFromLesson } from '@/lib/living/geometry/fromLesson';
import { round2FromLesson } from '@/lib/living/geometry/fromLessonRound2';
import type { GeoScene, StageItem } from '@/lib/living/geometry/types';

/**
 * Round 2 of the geometry board (design/living-maths/boards/triangles-angles-round2.md): figures
 * built from the numbers a lesson states. What the new generators make and refuse, that every new
 * truth rule catches the lie it is for, which questions the readers take and leave, and an
 * independent check of every newly served question against its own question text.
 */

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const SERVED_BEFORE = JSON.parse(readFileSync(path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingGeometryServed.json'), 'utf8')) as Record<string, string>;

const no = { fraction: false };
const triX = () => buildTriParts({ id: 'tx', angles: [{ parts: 1, label: 'x' }, { parts: 3, label: '3x' }, { parts: 1, label: 'x + 20', extra: q(20) }], result: 1, ratio: false }) as GeoScene;
const triR = () => buildTriParts({ id: 'tr', angles: [{ parts: 3, label: '3 parts' }, { parts: 5, label: '5 parts' }, { parts: 7, label: '7 parts' }], result: 2, ratio: true }) as GeoScene;
const short = () => buildReach({ id: 'rs', unit: 'cm', ...no, a: q(8), b: q(6), c: q(15) }) as GeoScene;
const flat = () => buildReach({ id: 'rf', unit: 'cm', ...no, a: q(3), b: q(4), c: q(7) }) as GeoScene;
const meet = () => buildReach({ id: 'rm', unit: 'm', ...no, a: q(6), b: q(6), c: q(10) }) as GeoScene;
const ext = () => buildExterior({ id: 'ex', ext: q(110), diff: q(20) }) as GeoScene;
const isoP = () => buildIsoPlus({ id: 'ip', unit: 'cm', per: q(56), extra: q(8) }) as GeoScene;
const half = () => buildHalfNext({ id: 'hn', known: { value: q(72), fraction: false } }) as GeoScene;
const rest = () => buildTurnRest({ id: 'tn', known: { value: q(65), fraction: false } }) as GeoScene;
const three = () => buildCrossingThree({ id: 'c3', three: q(250) }) as GeoScene;

const clone = (s: GeoScene): GeoScene => JSON.parse(JSON.stringify(s)) as GeoScene;
const item = (s: GeoScene, id: string) => s.stage.items.find((i) => i.id === id) as StageItem;
const measure = (s: GeoScene, id: string) => s.stage.measures.find((m) => m.id === id)!;
/** The scene's problems mention this rule. */
function bites(s: GeoScene, rule: string): void {
  const problems = geometryProblems(s);
  expect(problems.some((p) => p.includes(rule)), `expected a "${rule}" problem, got ${JSON.stringify(problems)}`).toBe(true);
}

describe('geometry board, round 2: generators', () => {
  it('makes clean scenes with the right answers', () => {
    const cases: Array<[GeoScene | null, number]> = [
      [triX(), 96], [triR(), 84], [short(), 14], [flat(), 7], [meet(), 12], [ext(), 70], [isoP(), 16],
      [half(), 54], [rest(), 295], [three(), 70],
      [buildTriParts({ id: 't3', angles: [{ parts: 1, label: 'x' }, { parts: 2, label: '2x' }, { parts: 3, label: '3x' }], result: 2, ratio: false }), 90],
      [buildHalfNext({ id: 'h2', known: { value: q(65), fraction: false } }), 57.5],
      [buildReach({ id: 'r4', unit: 'cm', fraction: false, a: q(15, 2), b: q(15, 2), c: q(9) }), 15],
    ];
    for (const [s, want] of cases) {
      expect(s).not.toBeNull();
      expect(geometryProblems(s!), s!.id).toEqual([]);
      expect(s!.result.value.n / s!.result.value.d, s!.id).toBeCloseTo(want, 9);
    }
  });

  it('refuses impossible or unwritable figures', () => {
    expect(buildTriParts({ id: 'r', angles: [{ parts: 1, label: 'x' }, { parts: 2, label: '2x' }, { parts: 4, label: '4x' }], result: 2, ratio: false })).toBeNull(); // 180 ÷ 7
    expect(buildTriParts({ id: 'r', angles: [{ parts: 1, label: 'x' }, { parts: 3, label: '3x' }, { parts: 1, label: 'x + 200', extra: q(200) }], result: 1, ratio: false })).toBeNull();
    expect(buildTriParts({ id: 'r', angles: [{ parts: 1, label: 'x' }, { parts: 3, label: '3x' }, { parts: 2, label: '2x' }], result: 0, ratio: false })).toBeNull(); // the answer is a plain part
    expect(buildReach({ id: 'r', unit: 'cm', fraction: false, a: q(9), b: q(4), c: q(8) })).toBeNull(); // the base is not the longest
    expect(buildExterior({ id: 'r', ext: q(110), diff: q(110) })).toBeNull();
    expect(buildExterior({ id: 'r', ext: q(180), diff: q(20) })).toBeNull();
    expect(buildIsoPlus({ id: 'r', unit: 'cm', per: q(30), extra: q(12) })).toBeNull(); // 6, 6, 18 cannot close
    expect(buildIsoPlus({ id: 'r', unit: 'cm', per: q(20), extra: q(1) })).toBeNull(); // 19 ÷ 3
    expect(buildHalfNext({ id: 'r', known: { value: q(180), fraction: false } })).toBeNull();
    expect(buildTurnRest({ id: 'r', known: { value: q(90), fraction: false } })).toBeNull();
    expect(buildCrossingThree({ id: 'r', three: q(180) })).toBeNull();
    expect(buildCrossingThree({ id: 'r', three: q(270) })).toBeNull(); // a square crossing: no smaller next door
  });

  it('the reach scene shows the sides failing to meet exactly as they fail', () => {
    // 8 + 6 = 14 < 15: flat, the left end at 8 and the right end at 15 − 6 = 9, a gap of exactly 1.
    const s = short();
    const L = item(s, 'armL') as Extract<StageItem, { kind: 'arm' }>;
    const R = item(s, 'armR') as Extract<StageItem, { kind: 'arm' }>;
    expect([L.to, R.to]).toEqual([0, 180]);
    expect(R.at[0] - R.len - (L.at[0] + L.len)).toBeCloseTo(1, 9);
    // 3 + 4 = 7: they only just touch.
    const f = flat();
    const fl = item(f, 'armL') as Extract<StageItem, { kind: 'arm' }>;
    const fr = item(f, 'armR') as Extract<StageItem, { kind: 'arm' }>;
    expect(fr.at[0] - fr.len - (fl.at[0] + fl.len)).toBeCloseTo(0, 9);
    // 6 + 6 = 12 > 10: the tips meet above the base.
    const m = meet();
    const ml = item(m, 'armL') as Extract<StageItem, { kind: 'arm' }>;
    const mr = item(m, 'armR') as Extract<StageItem, { kind: 'arm' }>;
    const tip = (a: typeof ml, deg: number) => [a.at[0] + a.len * Math.cos(deg * Math.PI / 180), a.at[1] - a.len * Math.sin(deg * Math.PI / 180)];
    const [x1, y1] = tip(ml, ml.to);
    const [x2, y2] = tip(mr, mr.to);
    expect(Math.hypot(x1 - x2, y1 - y2)).toBeLessThan(1e-9);
    expect(y1).toBeLessThan(0);
  });
});

describe('geometry board, round 2: every new truth rule bites', () => {
  it('tornParts: corners are their equal parts, laid side by side, the extra flush at the far end', () => {
    let s = clone(triX());
    (item(s, 'wB') as { parts?: number }).parts = 2;
    bites(s, 'equal parts');
    s = clone(triX());
    const wA = item(s, 'wA') as Extract<StageItem, { kind: 'wedge' }>;
    wA.to = { ...wA.to!, start: q(wA.to!.start.n / wA.to!.start.d + 4) };
    bites(s, 'leave a gap or overlap');
    s = clone(triX());
    const wX = item(s, 'wX') as Extract<StageItem, { kind: 'wedge' }>;
    wX.to = { ...wX.to!, start: q(0) };
    bites(s, 'far end of its torn corner');
    s = clone(triX());
    measure(s, 'x').value = q(25);
    bites(s, 'not drawn as big as its label');
    s = clone(triX());
    const wC = item(s, 'wC') as Extract<StageItem, { kind: 'wedge' }>;
    wC.to = { ...wC.to!, at: [250, 120] };
    bites(s, 'laid away from');
    // Parts without the claim that makes them true.
    s = clone(triR());
    s.claims = s.claims.filter((c) => c.kind !== 'tornParts');
    bites(s, 'must claim "tornParts"');
    bites(s, 'cut into parts without the parts claim');
    // The exterior angle is filled by the far corners and nothing else.
    s = clone(ext());
    (item(s, 'wB') as { parts?: number }).parts = 3;
    bites(s, 'equal parts');
  });

  it('together: the parts lie side by side, cover the target, add up to it, and are equal when said to be', () => {
    let s = clone(half());
    const h1 = item(s, 'h1') as Extract<StageItem, { kind: 'wedge' }>;
    h1.sweep = q(50);
    measure(s, 'm1').value = q(50);
    bites(s, 'together');
    s = clone(half());
    const a = item(s, 'h1') as Extract<StageItem, { kind: 'wedge' }>;
    const b = item(s, 'h2') as Extract<StageItem, { kind: 'wedge' }>;
    a.sweep = q(50); b.start = q(50); b.sweep = q(58);
    measure(s, 'm1').value = q(50); measure(s, 'm2').value = q(58);
    bites(s, 'equal parts are not equal');
    s = clone(three());
    (item(s, 'wT') as Extract<StageItem, { kind: 'wedge' }>).at = [171, 76];
    bites(s, 'is not at the point of');
  });

  it('between: the angle lies between the two lines', () => {
    const s = clone(rest());
    const lb = item(s, 'lineB') as Extract<StageItem, { kind: 'seg' }>;
    lb.to = [lb.to[0] + 20, lb.to[1]];
    lb.from = [lb.from[0] - 20, lb.from[1]];
    bites(s, 'does not lie between the two lines');
  });

  it('reach: drawn to its labels, the tally the two sides end to end, and the swing shows the truth', () => {
    let s = clone(short());
    (item(s, 'base') as Extract<StageItem, { kind: 'seg' }>).to = [14, 0];
    bites(s, 'base is not drawn as long as its label');
    s = clone(short());
    // Too short to close, but drawn meeting.
    const L = item(s, 'armL') as Extract<StageItem, { kind: 'arm' }>;
    const R = item(s, 'armR') as Extract<StageItem, { kind: 'arm' }>;
    L.to = 30; R.to = 150;
    bites(s, 'must lie flat');
    s = clone(meet());
    (item(s, 'armL') as Extract<StageItem, { kind: 'arm' }>).to = 0;
    (item(s, 'armR') as Extract<StageItem, { kind: 'arm' }>).to = 180;
    bites(s, 'drawn apart');
    s = clone(short());
    (item(s, 'tally') as Extract<StageItem, { kind: 'seg' }>).to[0] = 13;
    bites(s, 'end to end');
    s = clone(short());
    (item(s, 'armL') as Extract<StageItem, { kind: 'arm' }>).len = 7;
    bites(s, 'left side is not drawn as long');
    s = clone(short());
    for (const line of s.lines) for (const f of line.frames) f.stage = (f.stage ?? []).filter((o) => o.op !== 'swing');
    bites(s, 'swing exactly once');
    s = clone(short());
    measure(s, 'sc').value = q(7);
    bites(s, 'base is not the longest');
  });

  it('extraSide: the marked part is its share of the side, flush with the end corner, just beside it', () => {
    let s = clone(isoP());
    const xs = item(s, 'xs') as Extract<StageItem, { kind: 'seg' }>;
    xs.from = [xs.from[0] - 20, xs.from[1]];
    bites(s, 'share of the edge');
    s = clone(isoP());
    const ys = item(s, 'xs') as Extract<StageItem, { kind: 'seg' }>;
    ys.from = [ys.from[0] - 10, ys.from[1]]; ys.to = [ys.to[0] - 10, ys.to[1]];
    bites(s, "end corner");
    s = clone(isoP());
    const zs = item(s, 'xs') as Extract<StageItem, { kind: 'seg' }>;
    zs.from = [zs.from[0], zs.from[1] + 20]; zs.to = [zs.to[0], zs.to[1] + 20];
    bites(s, 'just beside');
    s = clone(isoP());
    s.claims = s.claims.filter((c) => c.kind !== 'extraSide');
    bites(s, 'must claim "extraSide"');
  });

  it('a swing is of hinged sides already on show', () => {
    const s = clone(short());
    for (const line of s.lines) for (const f of line.frames) for (const o of f.stage ?? []) if (o.op === 'swing') o.ids = ['base', 'armR'];
    bites(s, 'cannot swing');
  });
});

// ── The readers ───────────────────────────────────────────────────────────────

interface Row { id: string; questionText: string; options: Array<{ id: string; text: string }>; correctAnswer: string }
const ROWS: Array<Row & { node: string }> = [];
for (const ch of ['gr5_area', 'gr5_angles', 'gr5_triangles']) {
  for (const row of JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', ch + '.json'), 'utf8')) as Row[]) ROWS.push({ ...row, node: ch });
}
const keyedOf = (r: Row) => r.options.find((o) => o.id === r.correctAnswer)?.text ?? '';
function served(id: string) {
  const row = ROWS.find((r) => r.id === id)!;
  const lesson = LESSONS[id];
  return lesson ? geometryFromLesson(id, lesson.beats, keyedOf(row)) : null;
}

describe('geometry board, round 2: what the readers take and leave', () => {
  it('serves the questions of the design note, each with the kind of scene planned', () => {
    const want: Record<string, GeoScene['kind']> = {
      'AIGEN_grade5_3a216919-51a0-4f8b-a087-88b3a93ee342': 'triParts',
      'AIGEN_grade5_c139ad61-0429-4946-8845-bc90c0187368': 'triParts',
      'AIGEN_grade5_df22c72e-9551-4e67-8cbe-f45b10e49205': 'triParts',
      'AIGEN_grade5_b0d31ddd-4a6f-4633-b304-8cb390ddc1b4': 'triParts',
      'AIGEN_grade5_6cb0fd51-b9ec-4af4-ae61-e10d51f80241': 'reach',
      'AIGEN_grade5_8b6664e9-c712-46b8-9b03-162ddfa6dd61': 'reach',
      'AIGEN_grade5_7f314a77-bc15-46f9-81aa-6aa186eb0fd5': 'reach',
      G5A_TRIANGLES_002: 'reach',
      G5A_TRIANGLES_004: 'reach',
      G5A_TRIANGLES_008: 'reach',
      G5A_TRIANGLES_009: 'exterior',
      'AIGEN_grade5_87ad8698-a1e0-45de-a77f-0ba953734090': 'isoPlus',
      'AIGEN_grade5_5c40eab7-a96f-4251-ba88-7228edeee2ee': 'angleSum',
      G5A_TRIANGLES_007: 'isoBase',
      G5A_TRIANGLES_011: 'angles',
      G5A_TRIANGLES_012: 'triArea',
      'AIGEN_grade5_00efe1c8-40bf-4888-99b3-39621734633c': 'halfNext',
      'AIGEN_grade5_8f3d128d-d012-4a02-9f8e-2662491e28dc': 'halfNext',
      'AIGEN_grade5_bd76f893-4f5e-4117-8742-9586a3e2c636': 'turnRest',
      G5A_ANGLES_006: 'crossingThree',
      'AIGEN_grade5_8a008d60-855b-4750-8939-bacdbc6cb0d7': 'angles',
      EXT_G5_FP_2025_029: 'angles',
      G5A_ANGLES_013: 'angles',
      IPMTB_grade5_ch18_q007: 'angles',
      IPMTB_grade5_ch18_q029: 'angles',
      EXT_G5_FP_2019_012: 'angles',
    };
    for (const [id, kind] of Object.entries(want)) {
      const l = served(id);
      expect(l?.scene.kind, id).toBe(kind);
      expect(geometryProblems(l!.scene), id).toEqual([]);
    }
  });

  it('leaves what it cannot draw truthfully', () => {
    // A complement of an expression: drawing 38° for (38 − x)° would be untrue.
    for (const id of ['EXT_G5_FP_2018_014', 'EXT_G5_FP_2019_018', 'EXT_G5_FP_2021_006']) expect(served(id), id).toBeNull();
    // No unit stated in the lesson (G5A_TRIANGLES_001); counting and ranges; naming by sides.
    for (const id of ['G5A_TRIANGLES_001', 'G5A_TRIANGLES_003', 'G5A_TRIANGLES_005', 'G5A_TRIANGLES_006', 'G5A_TRIANGLES_013', 'G5A_TRIANGLES_010']) expect(served(id), id).toBeNull();
  });

  it('never serves a clock or compass question, and never takes one served by another board', () => {
    const held = /\b(north|south|east|west|bearings?|compass|clocks?|o'clock|hour hand|minute hand)\b/i;
    for (const r of ROWS) {
      const lesson = LESSONS[r.id];
      if (!lesson) continue;
      if (held.test(r.questionText)) expect(round2FromLesson(r.id, lesson.beats, keyedOf(r)), r.id).toBeNull();
    }
    // The angles questions the flow board serves stay with it.
    for (const id of ['AIGEN_grade5_b2292806-4c93-4b5b-8a3b-1b6f0ac36d0b', 'EXT_G5_FP_2016_037', 'EXT_G5_FP_2019_028']) {
      const r = ROWS.find((x) => x.id === id || x.id.startsWith(id.slice(0, 21)));
      if (!r || !LESSONS[r.id]) continue;
      expect(served(r.id), r.id).toBeNull();
    }
  });
});

// ── An independent check: own arithmetic from the question text ───────────────

const WORDS: Record<string, number> = { two: 2, twice: 2, double: 2, three: 3, thrice: 3, four: 4, five: 5, six: 6 };
const nums = (text: string, unit: string) => Array.from(text.matchAll(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*${unit}`, 'g'))).map((m) => Number(m[1]));

/** What the question text says the scene's value can be (every value it could reach on the way), or null. */
function expectedFrom(kind: string, text: string, options: string[], beats: TeachBeat[]): number[] | null {
  const degs = nums(text, '°');
  if (kind === 'triParts') {
    const r = /ratio\s+(\d+)\s*:\s*(\d+)\s*:\s*(\d+)/.exec(text);
    if (r) { const p = [1, 2, 3].map((i) => Number(r[i])); return [180 * Math.max(...p) / (p[0] + p[1] + p[2])]; }
    const ks = [1];
    for (const m of Array.from(text.matchAll(/(\d+|two|three|four|five|six)\s+times (?:the|its) smallest|(twice|double) (?:the|its) smallest/gi))) ks.push(m[1] ? (WORDS[m[1].toLowerCase()] ?? Number(m[1])) : 2);
    const extras = Array.from(text.matchAll(/(\d+)°\s*more than the smallest/g)).map((m) => Number(m[1]));
    if (ks.length + extras.length !== 3) return null;
    const x = (180 - extras.reduce((a, b) => a + b, 0)) / (ks.reduce((a, b) => a + b, 0) + extras.length);
    return [Math.max(...ks.map((k) => k * x), ...extras.map((e) => x + e))];
  }
  if (kind === 'reach') {
    const ls = [...nums(text, '(?:cm|km|m)\\b'), ...options.flatMap((o) => nums(o, '(?:cm|km|m)\\b'))];
    if (/two equal/i.test(text)) ls.push(...ls.map((v) => v / 2));
    if (ls.length < 2) return null;
    return ls.flatMap((a) => ls.map((b) => a + b));
  }
  if (kind === 'exterior') {
    const e = /exterior angle[^.]*?(\d+)°/.exec(text);
    // "one is 8° more than the other" (G5C, Jan 2027) says the same as "8° bigger".
    const d = /(\d+)°\s*(?:bigger|more than the other)/.exec(text);
    if (!e || !d) return null;
    const small = (Number(e[1]) - Number(d[1])) / 2;
    return [small, small + Number(d[1]), 180 - Number(e[1])];
  }
  if (kind === 'isoPlus') {
    // In cm, or in m (G5C, Jan 2027): both lengths in the same unit.
    const p = /perimeter[^.•]*?(\d+)\s*(cm|m)\b/.exec(text);
    const x = /(\d+)\s*(cm|m) longer/.exec(text);
    return p && x && p[2] === x[2] ? [(Number(p[1]) - Number(x[1])) / 3] : null;
  }
  if (kind === 'halfNext') return degs.length >= 1 && /two equal parts|bisect|half/i.test(text) ? [(180 - degs[0]) / 2] : null;
  if (kind === 'turnRest') return degs.length === 1 && /other three/i.test(text) ? [360 - degs[0]] : null;
  if (kind === 'crossingThree') {
    const t = /add up to (\d+)°/.exec(text);
    return t ? [360 - Number(t[1]), 180 - (360 - Number(t[1]))] : null;
  }
  if (kind === 'triArea') {
    const b = /base of (\d+(?:\.\d+)?) cm/.exec(text);
    const h = /height[^.]*?is (\d+(?:\.\d+)?) cm/.exec(text);
    return b && h ? [Number(b[1]) * Number(h[1]) / 2] : null;
  }
  if (degs.length > 0) {
    // Angles with numbers in the question: what is left of 180 or 90 by one or two of them,
    // the equal pair of an isosceles triangle, and "twice the first".
    const out: number[] = [];
    for (const a of degs) {
      out.push(180 - a, 90 - a, (180 - a) / 2);
      if (/twice/i.test(text)) out.push(180 - 3 * a);
      for (const b of degs) if (b !== a) out.push(180 - a - b);
    }
    // "A second angle is 38° more than the first" (G5C, Jan 2027): the third is 180 − first − (first + 38).
    const more = /(\d+)°\s*more than the first/.exec(text);
    if (more) out.push(180 - 2 * degs[0] - Number(more[1]));
    return out;
  }
  // No number in the question: the lesson's own example ("Say the acute angle is 50 degrees").
  const said = beats.map((b) => b.say).join(' ');
  const ex = /\b(?:say|try)\b[^.]*?(\d+)/i.exec(said);
  if (!ex) return null;
  const n = Number(ex[1]);
  return /complement/i.test(text) ? [90 - n] : [180 - n];
}

function keyedValue(text: string): number | null {
  const m = /^\s*(\d+(?:\.\d+)?)\s*(?:°|cm|m|km)?\s*$/.exec(text);
  return m ? Number(m[1]) : null;
}

describe('geometry board, round 2: an independent check of every newly served question', () => {
  const fresh: Array<{ row: Row; scene: GeoScene; after: number }> = [];
  for (const row of ROWS) {
    if (row.id in SERVED_BEFORE) continue;
    const lesson = LESSONS[row.id];
    if (!lesson) continue;
    const living = geometryFromLesson(row.id, lesson.beats, keyedOf(row));
    const r2 = living ? round2FromLesson(row.id, lesson.beats, keyedOf(row)) : null;
    if (living && r2 && JSON.stringify(r2.scene) === JSON.stringify(living.scene)) fresh.push({ row, scene: living.scene, after: living.after.length });
  }

  it('reads every one from its question text and agrees, and with the keyed answer where the scene ends the lesson', () => {
    const unread: string[] = [];
    const disagree: string[] = [];
    for (const { row, scene, after } of fresh) {
      const want = expectedFrom(scene.kind, row.questionText, row.options.map((o) => o.text), LESSONS[row.id].beats);
      if (!want) { unread.push(row.id); continue; }
      const got = scene.result.value.n / scene.result.value.d;
      if (!want.some((w) => Math.abs(w - got) < 1e-9)) disagree.push(`${row.id}: scene says ${got}, the question text gives ${want.join(' or ')}`);
      const keyed = keyedOf(row);
      if (after === 0) {
        const k = keyedValue(keyed);
        if (k === null || Math.abs(k - got) > 1e-9) disagree.push(`${row.id}: keyed ${keyed}, scene ${got}`);
      }
      // A kind of angle in the keyed answer agrees with the scene's angle.
      if (scene.result.family === 'angle' && /^\s*obtuse angle\s*$/i.test(keyed) && !(got > 90)) disagree.push(`${row.id}: keyed obtuse, scene ${got}`);
      if (scene.result.family === 'angle' && /^\s*acute angle\s*$/i.test(keyed) && !(got < 90)) disagree.push(`${row.id}: keyed acute, scene ${got}`);
      // Whether three sides close up, by our own arithmetic on the scene's three labels.
      if (scene.kind === 'reach') {
        const v = (id: string) => { const m = scene.stage.measures.find((x) => x.id === id)!; return (m.value as Q).n / (m.value as Q).d; };
        const L = scene.stage.items.find((i) => i.id === 'armL') as Extract<StageItem, { kind: 'arm' }>;
        const closes = v('sa') + v('sb') > v('sc');
        if (closes !== (L.to > 0)) disagree.push(`${row.id}: the swing does not show whether the sides close up`);
      }
    }
    expect(unread).toEqual([]);
    expect(disagree).toEqual([]);
    expect(fresh.length).toBeGreaterThanOrEqual(26);
  });
});
