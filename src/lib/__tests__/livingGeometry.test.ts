import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import type { FigureSpec } from '@/lib/figures/types';
import { livingPlan, livingSpokenLines } from '@/lib/living/beats';
import { cursorsOf } from '@/lib/living/scene';
import { eq, q } from '@/lib/living/build/rational';
import { buildGeoScene } from '@/lib/living/geometry/build';
import { geometryProblems } from '@/lib/living/geometry/checks';
import { geometryFromLesson, GEOMETRY_NODES } from '@/lib/living/geometry/fromLesson';
import { keyedNumber, numText, parseAngle, parseLength, parseNumber, sayNum } from '@/lib/living/geometry/numbers';
import { geoStateAt } from '@/lib/living/geometry/state';
import type { GeoScene } from '@/lib/living/geometry/types';

interface BankQuestion {
  id: string;
  source?: string;
  node?: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;

function bank(file: string): BankQuestion[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', file), 'utf8')) as BankQuestion[];
}

function correctText(row: BankQuestion): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

function opsOf(beats: TeachBeat[]) {
  return beats.flatMap((b) => b.board ?? []);
}

describe('geometry numbers', () => {
  it('reads labels exactly', () => {
    expect(parseLength('12 cm')).toMatchObject({ value: q(12), unit: 'cm' });
    expect(parseLength('6.1 cm')?.value).toEqual(q(61, 10));
    expect(parseLength('(2a + 6) cm')).toBeNull();
    expect(parseLength('3 parts')).toBeNull();
    expect(parseLength('length − 6')).toBeNull();
    expect(parseAngle('100½°')?.value).toEqual(q(201, 2));
    expect(parseAngle('98 1/4°')?.value).toEqual(q(393, 4));
    expect(parseAngle('obtuse')).toBeNull();
    expect(parseNumber('1,200')).toEqual(q(1200));
  });

  it('writes and says values the school way', () => {
    expect(numText(q(327, 4), true)).toBe('81¾');
    expect(numText(q(115, 2), false)).toBe('57.5');
    expect(numText(q(1, 3), false)).toBeNull();
    expect(sayNum(q(393, 4), true)).toBe('98 and a quarter');
  });

  it('reads the keyed answer only when it is one number in the right unit', () => {
    expect(keyedNumber('84 sq. cm', 'area', 'cm')).toEqual(q(84));
    expect(keyedNumber('96 cm²', 'area', 'cm')).toEqual(q(96));
    expect(keyedNumber('84', 'area', 'cm')).toEqual(q(84));
    expect(keyedNumber('84 cm', 'area', 'cm')).toBeNull();
    expect(keyedNumber('84 sq. m', 'area', 'cm')).toBeNull();
    expect(keyedNumber('58 cm', 'length', 'cm')).toEqual(q(58));
    expect(keyedNumber('44 1/2 degrees', 'angle', 'deg')).toEqual(q(89, 2));
    expect(keyedNumber('x = 64', 'angle', 'deg')).toEqual(q(64));
    expect(keyedNumber('55°, and it is an acute triangle', 'angle', 'deg')).toBeNull();
    expect(keyedNumber('21 and 15', 'length', 'cm')).toBeNull();
    expect(keyedNumber('7 × 12', 'area', 'cm')).toBeNull();
    expect(keyedNumber('None of these', 'area', 'cm')).toBeNull();
  });
});

describe('geometry generators', () => {
  const cases: Array<[string, FigureSpec, 'area' | 'perimeter' | null, number]> = [
    ['supplement', { kind: 'angles', layout: 'onLine', parts: [{ label: '156°', size: 156 }, { label: '?' }] }, null, 24],
    ['complement', { kind: 'angles', layout: 'inRightAngle', parts: [{ label: '37 1/2°' }, { label: '?' }] }, null, 52.5],
    ['fan', { kind: 'angles', layout: 'onLine', parts: [{ label: '58°' }, { label: '?' }, { label: '75°' }] }, null, 47],
    ['third angle', { kind: 'triangle', shape: 'scalene', angles: { a: '?', b: '41°', c: '71°' } }, null, 68],
    ['rectangle area', { kind: 'rectangle', length: '12 cm', breadth: '7 cm' }, 'area', 84],
    ['square area (decimal)', { kind: 'rectangle', square: true, length: '6.1 cm', breadth: '6.1 cm' }, 'area', 37.21],
    ['rectangle perimeter', { kind: 'rectangle', length: '13 cm', breadth: '16 cm' }, 'perimeter', 58],
    ['square perimeter', { kind: 'rectangle', square: true, length: '6 cm' }, 'perimeter', 24],
    ['triangle area', { kind: 'triangle', shape: 'scalene', sides: { bc: '7 cm' }, height: '12 cm' }, 'area', 42],
    ['right triangle area', { kind: 'triangle', shape: 'right', sides: { ab: '12 cm', bc: '16 cm', ca: '20 cm' } }, 'area', 96],
  ];
  for (const [name, figure, asks, value] of cases) {
    it(name, () => {
      const scene = buildGeoScene({ id: name, figure, asks });
      expect(scene).not.toBeNull();
      if (!scene) return;
      expect(geometryProblems(scene)).toEqual([]);
      expect(scene.result.value.n / scene.result.value.d).toBeCloseTo(value, 9);
      expect(scene.lines.flatMap((l) => l.frames).filter((f) => f.ask).length).toBeLessThanOrEqual(2);
    });
  }

  it('refuses what it cannot teach truthfully', () => {
    const refuse: Array<[FigureSpec, 'area' | 'perimeter' | null]> = [
      [{ kind: 'angles', layout: 'onLine', parts: [{ label: 'x' }, { label: '3x' }] }, null],
      [{ kind: 'angles', layout: 'onLine', parts: [{ label: '?' }, { label: '?' }] }, null],
      [{ kind: 'angles', layout: 'crossing', parts: [{ label: '108°' }, { label: 'p' }, { label: '?' }, { label: 'q' }] }, null],
      [{ kind: 'angles', layout: 'onLine', parts: [{ label: '72°' }, { label: 'cut in half' }] }, null],
      [{ kind: 'rectangle', length: '12 cm', breadth: '?' }, 'area'],
      [{ kind: 'rectangle', length: '1.2 m', breadth: '50 cm' }, 'area'],
      [{ kind: 'rectangle', length: '12 cm', breadth: '7 cm' }, null],
      [{ kind: 'triangle', shape: 'right', sides: { ab: '6 cm', bc: '8 cm', ca: '11 cm' } }, 'area'],
      [{ kind: 'clock', hour: 3, minute: 0 }, null],
    ];
    for (const [figure, asks] of refuse) expect(buildGeoScene({ id: 'r', figure, asks }), JSON.stringify(figure)).toBeNull();
  });

  it('catches a scene that lies', () => {
    const scene = buildGeoScene({ id: 'lie', figure: { kind: 'rectangle', length: '12 cm', breadth: '7 cm' }, asks: 'area' }) as GeoScene;
    // A label that disagrees with the drawing and the working.
    const bent = structuredClone(scene);
    bent.stage.measures.find((m) => m.id === 'len')!.value = q(13);
    expect(geometryProblems(bent).length).toBeGreaterThan(0);
    // A wrong result.
    const off = structuredClone(scene);
    const row = off.lines[1].work!;
    const last = row.tokens[row.tokens.length - 1];
    if (last.t === 'num') last.v = q(85);
    expect(geometryProblems(off).length).toBeGreaterThan(0);
    // A forbidden word.
    const rude = structuredClone(scene);
    rude.lines[1].frames[0].say = 'That is wrong.';
    expect(geometryProblems(rude).length).toBeGreaterThan(0);
    // Wedges that do not fill the line.
    const fan = buildGeoScene({ id: 'fan', figure: { kind: 'angles', layout: 'onLine', parts: [{ label: '156°' }, { label: '?' }] }, asks: null }) as GeoScene;
    const gap = structuredClone(fan);
    const w = gap.stage.items.find((i) => i.id === 'w1');
    if (w && w.kind === 'wedge') w.sweep = q(20);
    expect(geometryProblems(gap).length).toBeGreaterThan(0);
    // Pieces that would not fit.
    const tri = buildGeoScene({ id: 't', figure: { kind: 'triangle', shape: 'scalene', sides: { bc: '7 cm' }, height: '12 cm' }, asks: 'area' }) as GeoScene;
    const off2 = structuredClone(tri);
    const piece = off2.stage.items.find((i) => i.id === 'cornerR');
    if (piece && piece.kind === 'poly' && piece.turn) piece.turn.about = [piece.turn.about[0] + 1, piece.turn.about[1]];
    expect(geometryProblems(off2).length).toBeGreaterThan(0);
  });
});

const CHAPTERS = ['gr5_area', 'gr5_angles', 'gr5_triangles'];

describe('Grade 5 geometry: every question with a lesson', () => {
  const counts: Record<string, { lessons: number; made: number }> = {};
  for (const chapter of CHAPTERS) {
    expect(GEOMETRY_NODES.has(chapter)).toBe(true);
    counts[chapter] = { lessons: 0, made: 0 };
    for (const row of bank('grade5/' + chapter + '.json')) {
      const lesson = LESSONS[row.id];
      if (!lesson) continue;
      counts[chapter].lessons++;
      const living = geometryFromLesson(row.id, lesson.beats, correctText(row));
      if (!living) continue;
      counts[chapter].made++;
      it(chapter + ' ' + row.id + ': ' + living.scene.title, () => {
        const scene = living.scene;
        expect(geometryProblems(scene)).toEqual([]);
        // The intro is the lesson's own opening, as written.
        expect(living.intro).toEqual(lesson.beats.slice(0, living.intro.length));
        if (living.after.length === 0) {
          // The scene ends on the keyed answer, in the right unit.
          const keyed = keyedNumber(correctText(row), scene.result.family, scene.result.unit);
          expect(keyed, 'keyed answer "' + correctText(row) + '"').not.toBeNull();
          expect(eq(keyed!, scene.result.value)).toBe(true);
        } else {
          // The lesson's own ending takes over, with its whole board under it.
          expect(living.after).toEqual(lesson.beats.slice(lesson.beats.length - living.after.length));
          const plan = livingPlan(living);
          expect(opsOf(plan.beats)).toEqual(opsOf(lesson.beats));
        }
        const plan = livingPlan(living);
        expect(plan.parts.filter((p) => p === 'scene').length).toBe(cursorsOf(scene).length);
        for (const line of livingSpokenLines(plan)) expect(line).not.toMatch(/\b(wrong|incorrect|failed|error)\b/i);
        // Every state along the way can be drawn.
        for (const c of cursorsOf(scene)) geoStateAt(scene, c);
      });
    }
  }

  it('keeps clock and compass questions on the ordinary lesson', () => {
    for (const row of bank('grade5/gr5_angles.json')) {
      const lesson = LESSONS[row.id];
      if (!lesson) continue;
      const kinds = lesson.beats.flatMap((b) => b.board ?? []).filter((o) => o.op === 'figure').map((o) => (o.op === 'figure' ? o.spec.kind : ''));
      if (kinds[0] === 'clock' || kinds[0] === 'compass') expect(geometryFromLesson(row.id, lesson.beats, correctText(row))).toBeNull();
    }
  });

  it('covers the first slice of the chapters', () => {
    const total = CHAPTERS.reduce((s, c) => s + counts[c].made, 0);
    const lessons = CHAPTERS.reduce((s, c) => s + counts[c].lessons, 0);
    // eslint-disable-next-line no-console
    console.log('geometry coverage:', CHAPTERS.map((c) => `${c} ${counts[c].made}/${counts[c].lessons}`).join(', '), `total ${total}/${lessons}`);
    expect(total).toBeGreaterThanOrEqual(150);
  });
});
