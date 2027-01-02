import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { q, type Q } from '@/lib/living/build/rational';
import { buildAngleParts, buildCrossing, buildIsoBase, buildSideBack, buildTriPerimeter } from '@/lib/living/geometry/buildMore';
import { geometryProblems } from '@/lib/living/geometry/checks';
import { geometryFromLesson } from '@/lib/living/geometry/fromLesson';
import { round2FromLesson } from '@/lib/living/geometry/fromLessonRound2';
import { round3FromLesson } from '@/lib/living/geometry/fromLessonRound3';
import type { GeoScene, StageItem } from '@/lib/living/geometry/types';

/**
 * The newer geometry scenes (isosceles angles, equal parts, crossing lines, perimeters):
 * what they make, what they refuse, that every new truth rule catches the lie it is for, and
 * an independent check of every newly served question against its own question text.
 */

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const SERVED_BEFORE = JSON.parse(readFileSync(path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'livingGeometryServed.json'), 'utf8')) as Record<string, string>;

const iso = () => buildIsoBase({ id: 'iso', apex: { value: q(40), fraction: false } }) as GeoScene;
const parts = () => buildAngleParts({ id: 'parts', total: 180, parts: [1, 3], labels: ['x', '3x'], result: 1 }) as GeoScene;
const halves = () => buildAngleParts({ id: 'halves', total: 90, parts: [1, 1], labels: ['?', '?'], result: 0 }) as GeoScene;
const cross = () => buildCrossing({ id: 'cross', known: { value: q(72), fraction: false }, labels: ['?', '?', '?'] }) as GeoScene;
const triP = () => buildTriPerimeter({ id: 'tp', unit: 'cm', fraction: false, shape: 'scalene', sides: [q(32, 10), q(53, 10), q(46, 10)], unwritten: [] }) as GeoScene;
const isoP = () => buildTriPerimeter({ id: 'ip', unit: 'cm', fraction: false, shape: 'isosceles', sides: [q(13), q(10), q(13)], unwritten: [2] }) as GeoScene;
const ratio = () => buildSideBack({ id: 'rr', unit: 'cm', fraction: false, per: q(42), shape: 'ratio', k: 2, result: 'length' }) as GeoScene;
const rect = () => buildSideBack({ id: 'rb', unit: 'cm', fraction: false, per: q(40), shape: 'rectangle', known: q(12), knownIs: 'length' }) as GeoScene;
const square = () => buildSideBack({ id: 'sq', unit: 'cm', fraction: false, per: q(244, 10), shape: 'square' }) as GeoScene;
const third = () => buildSideBack({ id: 'th', unit: 'cm', fraction: false, per: q(26), shape: 'isosceles', equal: q(8) }) as GeoScene;

const item = (s: GeoScene, id: string) => s.stage.items.find((i) => i.id === id) as StageItem;
const measure = (s: GeoScene, id: string) => s.stage.measures.find((m) => m.id === id)!;
/** The scene's problems mention this rule. */
function bites(s: GeoScene, rule: string): void {
  const problems = geometryProblems(s);
  expect(problems.some((p) => p.includes(rule)), `expected a "${rule}" problem, got ${JSON.stringify(problems)}`).toBe(true);
}

