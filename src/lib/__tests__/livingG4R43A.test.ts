import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import { eq, q } from '@/lib/living/build/rational';
import { g4GateProblems } from '@/lib/living/g4Gate';
import { geometryProblems } from '@/lib/living/geometry/checks';
import { GEOMETRY_NODES } from '@/lib/living/geometry/fromLesson';
import { g4RectSideFromArea, g4SideFromPerimeter } from '@/lib/living/geometry/fromLessonG4Side';
import { g4Continued, questionRules, readRow } from '@/lib/living/geometry/fromLessonG4Then';
import { beatReaching } from '@/lib/living/geometry/lessonRead';
import { withThenRows } from '@/lib/living/geometry/thenRows';
import type { GeoScene } from '@/lib/living/geometry/types';
import { buildGeoScene } from '@/lib/living/geometry/build';
import { livingLessonFor } from '@/lib/living/registry';
import { itemById } from '@/lib/living/geometry/state';
import { LABEL_PX, labelRect, layoutLabels, sketchNote, textWidth } from '@/components/living/geometry/draw';
import { numbersIn } from '@/lib/living/lessonParts';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';

/**
 * Release 4.3, agent A: Grade 4 geometry scenes that go on past the stage's result
 * (src/lib/living/geometry/thenRows.ts, fromLessonG4Then.ts, thenChecks.ts). Each question below was
 * refused by the Grade 4 gate for handing back after one step; now the scene carries on with the
 * lesson's own next lines and hands back where the lesson writes the last one's value.
 */

const NEW_IDS = [
  'EXT_G4_FP_2020_028', 'G4A_CIRCLE_009', 'G4A_QUADS_004', 'G4A_QUADS_012', 'G4A_QUADS_014',
  'G4D_ANGLES_020', 'G4D_ANGLES_021', 'G4D_ANGLES_022', 'G4D_ANGLES_023', 'G4D_ANGLES_024', 'G4D_ANGLES_025', 'G4D_ANGLES_026',
  'G4D_CIRCLE_003', 'G4D_QUADS_009', 'G4D_QUADS_012', 'G4D_QUADS_026', 'G4D_QUADS_027', 'G4D_QUADS_028', 'G4D_QUADS_029',
  'G4D_QUADS_030', 'G4D_QUADS_031', 'G4D_QUADS_032', 'G4D_QUADS_033', 'G4D_QUADS_034', 'G4D_QUADS_050', 'G4D_QUADS_051',
  'G4D_QUADS_053', 'G4D_QUADS_055', 'G4D_TRIANGLES_041', 'G4D_TRIANGLES_042', 'Q_CH18_007', 'Q_CH20_011', 'Q_CH20_014', 'Q_CH20_016',
  'EXT_G4_FP_2021_016', 'EXT_G4_FP_2023_008', 'EXT_G4_FP_2024_003', 'G4A_CIRCLE_016', 'G4A_QUADS_010', 'PYQ_2018_Q29', 'Q_CH18_006',
  // The triangle's perimeter as the first step (a square with the same perimeter).
  'EXT_G4_FP_2023_012', 'EXT_G4_FP_2024_011', 'G4D_QUADS_035', 'G4D_QUADS_036', 'G4D_QUADS_037',
];

/** A side of a triangle back from the stated perimeter (fromLessonG4Side.ts): the scene ends on the keyed answer. */
const SIDE_IDS = ['G4A_TRIANGLES_008', 'G4D_TRIANGLES_045', 'G4D_TRIANGLES_046', 'Q_CH19_018'];
/** A rectangle's other side back from its area (buildG4RectBack.ts): the scene ends on the keyed answer. */
const RECT_IDS = ['G4D_QUADS_023', 'G4D_QUADS_024', 'G4D_QUADS_025', 'Q_CH20_024'];
/** The area from the circumference: back to the radius along the lesson's route, handing back there (fromLessonG4.ts). */
const CIRCLE_IDS = ['G4D_CIRCLE_022', 'G4D_CIRCLE_023', 'G4D_CIRCLE_024', 'G4D_CIRCLE_025'];

interface BankRow { id: string; node?: string; options: Array<{ id: string; text: string }>; correctAnswer: string }

function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}
function bank(grade: number): Array<BankRow & { topic: string }> {
  const dir = path.join(process.cwd(), 'data', 'bank', `grade${grade}`);
  return readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) =>
    (JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as BankRow[]).map((r) => ({ ...r, topic: f.replace(/\.json$/, '') })));
}

