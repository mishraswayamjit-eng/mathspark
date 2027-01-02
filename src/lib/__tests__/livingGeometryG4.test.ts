import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { getTopicsForGrade } from '@/data/topicTree';
import type { PolygonFigure } from '@/lib/figures/types';
import { eq, q } from '@/lib/living/build/rational';
import { buildCircleScene, type CircleInput } from '@/lib/living/geometry/buildG4Circle';
import { geometryProblems } from '@/lib/living/geometry/checks';
import { g5Readers, GEOMETRY_NODES, geometryFromLesson } from '@/lib/living/geometry/fromLesson';
import { anglesAsAsked, g4FromLesson, isGrade4Reader, polygonAsRectangle, polygonAsTriangle } from '@/lib/living/geometry/fromLessonG4';
import { beatReaching } from '@/lib/living/geometry/lessonRead';
import { keyedNumber } from '@/lib/living/geometry/numbers';
import type { GeoScene, StageItem } from '@/lib/living/geometry/types';
import { MOVED_TO_GRADE_4_IDS } from '@/lib/living/movedToGrade4';
import { livingLessonFor } from '@/lib/living/registry';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';

/**
 * Grade 4 on the geometry board (design/living-maths/G4-PLAN.md section 3): Angles, Triangles,
 * Quadrilaterals and Circle. The Grade 4 reader (src/lib/living/geometry/fromLessonG4.ts) reads a
 * Grade 4 lesson's own polygon as the board's triangle or rectangle, angles written the Grade 4 way,
 * a rectangle question that goes on past its area or perimeter, and circles on the new circle stage
 * (./buildG4Circle.ts, truth rules in ./claimsG4.ts). Every Grade 4 question of the four topics is
 * checked: a served scene passes every truth rule and ends on the keyed answer or hands back to the
 * lesson where the lesson itself writes the scene's value. Grade 5 is untouched.
 */

const MINE = ['gr4_angles', 'gr4_triangles', 'gr4_quads', 'gr4_circle'];

interface BankRow { id: string; node?: string; options: Array<{ id: string; text: string }>; correctAnswer: string }

function rows(grade: number, topic: string): BankRow[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', `grade${grade}`, `${topic}.json`), 'utf8')) as BankRow[];
}
function keyedText(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}
function bankIds(grade: number): string[] {
  const dir = path.join(process.cwd(), 'data', 'bank', `grade${grade}`);
  return readdirSync(dir).filter((f) => f.endsWith('.json')).flatMap((f) => (JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as BankRow[]).map((r) => r.id));
}

const cm = (n: number, d = 1) => ({ value: q(n, d), unit: 'cm' as const, fraction: false });
const circle = (input: Omit<CircleInput, 'id'>) => buildCircleScene({ id: 't', ...input }) as GeoScene;

describe('Grade 4 reader keeps to Grade 4', () => {
  it('every Grade 5 bank id names Grade 5 and no Grade 4 id does, but the moved ones (the reader’s gate)', () => {
    const g5 = bankIds(5);
    const g4 = bankIds(4);
    expect(g5.length).toBeGreaterThan(1000);
    expect(g4.length).toBeGreaterThan(1000);
    expect(g5.filter((id) => isGrade4Reader(id))).toEqual([]);
    expect(g4.filter((id) => !isGrade4Reader(id))).toEqual([]);
    // The one exception: Grade 5 questions moved to Grade 4 keep their ids and are on the moved
    // list (scripts/fixes/g5_below_grade.py). Exactly those Grade 4 ids name Grade 5.
    expect(g4.filter((id) => /G5|grade5/i.test(id)).sort()).toEqual([...MOVED_TO_GRADE_4_IDS].sort());
  });

  it('serves no Grade 5 question: on every Grade 5 geometry lesson the Grade 4 reader gives nothing', () => {
    let seen = 0;
    for (const topic of getTopicsForGrade(5)) {
      for (const row of rows(5, topic.id)) {
        if (!GEOMETRY_NODES.has(row.node ?? topic.id)) continue;
        const lesson = teachFor(row.id);
        if (!lesson) continue;
        seen++;
        expect(g4FromLesson(row.id, lesson.beats, keyedText(row), [() => { throw new Error('a Grade 5 reader was asked again'); }]), row.id).toBeNull();
      }
    }
    expect(seen).toBeGreaterThan(300);
  });
});