describe('geometry board, newer scenes: generators', () => {
  it('makes clean scenes with the right answers', () => {
    const cases: Array<[GeoScene | null, number]> = [
      [iso(), 70], [parts(), 135], [halves(), 45], [cross(), 72], [triP(), 13.1], [isoP(), 36],
      [ratio(), 14], [rect(), 8], [square(), 6.1], [third(), 10],
      [buildAngleParts({ id: 'p2', total: 180, parts: [1, 3], labels: ['1 part', '3 parts'], result: 0 }), 45],
      [buildAngleParts({ id: 'p3', total: 90, parts: [1, 2], labels: ['x', 'x + x'], result: 0 }), 30],
      [buildSideBack({ id: 's3', unit: 'cm', fraction: false, per: q(231, 10), shape: 'equilateral' }), 7.7],
      [buildSideBack({ id: 's4', unit: 'cm', fraction: false, per: q(64), shape: 'ratio', k: 3, result: 'breadth' }), 8],
      [buildTriPerimeter({ id: 't3', unit: 'cm', fraction: false, shape: 'equilateral', sides: [q(53, 10), q(53, 10), q(53, 10)], unwritten: [] }), 15.9],
    ];
    for (const [s, want] of cases) {
      expect(s).not.toBeNull();
      expect(geometryProblems(s!), s!.id).toEqual([]);
      expect(s!.result.value.n / s!.result.value.d, s!.id).toBeCloseTo(want, 9);
    }
  });

  it('refuses impossible or unwritable figures', () => {
    expect(buildIsoBase({ id: 'r', apex: { value: q(180), fraction: false } })).toBeNull();
    expect(buildIsoBase({ id: 'r', apex: { value: q(200), fraction: false } })).toBeNull();
    expect(buildAngleParts({ id: 'r', total: 180, parts: [2, 3], labels: ['2x', '3x'], result: 0 })).toBeNull();     // no 1 part
    expect(buildAngleParts({ id: 'r', total: 180, parts: [1, 6], labels: ['x', '6x'], result: 0 })).toBeNull();      // 180 ÷ 7 is not exact
    expect(buildAngleParts({ id: 'r', total: 180, parts: [1, 2, 3], labels: ['x', '2x', '3x'], result: 0 })).toBeNull();
    expect(buildCrossing({ id: 'r', known: { value: q(180), fraction: false }, labels: ['?', '?', '?'] })).toBeNull();
    expect(buildCrossing({ id: 'r', known: { value: q(90), fraction: false }, labels: ['?', '?', '?'] })).toBeNull();
    expect(buildTriPerimeter({ id: 'r', unit: 'cm', fraction: false, shape: 'scalene', sides: [q(3), q(4), q(8)], unwritten: [] })).toBeNull(); // 3 + 4 < 8
    expect(buildTriPerimeter({ id: 'r', unit: 'cm', fraction: false, shape: 'scalene', sides: [q(3), q(4), q(7)], unwritten: [] })).toBeNull(); // flat
    expect(buildTriPerimeter({ id: 'r', unit: 'cm', fraction: false, shape: 'isosceles', sides: [q(5), q(4), q(6)], unwritten: [] })).toBeNull();
    expect(buildSideBack({ id: 'r', unit: 'cm', fraction: false, per: q(40), shape: 'isosceles', equal: q(5) })).toBeNull(); // base 30 cannot close
    expect(buildSideBack({ id: 'r', unit: 'cm', fraction: false, per: q(20), shape: 'rectangle', known: q(12), knownIs: 'length' })).toBeNull();
    expect(buildSideBack({ id: 'r', unit: 'cm', fraction: false, per: q(40), shape: 'ratio', k: 2, result: 'length' })).toBeNull(); // 20 ÷ 3
  });
});