describe('Grade 4 geometry scenes that go on past the stage (R4.3 A)', () => {
  const rows = new Map(bank(4).map((r) => [r.id, r]));
  for (const id of NEW_IDS) {
    it(`${id}: served by the geometry board, true, through the Grade 4 gate, handing back where the lesson writes its value`, () => {
      const row = rows.get(id);
      expect(row, id).toBeDefined();
      const lesson = teachFor(id);
      expect(lesson, id).toBeDefined();
      const keyed = keyedText(row!);
      const living = livingLessonFor(row!.node ?? row!.topic, id, lesson!.beats, keyed, [4, 5]);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as GeoScene;
      expect(scene.board).toBe('geometry');
      expect(geometryProblems(scene)).toEqual([]);
      expect(g4GateProblems(living!, lesson!.beats)).toEqual([]);
      expect(scene.then, id).toBeDefined();
      // It hands back just after the beat where the lesson first writes the last row's value.
      expect(living!.after.length).toBeGreaterThan(0);
      const at = beatReaching(lesson!.beats, 0, scene.then!.value);
      expect(at).toBeGreaterThanOrEqual(0);
      expect(living!.after[0]).toBe(lesson!.beats[at + 1]);
      // ...and the lesson's answer, in that beat or after it, is the keyed answer.
      const ends = lesson!.beats.slice(at).flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' && o.tone === 'answer' ? [o.text] : []))).join(' ');
      const k = numbersIn(keyed);
      expect(k.length, keyed).toBe(1);
      expect(numbersIn(ends)).toContain(k[0]);
    });
  }

  it('the Grade 4 way on gives nothing for any Grade 5 question, even when everything would be accepted', () => {
    let seen = 0;
    for (const topic of getTopicsForGrade(5)) {
      const file = path.join(process.cwd(), 'data', 'bank', 'grade5', `${topic.id}.json`);
      for (const row of JSON.parse(readFileSync(file, 'utf8')) as BankRow[]) {
        if (!GEOMETRY_NODES.has(row.node ?? topic.id)) continue;
        const lesson = teachFor(row.id);
        if (!lesson) continue;
        seen++;
        expect(g4Continued(row.id, lesson.beats, keyedText(row), [() => { throw new Error('asked a reader for a Grade 5 question'); }], () => true), row.id).toBeNull();
      }
    }
    expect(seen).toBeGreaterThan(300);
  });

  it('without the registry\'s Grade 4 accept it gives nothing', () => {
    const lesson = teachFor('G4D_QUADS_009')!;
    expect(g4Continued('G4D_QUADS_009', lesson.beats, '606 m', [])).toBeNull();
  });

  for (const id of [...SIDE_IDS, ...RECT_IDS]) {
    it(`${id}: a side back from the perimeter, true, through the Grade 4 gate, ending on the keyed answer`, () => {
      const row = rows.get(id)!;
      const lesson = teachFor(id)!;
      const keyed = keyedText(row);
      const living = livingLessonFor(row.node ?? row.topic, id, lesson.beats, keyed, [4, 5]);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as GeoScene;
      expect(scene.kind).toBe(RECT_IDS.includes(id) ? 'rectBack' : 'sideBack');
      expect(geometryProblems(scene)).toEqual([]);
      expect(g4GateProblems(living!, lesson.beats)).toEqual([]);
      expect(living!.after).toEqual([]);
      const k = numbersIn(keyed);
      expect(k.length, keyed).toBe(1);
      expect(scene.result.value.n / scene.result.value.d).toBe(k[0]);
      // Both of the scene's rows are lines the lesson writes.
      const written = lesson.beats.flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' ? [o.text.replace(/\s+/g, ' ')] : [])));
      for (const ln of scene.lines.filter((l) => l.work?.kind === 'calc')) {
        const text = ln.work!.text.replace(/\s+/g, ' ');
        expect(written, text).toContain(text);
      }
    });
  }

  for (const id of CIRCLE_IDS) {
    it(`${id}: back to the radius along the lesson's route, handing back where the lesson writes it`, () => {
      const row = rows.get(id)!;
      const lesson = teachFor(id)!;
      const living = livingLessonFor(row.node ?? row.topic, id, lesson.beats, keyedText(row), [4, 5]);
      expect(living, id).not.toBeNull();
      const scene = living!.scene as GeoScene;
      expect(scene.kind).toBe('circleBack');
      expect(geometryProblems(scene)).toEqual([]);
      expect(g4GateProblems(living!, lesson.beats)).toEqual([]);
      const at = beatReaching(lesson.beats, 0, scene.result.value);
      expect(living!.after[0]).toBe(lesson.beats[at + 1]);
      const written = lesson.beats.slice(0, at + 1).flatMap((b) => (b.board ?? []).flatMap((o) => (o.op === 'write' ? [o.text.replace(/\s+/g, ' ')] : [])));
      for (const ln of scene.lines.filter((l) => l.work?.kind === 'calc')) expect(written, id).toContain(ln.work!.text.replace(/\s+/g, ' '));
    });
  }

  it('a lesson that goes back to the radius its own way (2 × 22 = 44 first) gets no circle scene', () => {
    const row = rows.get('EXT_G4_FP_2023_033')!;
    const lesson = teachFor('EXT_G4_FP_2023_033')!;
    const living = livingLessonFor(row.node ?? row.topic, row.id, lesson.beats, keyedText(row), [4, 5]);
    expect(living === null || (living.scene as GeoScene).kind !== 'circleBack').toBe(true);
  });

  it('the sides back from the perimeter or the area give nothing for any Grade 5 question, or without the Grade 4 accept', () => {
    let seen = 0;
    for (const topic of getTopicsForGrade(5)) {
      const file = path.join(process.cwd(), 'data', 'bank', 'grade5', `${topic.id}.json`);
      for (const row of JSON.parse(readFileSync(file, 'utf8')) as BankRow[]) {
        if (!GEOMETRY_NODES.has(row.node ?? topic.id)) continue;
        const lesson = teachFor(row.id);
        if (!lesson) continue;
        seen++;
        expect(g4SideFromPerimeter(row.id, lesson.beats, keyedText(row), () => true), row.id).toBeNull();
        expect(g4RectSideFromArea(row.id, lesson.beats, keyedText(row), () => true), row.id).toBeNull();
      }
    }
    expect(seen).toBeGreaterThan(300);
    const lesson = teachFor('Q_CH19_018')!;
    expect(g4SideFromPerimeter('Q_CH19_018', lesson.beats, '15 cm')).toBeNull();
    expect(g4SideFromPerimeter('Q_CH19_018', lesson.beats, '15 cm', () => true)).not.toBeNull();
    const rect = teachFor('Q_CH20_024')!;
    expect(g4RectSideFromArea('Q_CH20_024', rect.beats, '8 cm')).toBeNull();
    expect(g4RectSideFromArea('Q_CH20_024', rect.beats, '8 cm', () => true)).not.toBeNull();
    // Not the keyed answer: nothing.
    expect(g4RectSideFromArea('Q_CH20_024', rect.beats, '9 cm', () => true)).toBeNull();
  });
});