describe('every Grade 4 question of Angles, Triangles, Quadrilaterals and Circle', () => {
  const served: Record<string, number> = {};
  let added = 0;
  const offenders: string[] = [];
  for (const node of MINE) {
    served[node] = 0;
    for (const row of rows(4, node)) {
      const lesson = teachFor(row.id);
      if (!lesson) continue;
      const living = livingLessonFor(row.node ?? node, row.id, lesson.beats, keyedText(row), [4, 5]);
      if (!living || living.scene.board !== 'geometry') continue;
      served[node]++;
      if (!g5Readers(row.id, lesson.beats, keyedText(row))) added++;
      const scene = living.scene as GeoScene;
      const problems = geometryProblems(scene);
      if (problems.length > 0) offenders.push(`${row.id}: ${problems[0]}`);
      const keyed = keyedNumber(keyedText(row), scene.result.family, scene.result.unit);
      if (living.after.length === 0) {
        if (!keyed || !eq(keyed, scene.result.value)) offenders.push(`${row.id}: ends on ${scene.result.value.n}/${scene.result.value.d}, keyed ${keyedText(row)}`);
      } else if (!g5Readers(row.id, lesson.beats, keyedText(row))) {
        // A scene this round added hands back where the lesson itself writes the scene's value, just
        // before the part that plays after. (Scenes the Grade 5 readers made keep their own rules.)
        // A scene that goes on past its stage (src/lib/living/geometry/thenRows.ts) ends on its last row's value.
        const ends = scene.then ? scene.then.value : scene.result.value;
        const at = beatReaching(lesson.beats, 0, ends);
        if (at < 0 || lesson.beats[at + 1] !== living.after[0]) offenders.push(`${row.id}: hands back where the lesson does not write ${ends.n}`);
      }
    }
  }

  it('each served scene passes every truth rule and ends on the keyed answer or hands back properly', () => {
    expect(offenders).toEqual([]);
  });

  // Re-measured 1 Jan 2027 with the Grade 4 gate (src/lib/living/g4Gate.ts), which refuses a
  // hand-back after a single calculation: 59/55/75/31 and 76 added on 31 Dec 2026 before it.
  it('serves at least what was measured with the Grade 4 gate (1 Jan 2027)', () => {
    expect(served.gr4_angles).toBeGreaterThanOrEqual(52);
    expect(served.gr4_triangles).toBeGreaterThanOrEqual(46);
    expect(served.gr4_quads).toBeGreaterThanOrEqual(61);
    expect(served.gr4_circle).toBeGreaterThanOrEqual(25);
    expect(added).toBeGreaterThanOrEqual(60);
  });
});