describe('geometry board, newer scenes: every new truth rule bites', () => {
  it('twins: equal sides ticked, drawn equal, with the equal angles facing them', () => {
    const wrongTicks = iso();
    (item(wrongTicks, 'tri') as Extract<StageItem, { kind: 'poly' }>).ticks = [0, 1];
    bites(wrongTicks, 'twins: the equal sides are not the ticked ones');
    const lopsided = iso();
    const tri = item(lopsided, 'tri') as Extract<StageItem, { kind: 'poly' }>;
    tri.pts[2] = [tri.pts[2][0] + 6, tri.pts[2][1]];
    bites(lopsided, 'twins: the equal sides are not drawn equal');
    const unequal = iso();
    unequal.claims = unequal.claims.map((c) => (c.kind === 'twins' ? { ...c, corners: ['a', 'c'] as [string, string] } : c));
    bites(unequal, 'twins: the two equal angles are not equal');
    const noClaim = iso();
    noClaim.claims = noClaim.claims.filter((c) => c.kind !== 'twins');
    bites(noClaim, 'must claim "twins"');
    bites(noClaim, 'equal-side marks without a claim');
  });

  it('parts: each wedge is its number of equal parts of the turn', () => {
    const miscounted = parts();
    (item(miscounted, 'w1') as Extract<StageItem, { kind: 'wedge' }>).parts = 2;
    bites(miscounted, 'parts: w1 is not 2 equal parts');
    const unclaimed = parts();
    unclaimed.claims = unclaimed.claims.filter((c) => c.kind !== 'parts');
    bites(unclaimed, 'cut into parts without the parts claim');
    // A count in the working that is not the wedge's.
    const miscopied = parts();
    for (const line of miscopied.lines) for (const t of line.work?.tokens ?? []) if (t.t === 'num' && t.v.n === 3 && t.v.d === 1) { t.v = q(2); break; }
    bites(miscopied, 'is not the number of parts');
    // Saying a count that is nowhere on the board.
    const saysMore = parts();
    saysMore.lines[0].frames[0].say += ' That makes 7 parts.';
    bites(saysMore, 'says 7, which is not on the board');
  });

  it('crossing: two straight lines through the point, opposite angles equal', () => {
    const offCentre = cross();
    const b = item(offCentre, 'lineB') as Extract<StageItem, { kind: 'seg' }>;
    b.from = [b.from[0] + 9, b.from[1]];
    bites(offCentre, 'crossing: lineB does not pass through the crossing point');
    const skew = cross();
    (item(skew, 'w2') as Extract<StageItem, { kind: 'wedge' }>).start = q(175);
    bites(skew, 'crossing: w2 is not between the arms of the lines');
    const notOpposite = cross();
    notOpposite.claims = notOpposite.claims.map((c) => (c.kind === 'crossing' ? { ...c, wedges: ['w0', 'w2', 'w1', 'w3'] as [string, string, string, string] } : c));
    bites(notOpposite, 'crossing: opposite angles are not equal');
  });

  it('shape: sides in proportion, able to close, square corners square', () => {
    const stretched = triP();
    const tri = item(stretched, 'tri') as Extract<StageItem, { kind: 'poly' }>;
    tri.pts[0] = [tri.pts[0][0] + 12, tri.pts[0][1]];
    bites(stretched, 'shape: side');
    const tooLong = triP();
    for (const m of tooLong.stage.measures) if (m.id === 'bc') m.value = q(9);
    bites(tooLong, 'shape: side 1 is too long for the others to reach round');
    const loose = triP();
    loose.claims = loose.claims.map((c) => (c.kind === 'shape' ? { ...c, tol: 0.05 } : c));
    bites(loose, 'shape: the tolerance must be at most 1%');
    const badTicks = isoP();
    (item(badTicks, 'tri') as Extract<StageItem, { kind: 'poly' }>).ticks = [0, 1];
    bites(badTicks, 'shape: sides marked equal are not labelled equal');
    const skewed = rect();
    const r = item(skewed, 'rect') as Extract<StageItem, { kind: 'poly' }>;
    r.pts[1] = [r.pts[1][0] + 8, r.pts[1][1]];
    bites(skewed, 'shape: corner');
  });

  it('perimeter: the sides add up to the perimeter', () => {
    const off = third();
    measure(off, 'per').value = q(27);
    bites(off, 'perimeter: the sides do not add up to the perimeter');
    const offFwd = triP();
    offFwd.claims = offFwd.claims.map((c) => (c.kind === 'perimeter' ? { ...c, edges: ['ab', 'bc'] } : c));
    bites(offFwd, 'perimeter: the sides do not add up to the perimeter');
  });

  it('blocks: a rectangle so many breadths long, cut into equal squares', () => {
    const moved = ratio();
    const cut = item(moved, 'cut0') as Extract<StageItem, { kind: 'seg' }>;
    cut.from = [cut.from[0] + 5, cut.from[1]];
    cut.to = [cut.to[0] + 5, cut.to[1]];
    bites(moved, 'blocks: the pieces are not each as wide as the breadth');
    const longer = ratio();
    longer.claims = longer.claims.map((c) => (c.kind === 'blocks' ? { ...c, parts: 3 } : c));
    bites(longer, 'blocks: the length is not 3 breadths');
    const squashed = ratio();
    const rr = item(squashed, 'rect') as Extract<StageItem, { kind: 'poly' }>;
    rr.pts[1] = [rr.pts[1][0] + 10, rr.pts[1][1]];
    rr.pts[2] = [rr.pts[2][0] + 10, rr.pts[2][1]];
    bites(squashed, 'blocks: the rectangle is not drawn 2 breadths long');
  });

  it('a scene of an unknown kind is refused', () => {
    const odd = iso() as unknown as { kind: string };
    odd.kind = 'mystery';
    bites(odd as unknown as GeoScene, 'unknown kind');
  });
});

// ── An independent check: the question text, read with its own arithmetic ─────────

/** Numbers followed by a unit or a degree sign, in order. */
function measuresIn(text: string, unit: RegExp): number[] {
  const out: number[] = [];
  const re = new RegExp('(\\d+(?:\\.\\d+)?)\\s*' + unit.source, 'gi');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) out.push(Number(m[1]));
  return out;
}