describe('the new Grade 4 scenes on the stage', () => {
  const rows = new Map(bank(4).map((r) => [r.id, r]));
  const overlap = (a: { x0: number; y0: number; x1: number; y1: number }, b: typeof a) => a.x0 < b.x1 - 0.01 && b.x0 < a.x1 - 0.01 && a.y0 < b.y1 - 0.01 && b.y0 < a.y1 - 0.01;
  it('keep every label on the stage and clear of the others, and draw the shape big enough to read', () => {
    for (const id of [...NEW_IDS, ...SIDE_IDS, ...RECT_IDS, ...CIRCLE_IDS]) {
      const row = rows.get(id)!;
      const lesson = teachFor(id)!;
      const scene = livingLessonFor(row.node ?? row.topic, id, lesson.beats, keyedText(row), [4, 5])!.scene as GeoScene;
      const layout = layoutLabels(scene, (x) => itemById(scene, x), (t) => textWidth(t, LABEL_PX));
      const rects = Array.from(layout.values()).map((p) => labelRect(p, p.w));
      const note = sketchNote(scene);
      if (note) rects.push(note.rect);
      rects.forEach((r, i) => {
        expect(r.x0 >= -0.5 && r.y0 >= -0.5 && r.x1 <= scene.stage.w + 0.5 && r.y1 <= scene.stage.h + 0.5, id + ' label off the stage').toBe(true);
        for (const o of rects.slice(i + 1)) expect(overlap(r, o), id + ' labels overlap').toBe(false);
      });
      const fig = scene.stage.items.find((i) => i.kind === 'poly' && i.role === 'figure');
      if (!fig || fig.kind !== 'poly') continue;
      const { ox, oy, sx, sy } = scene.stage.map;
      const xs = fig.pts.map((p) => ox + p[0] * sx);
      const ys = fig.pts.map((p) => oy + p[1] * sy);
      const [w, h] = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
      if (scene.kind === 'angles') continue;
      expect(Math.min(w, h), id).toBeGreaterThanOrEqual(34);
      expect(Math.max(w, h), id).toBeGreaterThanOrEqual(100);
    }
  });
});

