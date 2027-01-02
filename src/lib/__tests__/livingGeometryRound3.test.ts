import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { q } from '@/lib/living/build/rational';
import { buildHalves, buildPairs, buildParallel, buildRaysFan, buildSameTaken, buildShareArm, buildSpokes, buildSuppComp, buildSuppPart } from '@/lib/living/geometry/buildRound3Angles';
import { buildDiffRect, buildInset, buildRegular, buildSquareBack, buildSquareTrial, buildTriBack } from '@/lib/living/geometry/buildRound3Area';
import { geometryProblems } from '@/lib/living/geometry/checks';
import { geometryFromLesson } from '@/lib/living/geometry/fromLesson';
import { moreFromLesson } from '@/lib/living/geometry/fromLessonMore';
import { round2FromLesson } from '@/lib/living/geometry/fromLessonRound2';
import { round3FromLesson } from '@/lib/living/geometry/fromLessonRound3';
import type { GeoScene, StageItem } from '@/lib/living/geometry/types';

/**
 * Round 3 of the geometry board (design/living-maths/boards/area-angles-round3.md): squares,
 * regular shapes, borders, triangle areas and angle pictures built from the numbers a question
 * states. What the new generators make and refuse, that every new truth rule catches the lie it is
 * for, which questions the readers take and leave, and an independent check of every newly served
 * question against its own question text (own reading, own arithmetic: nothing shared with the board).
 */

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const SERVED_BEFORE = JSON.parse(readFileSync(path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingGeometryServed.json'), 'utf8')) as Record<string, string>;

type Wedge = Extract<StageItem, { kind: 'wedge' }>;
type Seg = Extract<StageItem, { kind: 'seg' }>;
type Poly = Extract<StageItem, { kind: 'poly' }>;

const sqB = () => buildSquareBack({ id: 'sb', unit: 'cm', per: q(20) }) as GeoScene;
const trial = () => buildSquareTrial({ id: 'st', unit: 'cm', area: q(441), near: q(20), side: q(21) }) as GeoScene;
const hex = () => buildRegular({ id: 'rg', unit: 'cm', fraction: false, n: 6, find: 'side', per: q(54) }) as GeoScene;
const diff = () => buildDiffRect({ id: 'dr', unit: 'cm', per: q(50), extra: q(5), route: 'takeOff' }) as GeoScene;
const path_ = () => buildInset({ id: 'in', unit: 'm', L: q(18), B: q(12), w: q(2), corners: false, ask: 'Area = ?', name: 'garden' }) as GeoScene;
const tray = () => buildInset({ id: 'tr', unit: 'cm', L: q(20), B: q(20), w: q(4), corners: true, ask: 'Area = ?', name: 'sheet' }) as GeoScene;
const tri = () => buildTriBack({ id: 'tb', unit: 'cm', area: q(120), known: q(40), knownIs: 'base', isosceles: false }) as GeoScene;
const supp = () => buildSuppPart({ id: 'sp', sum: q(140), known: q(85) }) as GeoScene;
const par = () => buildParallel({ id: 'pa', pair: q(124) }) as GeoScene;
const wheel = () => buildSpokes({ id: 'wh', n: 9, from: 2, to: 8 }) as GeoScene;
const lots = () => buildSuppComp({ id: 'sc', times: 4 }) as GeoScene;
const halves = () => buildHalves({ id: 'hv' }) as GeoScene;
const arm = () => buildShareArm({ id: 'sa', big: q(70), small: q(50) }) as GeoScene;
const fan = () => buildRaysFan({ id: 'rf', gaps: [q(20), q(30), q(40)] }) as GeoScene;
const same = () => buildSameTaken({ id: 'st' }) as GeoScene;
const pairs3 = () => buildPairs({ id: 'p3', total: 90, pairs: [[q(80), q(20)], [q(70), q(110)], [q(50), q(40)]] }) as GeoScene;
const pairs1 = () => buildPairs({ id: 'p1', total: 180, pairs: [[q(70), q(20)]] }) as GeoScene;

const clone = (s: GeoScene): GeoScene => JSON.parse(JSON.stringify(s)) as GeoScene;
const item = (s: GeoScene, id: string) => s.stage.items.find((i) => i.id === id) as StageItem;
const measure = (s: GeoScene, id: string) => s.stage.measures.find((m) => m.id === id)!;
/** The scene's problems mention this rule. */
function bites(s: GeoScene, rule: string): void {
  const problems = geometryProblems(s);
  expect(problems.some((p) => p.includes(rule)), `expected a "${rule}" problem, got ${JSON.stringify(problems)}`).toBe(true);
}

describe('geometry board, round 3: generators', () => {
  it('makes clean scenes with the right answers', () => {
    const cases: Array<[GeoScene | null, number]> = [
      [sqB(), 25], [trial(), 84], [hex(), 9], [diff(), 150], [path_(), 112], [tray(), 144], [tri(), 6],
      [buildRegular({ id: 'r2', unit: 'cm', fraction: false, n: 6, find: 'per', side: q(61, 10) }), 36.6],
      [buildDiffRect({ id: 'd2', unit: 'cm', per: q(96), extra: q(6), route: 'giveExtra' }), 567],
      [buildTriBack({ id: 't2', unit: 'cm', area: q(5), known: q(2), knownIs: 'height', isosceles: true }), 5],
      [supp(), 125], [par(), 118], [wheel(), 120], [lots(), 60], [halves(), 90], [arm(), 20], [fan(), 90], [same(), 90],
      [pairs3(), 90], [pairs1(), 90],
      [buildSpokes({ id: 'w2', n: 10, from: 1, to: 8 }), 108],
      [buildSuppComp({ id: 'c2', times: 7 }), 75],
    ];
    for (const [s, want] of cases) {
      expect(s).not.toBeNull();
      expect(geometryProblems(s!), s!.id).toEqual([]);
      expect(s!.result.value.n / s!.result.value.d, s!.id).toBeCloseTo(want, 9);
    }
  });

  it('refuses impossible or unwritable figures', () => {
    expect(buildSquareBack({ id: 'r', unit: 'cm', per: q(0) })).toBeNull();
    expect(buildSquareTrial({ id: 'r', unit: 'cm', area: q(440), near: q(20), side: q(21) })).toBeNull(); // 21 × 21 is not 440
    expect(buildSquareTrial({ id: 'r', unit: 'cm', area: q(441), near: q(22), side: q(21) })).toBeNull(); // the near square is not smaller
    expect(buildDiffRect({ id: 'r', unit: 'cm', per: q(20), extra: q(10), route: 'takeOff' })).toBeNull(); // nothing left for the breadth
    expect(buildInset({ id: 'r', unit: 'm', L: q(10), B: q(4), w: q(2), corners: false, ask: 'Area = ?', name: 'garden' })).toBeNull(); // nothing inside
    expect(buildSuppPart({ id: 'r', sum: q(140), known: q(55) })).toBeNull(); // the other angle is not the smaller
    expect(buildSuppPart({ id: 'r', sum: q(200), known: q(150) })).toBeNull();
    expect(buildParallel({ id: 'r', pair: q(200) })).toBeNull(); // each would be obtuse already
    expect(buildParallel({ id: 'r', pair: q(20) })).toBeNull(); // too shallow to draw between the lines
    expect(buildSpokes({ id: 'r', n: 9, from: 2, to: 4 })).toBeNull(); // counting up is already the smaller way
    expect(buildSpokes({ id: 'r', n: 7, from: 1, to: 6 })).toBeNull(); // 360 ÷ 7 is not whole
    expect(buildSuppComp({ id: 'r', times: 2 })).toBeNull(); // the angle would be 0
    expect(buildShareArm({ id: 'r', big: q(50), small: q(70) })).toBeNull(); // cannot tuck inside
    expect(buildRaysFan({ id: 'r', gaps: [q(80), q(60), q(50)] })).toBeNull(); // past a straight line
    expect(buildPairs({ id: 'r', total: 90, pairs: [[q(50), q(40)], [q(60), q(30)]] })).toBeNull(); // two pairs fit
    expect(buildPairs({ id: 'r', total: 180, pairs: [[q(40), q(140)], [q(70), q(20)]] })).toBeNull(); // the odd one out is not the first tried
  });
});

describe('geometry board, round 3: every new truth rule bites', () => {
  it('square: four equal sides, drawn as long as the label, the perimeter four sides, the area the side times itself', () => {
    let s = clone(sqB());
    (item(s, 'sq') as Poly).pts = [[0, 0], [6, 0], [6, 5], [0, 5]];
    bites(s, 'square: the sides are not drawn equal');
    s = clone(sqB());
    measure(s, 'per').value = q(24);
    bites(s, 'square: the perimeter is not four sides');
    s = clone(sqB());
    measure(s, 'res').value = q(20);
    bites(s, 'square: the area is not the side times itself');
    s = clone(sqB());
    measure(s, 's2').value = q(6);
    bites(s, 'square: the four sides are not labelled equal');
    s = clone(sqB());
    (item(s, 'sq') as Poly).pts = [[0, 0], [4, 0], [4, 4], [0, 4]];
    bites(s, 'square: the side is not drawn as long as its label');
    s = clone(sqB());
    s.stage.map = { ...s.stage.map, sy: s.stage.map.sx * 1.2 };
    bites(s, 'square: not drawn to scale');
  });

  it('trial: the near square in the corner, smaller, labelled with its own area, both products worked out', () => {
    let s = clone(trial());
    (item(s, 'near') as Poly).pts = [[1, 0], [21, 0], [21, 20], [1, 20]];
    bites(s, 'trial: the near square is not in the corner');
    s = clone(trial());
    measure(s, 'nearA').value = q(410);
    bites(s, 'trial: the near square is not labelled with its own area');
    s = clone(trial());
    (item(s, 'near') as Poly).role = 'figure';
    bites(s, 'trial: the near square is not drawn dashed');
    s = clone(trial());
    measure(s, 'area').value = q(440);
    bites(s, 'trial: the side tried does not make the area exactly');
    s = clone(trial());
    s.claims = s.claims.filter((c) => c.kind !== 'trial');
    bites(s, 'must claim "trial"');
  });

  it('regular: every side labelled the same, marked equal, drawn equal, every corner the same', () => {
    let s = clone(hex());
    const p = item(s, 'poly') as Poly;
    p.pts[2] = [p.pts[2][0] + 6, p.pts[2][1]];
    bites(s, 'regular: the sides are not drawn equal');
    s = clone(hex());
    (item(s, 'poly') as Poly).ticks = [0, 1, 2, 3, 4];
    bites(s, 'regular: side 5 is not marked equal');
    s = clone(hex());
    measure(s, 's3').value = q(10);
    bites(s, 'regular: the sides are not labelled equal');
  });

  it('lengthDiff: the longer side is the shorter and the extra, and the cut stands the shorter side along', () => {
    let s = clone(diff());
    measure(s, 'ext').value = q(4);
    bites(s, 'lengthDiff: the longer side is not the shorter side and the extra');
    s = clone(diff());
    const cut = item(s, 'cut') as Seg;
    cut.from = [cut.from[0] - 5, cut.from[1]]; cut.to = [cut.to[0] - 5, cut.to[1]];
    bites(s, 'lengthDiff: the cut is not the shorter side along');
    s = clone(diff());
    (item(s, 'cut') as Seg).to = [138.66, 100];
    bites(s, 'lengthDiff: the cut does not go right across');
  });

  it('inset: the same width all round, inner sides the outer less two widths, marks span the border, corners squares of the width', () => {
    let s = clone(path_());
    (item(s, 'inner') as Poly).pts = [[2, 2], [16, 2], [16, 9], [2, 9]];
    bites(s, 'inset');
    s = clone(path_());
    measure(s, 'ilen').value = q(16);
    bites(s, 'inset: the inner');
    s = clone(path_());
    (item(s, 'inner') as Poly).pts = [[3, 2], [17, 2], [17, 10], [3, 10]];
    bites(s, 'inset: the border is not the same width all round');
    s = clone(path_());
    (item(s, 'mL') as Seg).to = [3, 6];
    bites(s, 'inset: mL does not span the border');
    s = clone(tray());
    (item(s, 'cc1') as Poly).pts = [[16, 1], [20, 1], [20, 5], [16, 5]];
    bites(s, 'inset: cc1 is not in a corner of the sheet');
    s = clone(tray());
    (item(s, 'cc2') as Poly).pts = [[17, 16], [20, 16], [20, 20], [17, 20]];
    bites(s, 'inset: cc2 is not a square of the width');
  });

  it('triBack: stands on its base with its height, the area half of base times height, the half mark half its side', () => {
    let s = clone(tri());
    measure(s, 'area').value = q(240);
    bites(s, 'triBack: the area is not half the base times the height');
    s = clone(tri());
    (item(s, 'hgt') as Seg).to = [16, 5];
    bites(s, 'triBack: the height does not run from the top corner straight down to the base');
    s = clone(tri());
    (item(s, 'hs') as Seg).to = [18, 7.125];
    bites(s, 'triBack: the half mark is not half the base');
    s = clone(tri());
    measure(s, 'half').value = q(10);
    bites(s, 'triBack: the half is not half the side');
    s = clone(tri());
    (item(s, 'tri') as Poly).pts = [[16, 0], [0, 6], [40, 7]];
    bites(s, 'triBack: the base is not drawn flat');
  });

  it('rays: the arms drawn start at the wedge\'s point and run along its two sides', () => {
    let s = clone(arm());
    (item(s, 'oc2') as Seg).to = [s.stage.w - 30, 60];
    bites(s, 'rays: the arms of bc2 are not its two sides');
    s = clone(arm());
    (item(s, 'ob1') as Seg).from = [70, 134];
    bites(s, 'rays: ob1 does not start at the point of');
    s = clone(halves());
    const oq = item(s, 'oq') as Seg;
    oq.to = [oq.to[0] + 15, oq.to[1] + 10];
    bites(s, 'rays: the arms of');
  });

  it('alternate: parallel lines apart, the angles at the crossings, inside, on opposite sides, equal, and their pair', () => {
    let s = clone(par());
    (item(s, 'top') as Seg).to = [316, 50];
    bites(s, 'alternate: the two lines are not parallel');
    s = clone(par());
    measure(s, 'pair').value = q(120);
    bites(s, 'alternate: the pair is not the two angles together');
    s = clone(par());
    // The top angle moved to the other side of the third line: corresponding, not alternate.
    const wA = item(s, 'wA') as Wedge;
    wA.start = q(360 - 62);
    bites(s, 'alternate');
    s = clone(par());
    const w = item(s, 'wB') as Wedge;
    w.sweep = q(60); measure(s, 'mB').value = q(60);
    bites(s, 'alternate: the two angles are not equal');
    s = clone(par());
    (item(s, 'wB') as Wedge).at = [150, 110];
    bites(s, 'alternate: wB is not where the third line crosses the second');
  });

  it('spokes: as many equal spokes as parts, equally spaced, every part ending on a spoke', () => {
    let s = clone(wheel());
    const sp = item(s, 'sp3') as Seg;
    sp.to = [sp.to[0] + 8, sp.to[1] - 4];
    bites(s, 'spokes');
    s = clone(wheel());
    s.stage.items = s.stage.items.filter((i) => i.id !== 'sp9');
    const c = s.claims.find((x) => x.kind === 'spokes') as Extract<GeoScene['claims'][number], { kind: 'spokes' }>;
    c.spokes = c.spokes.filter((x) => x !== 'sp9');
    bites(s, 'spokes: as many spokes as equal parts are needed');
    s = clone(wheel());
    const long = item(s, 'wLong') as Wedge;
    long.start = q(long.start.n / long.start.d + 10);
    bites(s, 'does not end on a spoke');
    s = clone(wheel());
    s.claims = s.claims.filter((x) => x.kind !== 'spokes');
    bites(s, 'must claim "spokes"');
  });

  it('sideBySide: each pair laid from the protractor\'s start, one after the other, each as big as its label', () => {
    let s = clone(pairs3());
    (item(s, 'b0') as Wedge).start = q(85);
    bites(s, 'sideBySide: b0 does not start where the one before it ends');
    s = clone(pairs3());
    measure(s, 'ma1').value = q(60);
    bites(s, 'sideBySide: a1 is not drawn as big as its label');
    s = clone(pairs3());
    (item(s, 'a0') as Wedge).at = [70, 112];
    bites(s, "sideBySide: a0 is not at the protractor's centre");
  });

  it('the earlier rules hold the new angle pictures too: sum, together, parts', () => {
    let s = clone(supp());
    const wP = item(s, 'wP') as Wedge;
    wP.sweep = q(120); measure(s, 'pp').value = q(120);
    bites(s, 'sum');
    s = clone(lots());
    (item(s, 'wR') as Wedge).parts = 2;
    bites(s, 'parts');
    s = clone(fan());
    measure(s, 'mAD').value = q(100);
    bites(s, 'together');
    s = clone(same());
    s.claims = s.claims.filter((x) => x.kind !== 'together');
    bites(s, 'must claim "together"');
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

describe('geometry board, round 3: what the readers take and leave', () => {
  it('serves the questions of the design note, each with the kind of scene planned', () => {
    const want: Record<string, GeoScene['kind']> = {
      IPMTB_grade5_ch19_q006: 'squareBack', IPMTB_grade5_ch19_q017: 'squareBack', IPMTB_grade5_ch20_q027: 'squareBack',
      IPMTB_grade5_ch19_q008: 'squareTrial', IPMTB_grade5_ch19_q019: 'squareTrial', IPMTB_grade5_ch20_q011: 'squareTrial',
      IPMTB_grade5_ch19_q004: 'regular', IPMTB_grade5_ch19_q016: 'regular', IPMTB_grade5_ch19_q022: 'regular', IPMTB_grade5_ch19_q023: 'regular',
      IPMTB_grade5_ch19_q007: 'diffRect', IPMTB_grade5_ch19_q018: 'diffRect', EXT_G5_FP_2022_016: 'diffRect',
      'AIGEN_grade5_08bfdcbd-9431-4ec2-878b-b57a81e96794': 'inset',
      'AIGEN_grade5_75be410e-7a69-4662-b276-e87aeedcebac': 'inset',
      'AIGEN_grade5_fc28c7c1-dbaf-4128-9a49-7d6f93f21d7f': 'inset',
      IPMTB_grade5_ch20_q009: 'rectArea', IPMTB_grade5_ch20_q010: 'rectArea',
      IPMTB_grade5_ch20_q012: 'triBack', IPMTB_grade5_ch20_q025: 'triBack',
      IPMTB_grade5_ch18_q037: 'suppPart', G5A_ANGLES_012: 'parallel', G5A_ANGLES_020: 'spokes', G5A_ANGLES_007: 'suppComp',
      G5A_ANGLES_005: 'halves', G5A_ANGLES_019: 'shareArm', G5A_ANGLES_017: 'raysFan', G5A_ANGLES_009: 'sameTaken',
      IPMTB_grade5_ch18_q011: 'pairs', IPMTB_grade5_ch18_q027: 'pairs',
    };
    for (const [id, kind] of Object.entries(want)) {
      const l = served(id);
      expect(l?.scene.kind, id).toBe(kind);
      expect(geometryProblems(l!.scene), id).toEqual([]);
    }
  });

  it('leaves what it cannot draw truthfully, or what would teach another route', () => {
    const left = [
      // Complements of expressions: drawing 38° for (38 − x)° would be untrue.
      'EXT_G5_FP_2018_014', 'EXT_G5_FP_2019_018', 'EXT_G5_FP_2020_007', 'EXT_G5_FP_2021_006',
      // Statements and names, not a size to draw.
      'EXT_G5_FP_2018_007', 'G5A_ANGLES_018', 'IPMTB_grade5_ch18_q015', 'IPMTB_grade5_ch18_q016', 'IPMTB_grade5_ch18_q036',
      // The pairs are only in the answer options (the lesson never lists them); no pair fits ("None of these").
      'EXT_G5_FP_2023_040', 'IPMTB_grade5_ch18_q010',
      // Number puzzles the picture would not follow: two unknowns from a total, multiples of 7 and 11.
      'G5A_ANGLES_008', 'G5A_ANGLES_010',
      // The lesson splits a decimal side into easier pieces; a unit change first.
      'IPMTB_grade5_ch20_q023', 'IPMTB_grade5_ch20_q001',
    ];
    for (const id of left) expect(served(id), id).toBeNull();
  });

  it('never serves a clock or compass question', () => {
    const held = /\b(north|south|east|west|bearings?|compass|clocks?|o'clock|hour hand|minute hand)\b/i;
    for (const r of ROWS) {
      const lesson = LESSONS[r.id];
      if (!lesson) continue;
      if (held.test(r.questionText) || lesson.beats.some((b) => held.test(b.say))) expect(round3FromLesson(r.id, lesson.beats, keyedOf(r)), r.id).toBeNull();
    }
  });
});

// ── An independent check: own reading of the question text, own arithmetic ────

/** Numbers followed by a unit or word, read straight from the text. */
function after(text: string, re: RegExp): number | null {
  const m = re.exec(text);
  return m ? Number(m[1].replace(/,/g, '')) : null;
}
const SIDES: Record<string, number> = { pentagon: 5, hexagon: 6, octagon: 8 };
const firstNum = (text: string) => { const m = /(\d+(?:\.\d+)?)/.exec(text.replace(/,/g, '')); return m ? Number(m[1]) : null; };
const twoNums = (text: string) => Array.from(text.matchAll(/(\d+(?:\.\d+)?)/g)).map((m) => Number(m[1]));

/** What the question says the scene's value is, or null when this reading does not apply. */
function expectedFrom(kind: string, text: string, options: string[], keyed: string): number | null {
  const t = text.replace(/\s+/g, ' ');
  switch (kind) {
    case 'squareBack': { const p = after(t, /perimeter of (?:a |the )?square(?: courtyard| playground| plot| garden| park| field)? is (\d+(?:\.\d+)?)/i); return p === null ? null : (p / 4) ** 2; }
    case 'squareTrial': { const a = after(t, /area of a square(?: courtyard| playground| plot| garden| park| field)? is (\d+(?:\.\d+)?)/i); return a === null ? null : 4 * Math.sqrt(a); }
    case 'regular': {
      const n = /regular (pentagon|hexagon|octagon)/i.exec(t);
      if (!n) return null;
      const per = after(t, /perimeter of a regular \w+ is (\d+(?:\.\d+)?)/i);
      const side = after(t, /each side of a regular \w+ is (\d+(?:\.\d+)?)/i);
      return per !== null ? per / SIDES[n[1].toLowerCase()] : side !== null ? side * SIDES[n[1].toLowerCase()] : null;
    }
    case 'diffRect': {
      // G5C (Jan 2027): "the perimeter of a rectangular field is 132 m, and its length is 6 m more".
      const per = after(t, /perimeter of a rectangle is (\d+(?:\.\d+)?)/i) ?? after(t, /perimeter of a rectangular (?:field|tile|plot|garden|park) is (\d+(?:\.\d+)?)/i);
      const d = after(t, /(\d+(?:\.\d+)?) (?:cm|m)\.? (?:less|greater|bigger|more)/i);
      if (per === null || d === null) return null;
      const b = (per / 2 - d) / 2;
      return b * (b + d);
    }
    case 'inset': {
      const lw = /(\d+) m long and (\d+) m wide/.exec(t);
      const path = after(t, /path that is (\d+) m wide/);
      if (lw && path !== null) return (Number(lw[1]) - 2 * path) * (Number(lw[2]) - 2 * path);
      const side = after(t, /square (?:courtyard )?(?:of side|has a side of|with a side of)?\s*(\d+)/i) ?? after(t, /side of (\d+) (?:m|cm)/);
      const border = after(t, /border of (\d+) m/);
      if (side !== null && border !== null) return (side - 2 * border) ** 2;
      const cut = after(t, /small square of side (\d+) cm/);
      if (side !== null && cut !== null) return (side - 2 * cut) ** 2;
      return null;
    }
    case 'rectArea': {
      const a = /length (\d+) m\.? and breadth (\d+) m/.exec(t) ?? /(\d+) (?:m|metres) long and (\d+) (?:m|metres) wide/.exec(t) ?? /measures (\d+) m by (\d+) m/.exec(t) ?? /measuring (\d+) m long and (\d+) m wide/.exec(t);
      return a ? Number(a[1]) * Number(a[2]) : null;
    }
    case 'triBack': {
      const area = after(t, /area of an? \w+ (?:triangle )?is (\d+(?:\.\d+)?)/i);
      const h = after(t, /height is (\d+(?:\.\d+)?)/i);
      const b = after(t, /base is (\d+(?:\.\d+)?)/i);
      if (area === null) return null;
      return /find it'?s base/i.test(t) && h !== null ? (2 * area) / h : /find its height/i.test(t) && b !== null ? (2 * area) / b : null;
    }
    case 'suppPart': {
      // Also "Two angles add up to 160°. One of them is 85°. ... the supplement of the smaller angle" (G5C).
      const s = after(t, /sum of two angles is (\d+)/i) ?? after(t, /two angles add up to (\d+)/i);
      const k = after(t, /one of the angle is (\d+)/i) ?? after(t, /one of them is (\d+)/i);
      if (s === null || k === null || !/supplementary angle of the smaller|supplement of the smaller angle/i.test(t)) return null;
      return 180 - Math.min(k, s - k);
    }
    case 'parallel': { const p = after(t, /add up to (\d+)°/); return p === null || !/parallel/.test(t) || !/obtuse/.test(t) ? null : 180 - p / 2; }
    case 'spokes': {
      const n = after(t, /has (\d+) spokes, equally spaced/);
      const ij = /between spoke (\d+) and spoke (\d+)/.exec(t);
      if (n === null || !ij || !/smaller angle/.test(t)) return null;
      const d = Math.abs(Number(ij[2]) - Number(ij[1]));
      return (Math.min(d, n - d) * 360) / n;
    }
    case 'suppComp': {
      const k = after(t, /supplement of an angle is (\d+) times its complement/i);
      // 180 − x = k (90 − x), so x = (90k − 180) ÷ (k − 1).
      return k === null ? null : (90 * k - 180) / (k - 1);
    }
    case 'halves': return /straight line/.test(t) && (t.match(/two equal parts/g) ?? []).length === 2 ? 90 : null;
    case 'sameTaken': return /are complementary/.test(t) && /are supplementary/.test(t) && /how much bigger/i.test(t) ? 90 : null;
    case 'shareArm': {
      const a = after(t, /angle AOB is (\d+)°/i);
      const b = after(t, /angle BOC is (\d+)°/i);
      if (a === null || b === null) return null;
      // Every possible size: the keyed answer must give both; the scene's value is the overlapping one.
      const ks = twoNums(keyed).sort((x, y) => x - y);
      return ks.length === 2 && ks[0] === Math.abs(a - b) && ks[1] === a + b ? Math.abs(a - b) : null;
    }
    case 'raysFan': {
      const g = ['AOB', 'BOC', 'COD'].map((n) => after(t, new RegExp(`angle ${n} is (\\d+)°`)));
      if (g.some((v) => v === null)) return null;
      const [a, b, c] = g as number[];
      // The keyed count of acute angles, by our own count over all six angles.
      const acute = [a, b, c, a + b, b + c, a + b + c].filter((v) => v < 90).length;
      return /how many of the angles are acute/.test(t) && Number(keyed) === acute ? a + b + c : null;
    }
    case 'pairs': {
      const total = /complementary/i.test(t) ? 90 : /supplementary/i.test(t) ? 180 : null;
      if (total === null) return null;
      const sums = options.map((o) => twoNums(o)).filter((ns) => ns.length === 2).map(([x, y]) => x + y);
      const k = twoNums(keyed);
      if (k.length !== 2) return null;
      const ks = k[0] + k[1];
      if (/\bnot\b/i.test(t)) return sums.filter((s) => s !== total).length === 1 && ks !== total ? ks : null;
      return sums.filter((s) => s === total).length === 1 && ks === total ? total : null;
    }
    default: return null;
  }
}

describe('geometry board, round 3: an independent check of every newly served question', () => {
  const fresh: Array<{ row: Row; scene: GeoScene; after: number }> = [];
  for (const row of ROWS) {
    if (row.id in SERVED_BEFORE) continue;
    const lesson = LESSONS[row.id];
    if (!lesson) continue;
    const keyed = keyedOf(row);
    const living = geometryFromLesson(row.id, lesson.beats, keyed);
    const r3 = living ? round3FromLesson(row.id, lesson.beats, keyed) : null;
    if (!living || !r3 || JSON.stringify(r3.scene) !== JSON.stringify(living.scene)) continue;
    // Served by round 3 itself (no earlier reader takes it).
    if (moreFromLesson(row.id, lesson.beats, keyed) || round2FromLesson(row.id, lesson.beats, keyed)) continue;
    fresh.push({ row, scene: living.scene, after: living.after.length });
  }

  it('reads every one from its question text and agrees, and with the keyed answer where the scene ends the lesson', () => {
    const unread: string[] = [];
    const disagree: string[] = [];
    for (const { row, scene, after: rest } of fresh) {
      const keyed = keyedOf(row);
      const want = expectedFrom(scene.kind, row.questionText, row.options.map((o) => o.text), keyed);
      if (want === null) { unread.push(row.id); continue; }
      const got = scene.result.value.n / scene.result.value.d;
      if (Math.abs(want - got) > 1e-9) disagree.push(`${row.id}: scene says ${got}, the question text gives ${want}`);
      if (rest === 0) {
        const k = firstNum(keyed);
        if (k === null || Math.abs(k - got) > 1e-9) disagree.push(`${row.id}: keyed ${keyed}, scene ${got}`);
      }
    }
    expect(unread).toEqual([]);
    expect(disagree).toEqual([]);
    expect(fresh.length).toBeGreaterThanOrEqual(30);
  });
});