/** What the question's own text says the scene should work out (null when this reader cannot tell). Shares nothing with the board. */
function expectedFrom(kind: string, text: string): number[] | null {
  const t = text.replace(/\s+/g, ' ');
  const deg = measuresIn(t, /(?:°|degrees?)/);
  const len = measuresIn(t, /(?:cm|m|mm)\b\.?/);
  const times = /(\d+)\s*times|(\d+)\s*×/i.exec(t);
  const k = times ? Number(times[1] ?? times[2]) : /twice|double|half/i.test(t) ? 2 : /x \+ x/.test(t) ? 2 : null;
  const perM = /perimeter[^\d]{0,30}(\d+(?:\.\d+)?)/i.exec(t);
  const per = perM ? Number(perM[1]) : null;
  // A rectangle the question states as "L m long and B m wide" (the first such pair): its area
  // or its perimeter. Added with the G5B exam-level area questions (Jan 2027), whose first-kind
  // scenes are not in the fixture and so count as newly served here.
  // G5C (Jan 2027) adds a wall "L m long and H m high", a room "L m long, W m wide and H m high"
  // (the scene finds the distance round the floor, the lesson goes on to the walls) and a square
  // "with a side of S" whose area a rectangle shares (the scene finds that area first).
  const lw = /(\d+(?:\.\d+)?)\s*(cm|m)\s+long\s+and\s+(\d+(?:\.\d+)?)\s*(cm|m)\s+(?:wide|high)/i.exec(t);
  const room = /(\d+(?:\.\d+)?)\s*(cm|m)\s+long,\s*(\d+(?:\.\d+)?)\s*(cm|m)\s+wide\s+and\s+\d+(?:\.\d+)?\s*(?:cm|m)\s+high/i.exec(t);
  const sq = /^A square(?: [a-z]+)? has a side of (\d+(?:\.\d+)?)\s*(?:cm|m)\b.*\bsame area\b/i.exec(t);
  if (kind === 'rectArea') return sq ? [Number(sq[1]) * Number(sq[1])] : lw && lw[2] === lw[4] ? [Number(lw[1]) * Number(lw[3])] : null;
  if (kind === 'rectPerimeter') {
    if (room && room[2] === room[4]) return [2 * (Number(room[1]) + Number(room[3]))];
    return lw && lw[2] === lw[4] ? [2 * (Number(lw[1]) + Number(lw[3]))] : null;
  }
  if (kind === 'angleSum') {
    // An isosceles triangle "the two equal angles are each E" or "... at the ends of the third side are each E".
    const each = /\beach (\d+(?:\.\d+)?)\s*°/i.exec(t);
    if (each && /equal/i.test(t)) return [180 - 2 * Number(each[1])];
    // A right-angled corner and one more angle.
    if (/right angle/i.test(t) && deg.length === 1) return [90 - deg[0]];
    return deg.length === 2 ? [180 - deg[0] - deg[1]] : null;
  }
  if (kind === 'triArea') {
    const legs = /meet at the right angle are (\d+(?:\.\d+)?)\s*(cm|m) and (\d+(?:\.\d+)?)\s*(cm|m)\b|edges are (\d+(?:\.\d+)?)\s*(cm|m) and (\d+(?:\.\d+)?)\s*(cm|m)\b/i.exec(t);
    if (!legs || !/right-angled/i.test(t)) return null;
    const [a, u, b, v] = legs[1] ? [legs[1], legs[2], legs[3], legs[4]] : [legs[5], legs[6], legs[7], legs[8]];
    return u === v ? [(Number(a) * Number(b)) / 2] : null;
  }
  if (kind === 'angles') {
    // "The supplement of the complement of D": the scene works out the inner one first.
    const two = /(supplement|complement) of the (supplement|complement) of (\d+(?:\.\d+)?)\s*°/i.exec(t);
    if (!two) return null;
    const whole = (w: string) => (/supplement/i.test(w) ? 180 : 90);
    const inner = whole(two[2]) - Number(two[3]);
    return [inner, whole(two[1]) - inner];
  }
  if (kind === 'isoBase') return deg.length > 0 ? [(180 - deg[0]) / 2] : null;
  if (kind === 'crossing') {
    const opp = /opposite[^\d]{0,24}?(\d+(?:\.\d+)?)\s*°/i.exec(t);
    return opp ? [Number(opp[1])] : deg.length > 0 ? [deg[0]] : null;
  }
  if (kind === 'angleParts') {
    // "Together make a right angle" (G5C, Jan 2027) is a complementary pair too.
    const total = /complement|make a right angle/i.test(t) ? 90 : 180;
    if (/\bequal\b/i.test(t) && !times) return [total / 2];
    if (!k) return null;
    return [total / (k + 1), (k * total) / (k + 1)];
  }
  if (kind === 'triPerimeter') {
    if (/equilateral/i.test(t) && len.length >= 1) return [3 * len[0]];
    const eqSide = /equal sides?(?: of| are| each)?\s*(\d+(?:\.\d+)?)/i.exec(t);
    const baseM = /base(?: of| is)?\s*(\d+(?:\.\d+)?)/i.exec(t);
    if (/isosceles/i.test(t) && eqSide && baseM) return [2 * Number(eqSide[1]) + Number(baseM[1])];
    if (len.length === 3) return [len[0] + len[1] + len[2]];
    return null;
  }
  if (kind === 'sideBack') {
    // "The fence all round it is 120 m long" (G5C) is the perimeter too.
    const round = /fence all round it is (\d+(?:\.\d+)?)/i.exec(t);
    if (per === null && round && /equilateral/i.test(t)) return [Number(round[1]) / 3];
    if (per === null) return null;
    if (/equilateral/i.test(t)) return [per / 3];
    if (/square/i.test(t) && !/rectangle/i.test(t)) return [per / 4];
    const others = len.filter((v) => v !== per);
    if (/isosceles/i.test(t) && others.length >= 1) return [per - 2 * others[0]];
    if (/rectangle/i.test(t) && k && !/(length|breadth|width) (?:is|of) \d/i.test(t)) return [per / 2 / (k + 1), (k * per) / 2 / (k + 1)];
    if (/rectangle/i.test(t) && others.length === 1) return [per / 2 - others[0]];
    return null;
  }
  return null;
}