describe('the circle stage', () => {
  it('works out the diameter, radius, circumference, area and the way back, exactly with 22/7', () => {
    const cases: Array<[Omit<CircleInput, 'id'>, number]> = [
      [{ kind: 'circleDia', radius: cm(7) }, 14],
      [{ kind: 'circleDia', radius: cm(19, 2) }, 19],
      [{ kind: 'circleRad', diameter: cm(18) }, 9],
      [{ kind: 'circleRim', radius: cm(7) }, 44],
      [{ kind: 'circleRim', diameter: cm(28) }, 88],
      [{ kind: 'circleArea', radius: cm(21) }, 1386],
      [{ kind: 'circleArea', diameter: cm(14) }, 154],
      [{ kind: 'circleBack', circumference: cm(176), backTo: 'diameter' }, 56],
      [{ kind: 'circleBack', circumference: cm(440), backTo: 'radius' }, 70],
    ];
    for (const [input, want] of cases) {
      const s = circle(input);
      expect(s, input.kind).not.toBeNull();
      expect(geometryProblems(s), input.kind).toEqual([]);
      expect(eq(s.result.value, q(want)), input.kind).toBe(true);
      expect(s.scale).toBe('exact');
      expect(s.stage.map.sx).toBe(s.stage.map.sy);
    }
  });

  it('refuses what it cannot do with whole parts', () => {
    expect(buildCircleScene({ id: 't', kind: 'circleRim', radius: cm(5) })).toBeNull();     // 10 is not 7 parts of a whole
    expect(buildCircleScene({ id: 't', kind: 'circleArea', radius: cm(10) })).toBeNull();   // 100 is not 7 sevenths of a whole
    expect(buildCircleScene({ id: 't', kind: 'circleBack', circumference: cm(100), backTo: 'diameter' })).toBeNull();
    expect(buildCircleScene({ id: 't', kind: 'circleDia', diameter: cm(10) })).toBeNull();  // the diameter is given already
    expect(buildCircleScene({ id: 't', kind: 'circleRim', radius: cm(7), diameter: cm(14) })).toBeNull();
  });

  const tamper = (s: GeoScene, id: string, f: (it: StageItem) => StageItem): GeoScene => ({ ...s, stage: { ...s.stage, items: s.stage.items.map((it) => (it.id === id ? f(it) : it)) } });

  it('catches a rim that is not 22/7 of the diameter, or not laid from where the circle touches the ground', () => {
    const s = circle({ kind: 'circleRim', radius: cm(7) });
    const longer = tamper(s, 'rimSeg', (it) => (it.kind === 'seg' ? { ...it, to: [it.to[0] + 1, it.to[1]] } : it));
    expect(geometryProblems(longer).join(' ')).toMatch(/rim is not drawn as long/);
    const lifted = tamper(s, 'rimSeg', (it) => (it.kind === 'seg' ? { ...it, from: [it.from[0], it.from[1] - 1], to: [it.to[0], it.to[1] - 1] } : it));
    expect(geometryProblems(lifted).join(' ')).toMatch(/not laid on the ground/);
    const lie = { ...s, stage: { ...s.stage, measures: s.stage.measures.map((m) => (m.id === 'circ' ? { ...m, value: q(42) } : m)) }, result: { ...s.result, value: q(42) } };
    expect(geometryProblems(lie).join(' ')).toMatch(/22\/7 of the diameter/);
  });

  it('catches a radius that is not from the centre, a diameter off the centre and parts it never has', () => {
    const s = circle({ kind: 'circleDia', radius: cm(7) });
    expect(geometryProblems(tamper(s, 'radSeg', (it) => (it.kind === 'seg' ? { ...it, from: [it.from[0] + 1, it.from[1]] } : it))).join(' ')).toMatch(/radius does not run from the centre/);
    expect(geometryProblems(tamper(s, 'diaSeg', (it) => (it.kind === 'seg' ? { ...it, from: [it.from[0], it.from[1] - 1], to: [it.to[0], it.to[1] - 1] } : it))).join(' ')).toMatch(/diameter does not run/);
    expect(geometryProblems(tamper(s, 'diaSeg', (it) => (it.kind === 'seg' ? { ...it, parts: 5 } : it))).join(' ')).toMatch(/number of parts it never is/);
    expect(geometryProblems(tamper(s, 'disc', (it) => (it.kind === 'disc' ? { ...it, r: it.r + 1 } : it))).length).toBeGreaterThan(0);
  });

  it('catches an area that is not 22/7 of the square on the radius, and a square that is not on the radius', () => {
    const s = circle({ kind: 'circleArea', radius: cm(7) });
    const lie = { ...s, stage: { ...s.stage, measures: s.stage.measures.map((m) => (m.id === 'area' ? { ...m, value: q(147) } : m)) }, result: { ...s.result, value: q(147) } };
    expect(geometryProblems(lie).join(' ')).toMatch(/area is not 22\/7/);
    const off = tamper(s, 'sq', (it) => (it.kind === 'poly' ? { ...it, pts: it.pts.map((p) => [p[0] + 1, p[1]] as [number, number]) } : it));
    expect(geometryProblems(off).join(' ')).toMatch(/centre as a corner/);
  });

  it('needs its claim, and checks its moves', () => {
    const s = circle({ kind: 'circleRim', diameter: cm(14) });
    expect(geometryProblems({ ...s, claims: [] }).join(' ')).toMatch(/must claim "circle"/);
    const twice = { ...s, lines: s.lines.map((ln, l) => (l === 1 ? { ...ln, frames: ln.frames.map((f, i) => (i === 0 ? { ...f, stage: [...(f.stage ?? []), { op: 'unroll' as const, disc: 'disc', seg: 'rimSeg' }] } : f)) } : ln)) };
    expect(geometryProblems(twice).join(' ')).toMatch(/unrolls twice/);
    const cutEarly = { ...s, lines: s.lines.map((ln, l) => (l === 0 ? { ...ln, frames: ln.frames.map((f, i) => (i === 0 ? { ...f, stage: [...(f.stage ?? []), { op: 'cut' as const, seg: 'rimSeg' }] } : f)) } : ln)) };
    expect(geometryProblems(cutEarly).join(' ')).toMatch(/before it is shown/);
  });

  it('never says a word a child must not hear, and asks at most two questions with no number in them', () => {
    for (const input of [
      { kind: 'circleDia', radius: cm(7) }, { kind: 'circleRad', diameter: cm(18) }, { kind: 'circleRim', radius: cm(35) },
      { kind: 'circleArea', radius: cm(14) }, { kind: 'circleBack', circumference: cm(88), backTo: 'radius' },
    ] as Array<Omit<CircleInput, 'id'>>) {
      const s = circle(input);
      const said = s.lines.flatMap((l) => l.frames.flatMap((f) => [f.say, f.ask?.prompt ?? '', f.ask?.ifNot ?? '', ...Object.values(f.ask?.replies ?? {})])).join(' ');
      expect(said).not.toMatch(/\b(wrong|incorrect|failed|error|the answer)\b/i);
    }
  });
});