describe('reading the lesson', () => {
  it('reads "a op b = c" lines and nothing else', () => {
    expect(readRow('3 × 202 = 606')).toEqual({ a: q(3), op: '×', b: q(202), c: q(606) });
    expect(readRow('360° − 270° = 90°')).toEqual({ a: q(360), op: '−', b: q(270), c: q(90) });
    expect(readRow('9400 ÷ 1000 = 9.4')?.c).toEqual(q(94, 10));
    expect(readRow('2 × (4 + 1) = 10')).toBeNull();
    expect(readRow('76 × 15 = 70 × 15 + 6 × 15')).toBeNull();
    expect(readRow('Area = 84 sq cm')).toBeNull();
  });

  it('brings in a constant only for a fact the question names', () => {
    const beat = (given: string, say = ''): TeachBeat[] => [{ say, board: [{ op: 'write', id: 'g', tone: 'given', text: given, label: true }] }];
    expect(questionRules(beat('Wire: rectangle 33 cm by 23 cm, then a square. Side = ?'))).toEqual([2, 4]);
    expect(questionRules(beat('Angle 25°. Complement + supplement = ?'))).toEqual([90, 180]);
    expect(questionRules(beat('Park: 86 m long, 15 m wide. 3 rounds.'))).toEqual([]);
    const km: TeachBeat[] = [...beat('Field: 350 m by 120 m. 10 rounds.'), { say: '', board: [{ op: 'write', id: 'f', text: '1000 m = 1 km', label: true }] }];
    expect(questionRules(km)).toEqual([1000]);
  });
});

describe('the truth rules for rows that go on', () => {
  const stage = buildGeoScene({ id: 't', figure: { kind: 'rectangle', length: '86 m', breadth: '15 m' }, asks: 'perimeter' })!;
  const good = () => withThenRows(stage, [{ a: { v: q(3), src: { from: 'given' } }, op: '×', b: { v: q(202), src: { from: 'stage' } }, c: q(606) }], [q(86), q(15), q(3)], [])!;

  it('accepts a true row from a stated number and what the stage found', () => {
    expect(geometryProblems(stage)).toEqual([]);
    const s = good();
    expect(geometryProblems(s)).toEqual([]);
    expect(eq(s.then!.value, q(606))).toBe(true);
    // The stage's own lines are untouched.
    expect(s.lines.slice(0, stage.lines.length)).toEqual(stage.lines);
  });

  it('refuses a row that is not true, or cannot be built', () => {
    expect(withThenRows(stage, [{ a: { v: q(3), src: { from: 'given' } }, op: '×', b: { v: q(202), src: { from: 'stage' } }, c: q(600) }], [q(3)], [])).toBeNull();
    expect(withThenRows(stage, [{ a: { v: q(15), src: { from: 'given' } }, op: '−', b: { v: q(202), src: { from: 'stage' } }, c: q(-187) }], [q(15)], [])).toBeNull();
    // A row written untrue by hand is caught by the truth rules.
    const s = good();
    const last = s.lines[s.lines.length - 1].work!;
    const c = last.tokens[4];
    if (c.t === 'num') c.v = q(600);
    last.text = '3 × 202 = 600';
    expect(geometryProblems(s).join(' ')).toMatch(/not true/);
  });

  it('catches a number the question does not state, or a constant it does not name', () => {
    const notStated = withThenRows(stage, [{ a: { v: q(3), src: { from: 'given' } }, op: '×', b: { v: q(202), src: { from: 'stage' } }, c: q(606) }], [q(86), q(15)], [])!;
    expect(geometryProblems(notStated).join(' ')).toMatch(/does not come from given|not a number the question states/);
    const notRule = withThenRows(stage, [{ a: { v: q(202), src: { from: 'stage' } }, op: '÷', b: { v: q(2), src: { from: 'rule' } }, c: q(101) }], [q(86), q(15)], [4])!;
    expect(geometryProblems(notRule).join(' ')).toMatch(/does not come from rule|not a constant/);
  });

  it('catches a result worked out and never used, a row that rings or asks, and rows that do not come last', () => {
    const unused = withThenRows(stage, [
      { a: { v: q(202), src: { from: 'stage' } }, op: '×', b: { v: q(3), src: { from: 'given' } }, c: q(606) },
      { a: { v: q(202), src: { from: 'stage' } }, op: '×', b: { v: q(2), src: { from: 'given' } }, c: q(404) },
    ], [q(3), q(2)], [])!;
    expect(geometryProblems(unused).join(' ')).toMatch(/never used/);
    const rung = good();
    rung.lines[rung.lines.length - 1].frames[1].ring = true;
    expect(geometryProblems(rung).join(' ')).toMatch(/only writes its working|second ring/);
    const early = good();
    const last = early.lines.pop()!;
    early.lines.splice(early.lines.length - 1, 0, last);
    expect(geometryProblems(early).length).toBeGreaterThan(0);
    const noThen = good();
    delete noThen.then;
    expect(geometryProblems(noThen).join(' ')).toMatch(/no "then"/);
    const wrongValue = good();
    wrongValue.then = { ...wrongValue.then!, value: q(600) };
    expect(geometryProblems(wrongValue).join(' ')).toMatch(/does not work out "then.value"/);
  });
});