/** The keyed answer as one number, when it is one. */
function keyedValue(text: string): number | null {
  const m = /^\s*(?:[a-z]\s*=\s*)?(\d+(?:\.\d+)?)\s*(?:°|degrees?|cm|m|mm|sq\.? ?cm|sq\.? ?m)?\.?\s*$/i.exec(text);
  return m ? Number(m[1]) : null;
}

describe('geometry board, newer scenes: an independent check of every newly served question', () => {
  interface Row { id: string; questionText: string; options: Array<{ id: string; text: string }>; correctAnswer: string }
  const fresh: Array<{ row: Row; scene: GeoScene; after: number }> = [];
  for (const ch of ['gr5_area', 'gr5_angles', 'gr5_triangles']) {
    const rows = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', ch + '.json'), 'utf8')) as Row[];
    for (const row of rows) {
      if (row.id in SERVED_BEFORE) continue;
      const lesson = LESSONS[row.id];
      if (!lesson) continue;
      const keyed = row.options.find((o) => o.id === row.correctAnswer)?.text ?? '';
      const living = geometryFromLesson(row.id, lesson.beats, keyed);
      // Scenes from the round 2 readers have their own independent check (livingGeometryRound2.test.ts).
      const round2 = living ? round2FromLesson(row.id, lesson.beats, keyed) : null;
      if (living && round2 && JSON.stringify(round2.scene) === JSON.stringify(living.scene)) continue;
      // So do scenes from the round 3 readers (livingGeometryRound3.test.ts).
      const round3 = living ? round3FromLesson(row.id, lesson.beats, keyed) : null;
      if (living && round3 && JSON.stringify(round3.scene) === JSON.stringify(living.scene)) continue;
      if (living) fresh.push({ row, scene: living.scene, after: living.after.length });
    }
  }

  it('agrees with every newly served scene it can read, and with the keyed answer where the scene ends the lesson', () => {
    let covered = 0;
    const unread: string[] = [];
    const disagree: string[] = [];
    for (const { row, scene, after } of fresh) {
      const want = expectedFrom(scene.kind, row.questionText);
      if (!want) { unread.push(row.id); continue; }
      covered++;
      const got = (scene.result.value as Q).n / (scene.result.value as Q).d;
      if (!want.some((w) => Math.abs(w - got) < 1e-9)) disagree.push(`${row.id}: scene says ${got}, the question text gives ${want.join(' or ')}`);
      if (after === 0) {
        const keyed = keyedValue(row.options.find((o) => o.id === row.correctAnswer)?.text ?? '');
        if (keyed === null || Math.abs(keyed - got) > 1e-9) disagree.push(`${row.id}: keyed ${keyed}, scene ${got}`);
      }
    }
    expect(disagree).toEqual([]);
    // eslint-disable-next-line no-console
    console.log(`independent check: ${covered} of ${fresh.length} newly served scenes read from their question text; not read: ${unread.join(', ') || 'none'}`);
    expect(fresh.length).toBeGreaterThanOrEqual(40);
    expect(covered).toBeGreaterThanOrEqual(Math.ceil(fresh.length * 0.75));
  });
});