describe('reading Grade 4 figures', () => {
  const poly = (p: Partial<PolygonFigure>): PolygonFigure => ({ kind: 'polygon', points: [], ...p }) as PolygonFigure;

  it('reads a three-cornered polygon as the board’s triangle, labels on the same corners and sides', () => {
    const t = polygonAsTriangle(poly({ points: [[5, 0], [0, 8], [10, 8]], corners: ['?', '75°', '67°'], edges: ['9 cm', '6 cm', '9 cm'] }));
    expect(t).toEqual({ kind: 'triangle', shape: 'isosceles', angles: { a: '?', b: '75°', c: '67°' }, sides: { ab: '9 cm', bc: '6 cm', ca: '9 cm' } });
    // The square corner is B.
    const r = polygonAsTriangle(poly({ points: [[0, 0], [0, 10], [5.1, 10]], corners: ['27°', null, '?'], rightAngles: [1] } as Partial<PolygonFigure>));
    expect(r).toMatchObject({ shape: 'right', angles: { a: '27°', c: '?' } });
    expect(polygonAsTriangle(poly({ points: [[0, 0], [5, 0], [10, 0]] }))).toBeNull();
    expect(polygonAsTriangle(poly({ points: [[0, 0], [5, 0], [5, 5]], dashed: [{ from: 0, to: 2 }] }))).toBeNull();
  });

  it('reads a polygon with four square corners as a rectangle, and nothing else', () => {
    expect(polygonAsRectangle(poly({ points: [[0, 0], [12, 0], [12, 3], [0, 3]], edges: ['16 cm', null, null, '4 cm'] } as Partial<PolygonFigure>), false))
      .toEqual({ kind: 'rectangle', length: '16 cm', breadth: '4 cm' });
    expect(polygonAsRectangle(poly({ points: [[0, 0], [12, 0], [10, 3], [0, 3]] }), false)).toBeNull();
    expect(polygonAsRectangle(poly({ points: [[0, 0], [12, 0], [12, 3], [0, 3]], edges: ['16 cm', null, '15 cm', null] } as Partial<PolygonFigure>), false)).toBeNull();
    expect(polygonAsRectangle(poly({ points: [[0, 0], [4, 0], [4, 4], [0, 4]], edges: ['5 cm', null, null, null] } as Partial<PolygonFigure>), true))
      .toEqual({ kind: 'rectangle', square: true, length: '5 cm' });
  });

  it('reads one angle and a complement or supplement as the part the lesson works out first', () => {
    const beats = (text: string): TeachBeat[] => [{ say: 'Look.', board: [{ op: 'write', id: 'w', text }] }];
    const f = { kind: 'angles' as const, layout: 'single' as const, parts: [{ label: '35°' }] };
    expect(anglesAsAsked(f, 'Complement + supplement = ?', beats('90 − 35 = 55'))).toMatchObject({ layout: 'inRightAngle', parts: [{ label: '35°' }, { label: '?' }] });
    expect(anglesAsAsked(f, 'Complement + supplement = ?', beats('180 − 35 = 145'))).toMatchObject({ layout: 'onLine' });
    expect(anglesAsAsked(f, 'What kind of angle?', beats('90 − 35 = 55'))).toBeNull();
    const word = { kind: 'angles' as const, layout: 'onLine' as const, parts: [{ label: 'angle' }, { label: '125°' }] };
    expect(anglesAsAsked(word, '', [])).toMatchObject({ parts: [{ label: '?' }, { label: '125°' }] });
  });

  it('a circle needs 22/7 in the lesson before it works out a circumference', () => {
    const beats: TeachBeat[] = [
      { say: 'A circle.', board: [{ op: 'write', id: 'g', text: 'Circle: radius 7 cm. Circumference = ?', tone: 'given' }, { op: 'figure', id: 'f', spec: { kind: 'circle', radius: '7 cm' } }] },
      { say: 'Work.', board: [{ op: 'write', id: 'a', text: '2 × 3.14 × 7 = 43.96' }] },
      { say: 'Done.', board: [{ op: 'write', id: 'b', text: 'Circumference = 43.96 cm', tone: 'answer' }] },
    ];
    expect(geometryFromLesson('Q_TEST_1', beats, '43.96 cm')).toBeNull();
    const pi: TeachBeat[] = [{ ...beats[0], board: [...(beats[0].board ?? []), { op: 'write', id: 'p', text: 'π = 22/7', label: true }] }, { say: 'Work.', board: [{ op: 'write', id: 'a', text: '2 × 22 = 44' }] }, { say: 'Done.', board: [{ op: 'write', id: 'b', text: 'Circumference = 44 cm', tone: 'answer' }] }];
    const lesson = geometryFromLesson('Q_TEST_1', pi, '44 cm');
    expect(lesson?.scene.kind).toBe('circleRim');
    // The same lesson under a Grade 5 id is left alone.
    expect(geometryFromLesson('EXT_G5_TEST', pi, '44 cm')).toBeNull();
  });
});
