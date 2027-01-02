import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';
import scripts from '@/data/teach/scripts.json';
import type { TeachBeat } from '@/lib/teach/types';
import { writesOf } from '@/lib/living/lessonParts';
import { placeFromLesson, PLACE_NODES } from '@/lib/living/place/fromLesson';
import { placeProblems } from '@/lib/living/place/checks';
import type { PlaceFact, PlaceFrame, PlaceRow, PlaceScene } from '@/lib/living/place/types';

/**
 * The "place digits" extension of the place-value board (29 Dec 2026): short division
 * and its tables, digit sums among options, the place value of a 0, arranging digits,
 * the smallest or greatest n-digit number, the greatest or smallest of some options.
 *
 *  1. Every lesson the board makes now that it did not make before passes the board's
 *     own checks and ends on the keyed answer (or hands back at a value its lesson writes).
 *  2. An independent check, written here with its own arithmetic (no code shared with the
 *     board), agrees with every number in those scenes and with the keyed answer.
 *  3. Each new truth rule bites: a scene broken in just that way is refused.
 */

interface BankRow {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const LESSONS = scripts as unknown as Record<string, { beats: TeachBeat[] }>;
const BEFORE = JSON.parse(readFileSync(path.join(process.cwd(), 'src', 'lib', '__tests__', 'fixtures', 'place-lessons-before.json'), 'utf8')) as Record<string, string>;

function keyed(row: BankRow): string {
  const opt = row.options.find((o) => o.id === row.correctAnswer) ?? row.options['ABCD'.indexOf(row.correctAnswer)];
  return opt ? opt.text : '';
}

function chapter(node: string): BankRow[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade5', node + '.json'), 'utf8')) as BankRow[];
}

interface Made { id: string; node: string; keyed: string; beats: TeachBeat[]; scene: PlaceScene; after: number }

/** Lessons made now for questions that had none before the extension. */
function newLessons(): Made[] {
  const out: Made[] = [];
  for (const node of Array.from(PLACE_NODES)) {
    for (const row of chapter(node)) {
      const lesson = LESSONS[row.id];
      if (!lesson || BEFORE[row.id]) continue;
      const living = placeFromLesson(row.id, lesson.beats, keyed(row));
      if (living) out.push({ id: row.id, node, keyed: keyed(row), beats: lesson.beats, scene: living.scene, after: living.after.length });
    }
  }
  return out;
}

vi.setConfig({ testTimeout: 60_000 });

// ── The independent check: its own exact arithmetic (scaled BigInt), nothing from the board ──

const SCALE_PLACES = 8;
const TEN = BigInt(10);
const ZERO = BigInt(0);
const ONE = BigInt(1);
function pow10(n: number): bigint {
  let v = ONE;
  for (let i = 0; i < n; i++) v *= TEN;
  return v;
}
const SCALE = pow10(SCALE_PLACES);

/** A row's number from its cells (digit × 10^place), times SCALE. */
function rowNum(r: PlaceRow): bigint {
  let v = ZERO;
  for (const c of r.cells) v += BigInt(c.digit) * pow10(c.place + SCALE_PLACES);
  return v;
}

/** "8,057", "4.5", "99,90,000", "₹63" → times SCALE; null for anything else. */
function textNum(text: string): bigint | null {
  const t = text.replace(/[,\s]/g, '').replace(/^₹/, '');
  const m = /^(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m || (m[2] ?? '').length > SCALE_PLACES) return null;
  const frac = (m[2] ?? '').padEnd(SCALE_PLACES, '0');
  return BigInt(m[1]) * SCALE + BigInt(frac || '0');
}

function digitSum(r: PlaceRow): number {
  return r.cells.reduce((s, c) => s + c.digit, 0);
}

/** All orders of some digits, as numbers (no leading 0 unless a single digit). */
function arrangements(digits: number[]): number[] {
  const out: number[] = [];
  const go = (left: number[], acc: number[]) => {
    if (left.length === 0) {
      if (acc.length > 1 && acc[0] === 0) return;
      out.push(Number(acc.join('')));
      return;
    }
    left.forEach((d, i) => go(left.slice(0, i).concat(left.slice(i + 1)), acc.concat(d)));
  };
  go(digits, []);
  return out;
}

/** Problems the independent check finds with one scene (empty when it agrees). */
function independentProblems(m: Made): string[] {
  const s = m.scene;
  const rows = new Map(s.rows.map((r) => [r.id, r]));
  const R = (id: string): PlaceRow => {
    const r = rows.get(id);
    if (!r) throw new Error(`${m.id}: no row ${id}`);
    return r;
  };
  const bad: string[] = [];
  // Every row's value is what its cells say.
  for (const r of s.rows) if (textNum(r.value) !== rowNum(r)) bad.push(`${r.id}: value ${r.value} is not its cells`);
  const facts: PlaceFact[] = s.facts;
  for (const f of facts) {
    switch (f.kind) {
      case 'quotient': {
        const a = rowNum(R(f.a)), b = rowNum(R(f.b)), q = rowNum(R(f.result));
        if (q * b !== a * SCALE) bad.push(`quotient ${R(f.a).value} ÷ ${R(f.b).value} ≠ ${R(f.result).value}`);
        if (b % SCALE !== ZERO || b / SCALE < BigInt(2) || b / SCALE > BigInt(12)) bad.push('divisor not 2 to 12');
        break;
      }
      case 'product':
      case 'decProduct': {
        const a = rowNum(R(f.a)), b = rowNum(R(f.b)), p = rowNum(R(f.result));
        if (a * b !== p * SCALE) bad.push(`product ${R(f.a).value} × ${R(f.b).value} ≠ ${R(f.result).value}`);
        break;
      }
      case 'difference': {
        if (rowNum(R(f.a)) - rowNum(R(f.b)) !== rowNum(R(f.result))) bad.push('difference');
        break;
      }
      case 'sum': {
        // Column addition (the board's first shape; new lessons with it came with G5C, Jan 2027).
        const total = f.rows.reduce((acc, id) => acc + rowNum(R(id)), ZERO);
        if (f.rows.length < 2 || total !== rowNum(R(f.result))) bad.push(`sum ${f.rows.map((id) => R(id).value).join(' + ')} ≠ ${R(f.result).value}`);
        break;
      }
      case 'slide': {
        const from = rowNum(R(f.from)), to = rowNum(R(f.to));
        const ok = f.by >= 0 ? from * pow10(f.by) === to : to * pow10(-f.by) === from;
        if (!ok) bad.push(`slide ${R(f.from).value} by ${f.by} ≠ ${R(f.to).value}`);
        break;
      }
      case 'same': {
        if (rowNum(R(f.a)) !== rowNum(R(f.b))) bad.push('same');
        break;
      }
      case 'value': {
        const [rowId] = f.cell.split('.');
        const cell = R(rowId).cells.find((c) => `${rowId}.${c.place}` === f.cell);
        if (!cell || rowNum(R(f.row)) !== BigInt(cell.digit) * pow10(cell.place + SCALE_PLACES)) bad.push('value');
        break;
      }
      case 'zero': {
        const [rowId] = f.cell.split('.');
        const cell = R(rowId).cells.find((c) => `${rowId}.${c.place}` === f.cell);
        if (!cell || cell.digit !== 0 || rowNum(R(f.row)) !== ZERO) bad.push('zero');
        break;
      }
      case 'pick': {
        const target = Number(f.target);
        const hits = f.rows.filter((id) => digitSum(R(id)) === target);
        if (hits.length !== 1 || hits[0] !== f.answer) bad.push(`pick: ${hits.join(',')} add up to ${target}`);
        break;
      }
      case 'recount': {
        if (String(digitSum(R(f.row))) !== f.total) bad.push('recount');
        break;
      }
      case 'arrange': {
        const tray = s.tray ?? [];
        const all = arrangements(tray).filter((n) => !f.parity || (n % 2 === 0) === (f.parity === 'even'));
        const want = f.goal === 'smallest' ? Math.min(...all) : Math.max(...all);
        if (rowNum(R(f.row)) !== BigInt(want) * SCALE) bad.push(`arrange: want ${want}`);
        break;
      }
      case 'extreme': {
        const want = f.goal === 'smallest' ? pow10(f.digits - 1) : pow10(f.digits) - ONE;
        if (rowNum(R(f.row)) !== want * SCALE) bad.push(`extreme: want ${want}`);
        break;
      }
      case 'edge': {
        const ex = facts.find((x) => x.kind === 'extreme' && x.row === f.of);
        const step = ex && ex.kind === 'extreme' && ex.goal === 'smallest' ? -SCALE : SCALE;
        if (rowNum(R(f.of)) + step !== rowNum(R(f.row))) bad.push('edge');
        break;
      }
      case 'most': {
        const vals = f.rows.map((id) => rowNum(R(id)));
        const best = vals.reduce((a, b) => (f.goal === 'greatest' ? (b > a ? b : a) : (b < a ? b : a)));
        if (rowNum(R(f.answer)) !== best || vals.filter((v) => v === best).length !== 1) bad.push('most');
        break;
      }
      case 'ahead': {
        const d = rowNum(R(f.more)) - rowNum(R(f.less));
        if (d !== rowNum(R(f.diff)) || d <= ZERO) bad.push('ahead');
        break;
      }
      default:
        bad.push(`no independent check for a ${f.kind} fact`);
    }
  }
  // The answer.
  const ans = R(s.answer.row);
  if (textNum(s.answer.value) !== rowNum(ans)) bad.push('the answer is not its row');
  // A keyed answer may carry a plain unit ("1.25 hours", "26.9 m", "4.405 kg"; G5C, Jan 2027).
  const k = textNum(m.keyed.replace(/\s+(?:hours?|m|cm|km|kg|g|litres?|ml)$/, ''));
  if (s.ends === 'answer') {
    if (k === null || k !== rowNum(ans)) bad.push(`answer ${s.answer.value} is not the keyed ${m.keyed}`);
  } else {
    // A hand-back stops at a value the lesson itself writes (on a line of its own or after "=").
    const written = writesOf(m.beats).some((w) => {
      const t = /(?:=|^)\s*([\d,.]+)\s*$/.exec(w.text);
      return !!t && textNum(t[1]) === rowNum(ans);
    });
    if (!written) bad.push('hands back at a value the lesson does not write');
  }
  return bad;
}

// ── 1 and 2: every new lesson ──

describe('place digits: every lesson the extension adds', () => {
  const made = newLessons();

  it('adds at least 55 lessons, in the chapters expected', () => {
    const by = (node: string) => made.filter((m) => m.node === node).length;
    console.log(`place digits: ${made.length} new (${Array.from(PLACE_NODES).map((n) => `${n} ${by(n)}`).join(', ')})`);
    expect(made.length).toBeGreaterThanOrEqual(55);
    // 40 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(by('gr5_placevalue')).toBeGreaterThanOrEqual(37);
    expect(by('gr5_operations2')).toBeGreaterThanOrEqual(10);
    expect(by('gr5_decimals')).toBeGreaterThanOrEqual(4);
  });

  it('every one passes the board\'s checks and ends on the keyed answer or hands back', () => {
    for (const m of made) {
      expect(placeProblems(m.scene), m.id).toEqual([]);
      if (m.scene.ends === 'answer') expect(m.after, m.id).toBe(0);
      else expect(m.after, m.id).toBeGreaterThan(0);
    }
  });

  it('the independent check agrees with every number and with the keyed answer', () => {
    for (const m of made) expect(independentProblems(m), m.id).toEqual([]);
  });

  it('the one hand-back (the smallest even number, then its hundreds digit) keys the right digit', () => {
    const fp = made.find((m) => m.id === 'EXT_G5_FP_2023_034');
    expect(fp).toBeDefined();
    if (!fp) return;
    const n = fp.scene.rows.find((r) => r.id === fp.scene.answer.row);
    const hundreds = n?.cells.find((c) => c.place === 2)?.digit;
    expect(String(hundreds)).toBe(fp.keyed.trim());
  });

  it('covers each new shape', () => {
    const has = (kind: PlaceFact['kind']) => made.filter((m) => m.scene.facts.some((f) => f.kind === kind)).length;
    expect(has('pick')).toBeGreaterThanOrEqual(20);
    expect(has('quotient')).toBeGreaterThanOrEqual(10);
    // 4 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(has('zero')).toBeGreaterThanOrEqual(3);
    expect(has('arrange')).toBeGreaterThanOrEqual(6);
    // 2 until 2 Jan 2027: the below-grade questions moved to Grade 4 or retired left (scripts/fixes/g5_below_grade.py).
    expect(has('extreme')).toBeGreaterThanOrEqual(1);
    expect(has('most')).toBeGreaterThanOrEqual(2);
  });
});

// ── 3: each new rule bites ──

const SCENES = new Map<string, PlaceScene>();
for (const node of Array.from(PLACE_NODES)) {
  for (const row of chapter(node)) {
    const lesson = LESSONS[row.id];
    if (!lesson) continue;
    const living = placeFromLesson(row.id, lesson.beats, keyed(row));
    if (living) SCENES.set(row.id, living.scene);
  }
}

function sceneOf(id: string): PlaceScene {
  const s = SCENES.get(id);
  if (!s) throw new Error('no scene for ' + id);
  expect(placeProblems(s), id).toEqual([]);
  return JSON.parse(JSON.stringify(s)) as PlaceScene;
}

function frame(s: PlaceScene, line: number, f: number): PlaceFrame {
  return s.lines[line].frames[f];
}

function row(s: PlaceScene, id: string): PlaceRow {
  const r = s.rows.find((x) => x.id === id);
  if (!r) throw new Error('no row ' + id);
  return r;
}

function setDigit(s: PlaceScene, id: string, place: number, digit: number, value: string) {
  const r = row(s, id);
  const c = r.cells.find((x) => x.place === place);
  if (!c) throw new Error('no cell');
  c.digit = digit;
  r.value = value;
}

function bites(s: PlaceScene, re: RegExp) {
  const p = placeProblems(s);
  expect(p.some((x) => re.test(x)), `${re} in ${JSON.stringify(p)}`).toBe(true);
}

/** A pick: 6516, 5052, 8057, 8296; which has a digit sum of 20? (8057) */
const PICK = 'BOOST_EXT_G5_WS_01_001_05';
/** 96 ÷ 8 = 12, checked by 12 × 8. */
const SHARE = 'G5A_OPERATIONS2_005';
/** 40.5 ÷ 9 = 4.5, checked by 4.5 × 9. */
const DEC_SHARE = 'G5A_DECIMALS_001';
/** 9 × 7 = 63, checked by sharing back. */
const TABLE = 'G5A_OPERATIONS2_002';
/** The place value of the 0 in 29,500. */
const ZERO_Q = 'BOOST_EXT_G5_WS_B3_003_05';
/** The smallest odd number from 3, 0, 4, 8, 7 (30487). */
const ARRANGE = 'IPMTB_grade5_ch02_q015';
/** The smallest 3-digit number (100), checked by 100 − 1 = 99. */
const EXTREME = 'IPMTB_grade5_ch02_q023';
/** The greatest of 3.4, 3.9, 3.1, 3.7 (3.9), checked by 3.9 − 3.7 = 0.2. */
const MOST = 'G5A_DECIMALS_009';

describe('place digits: each new rule refuses a scene broken its way', () => {
  it('a digit sum must be the sum of the row\'s digits', () => {
    const s = sceneOf(PICK);
    frame(s, 1, 0).tally = { row: 'r0', total: '19' };
    bites(s, /add up to 18, not 19/);
  });
  it('a digit sum needs the Sum column, and the Sum column goes only with a pick', () => {
    const s = sceneOf(PICK);
    s.sumColumn = false;
    bites(s, /no Sum column/);
    const t = sceneOf(SHARE);
    t.sumColumn = true;
    bites(t, /Sum column goes with a pick/);
  });
  it('an option is crossed out only after its digit sum is written', () => {
    const s = sceneOf(PICK);
    delete frame(s, 1, 0).tally;
    bites(s, /before its digit sum is written/);
  });
  it('the answer is never crossed out, and every miss is', () => {
    const s = sceneOf(PICK);
    frame(s, 3, 1).out = ['r2'];
    bites(s, /answer is crossed out/);
    const t = sceneOf(PICK);
    delete frame(t, 1, 1).out;
    bites(t, /r0 misses but is never crossed out/);
  });
  it('an option is crossed out once, and only an option', () => {
    const s = sceneOf(PICK);
    frame(s, 2, 1).out = ['r1', 'r0'];
    bites(s, /crosses out r0 twice/);
    const t = sceneOf(PICK);
    row(t, 'r0').role = 'number';
    bites(t, /not an option/);
  });
  it('the pick is the one option with the target digit sum', () => {
    const s = sceneOf(PICK);
    const f = s.facts.find((x) => x.kind === 'pick');
    if (f && f.kind === 'pick') f.target = '18';
    bites(s, /r2 is not the option with a digit sum of 18/);
  });
  it('the check adds the answer\'s digits again, honestly', () => {
    const s = sceneOf(PICK);
    const f = s.facts.find((x) => x.kind === 'recount');
    if (f && f.kind === 'recount') f.total = '21';
    bites(s, /recount: the digits of 8057 add up to 20, not 21/);
    const t = sceneOf(PICK);
    delete frame(t, 6, 0).light;
    bites(t, /never added again/);
  });

  it('a share writes the right digit in each place', () => {
    const s = sceneOf(SHARE);
    setDigit(s, 'r2', 0, 3, '13');
    setDigit(s, 'r3', 0, 3, '13');
    bites(s, /quotient: 8 × 13 is not 96|the ones digit should be 2/);
  });
  it('what is left over is written exactly, over the next place, on the number shared', () => {
    const s = sceneOf(SHARE);
    const mk = frame(s, 1, 0).marks?.[0];
    if (mk) mk.text = '2';
    bites(s, /left-over mark 2 over place 0 is not what the column leaves/);
    const t = sceneOf(SHARE);
    const mt = frame(t, 1, 0).marks?.[0];
    if (mt) mt.row = 'r1';
    bites(t, /left-over mark on r1, which is not being shared/);
    const u = sceneOf(SHARE);
    delete frame(u, 1, 0).marks;
    bites(u, /left over by place 0 is never written/);
  });
  it('each quotient digit comes down from the same place', () => {
    const s = sceneOf(SHARE);
    const fr = frame(s, 1, 0);
    if (fr.from) fr.from['r2.1'] = ['r0.0'];
    bites(s, /r2.1 does not come from the .+ of r0/);
  });
  it('the divisor carries a ÷, and a ÷ always shares', () => {
    const s = sceneOf(SHARE);
    delete row(s, 'r1').op;
    bites(s, /the divisor has no ÷/);
    const t = sceneOf(SHARE);
    t.facts = t.facts.filter((f) => f.kind !== 'quotient');
    bites(t, /the ÷ on r1 shares nothing/);
  });
  it('a share is by 2 to 12, never by 10', () => {
    const s = sceneOf(TABLE);
    // 63 ÷ 7 = 9 becomes 90 ÷ 10 = 9: true, but a slide, not a share.
    setDigit(s, 'r3', 1, 9, '90');
    setDigit(s, 'r3', 0, 0, '90');
    const r4 = row(s, 'r4');
    r4.cells = [{ id: 'r4.1', place: 1, digit: 1 }, { id: 'r4.0', place: 0, digit: 0 }];
    r4.value = '10';
    bites(s, /share by 2 to 12/);
  });
  it('a decimal times a digit is checked exactly, point lined up', () => {
    const s = sceneOf(DEC_SHARE);
    setDigit(s, 'r5', -1, 6, '40.6');
    bites(s, /decProduct: 4.5 × 9 is 40.5, not 40.6/);
  });

  it('the place value of a 0 is 0, from a 0 in the number', () => {
    const s = sceneOf(ZERO_Q);
    const f = s.facts.find((x) => x.kind === 'zero');
    if (f && f.kind === 'zero') f.cell = 'r0.2';
    bites(s, /zero: r0.2 is a 5, not a 0/);
    const t = sceneOf(ZERO_Q);
    setDigit(t, 'r1', 0, 5, '5');
    bites(t, /the place value of a 0 is 0, not 5/);
  });

  it('an arrangement is the best one, of the parity asked', () => {
    const s = sceneOf(ARRANGE);
    // 30487 → 34087: still odd, still the tray's digits, but not the smallest.
    setDigit(s, 'r0', 3, 4, '34087');
    setDigit(s, 'r0', 2, 0, '34087');
    bites(s, /arrange: the smallest is 30487, not 34087/);
    const t = sceneOf(ARRANGE);
    const f = t.facts.find((x) => x.kind === 'arrange');
    if (f && f.kind === 'arrange') f.parity = 'even';
    bites(t, /arrange: 30487 is not even/);
  });
  it('each tray digit flies once, into a cell holding that digit, and all are used', () => {
    const s = sceneOf(ARRANGE);
    const fr = frame(s, 2, 1);
    if (fr.from) fr.from['r0.3'] = ['tray:0'];
    bites(s, /tray digit 0 is used twice/);
    const t = sceneOf(ARRANGE);
    const ft = frame(t, 2, 1);
    if (ft.from) ft.from['r0.3'] = ['tray:2'];
    if (ft.from) ft.from['r0.2'] = ['tray:1'];
    bites(t, /r0.3 is not the 4 that flies into it/);
    const u = sceneOf(ARRANGE);
    u.tray = [...(u.tray ?? []), 5];
    bites(u, /tray digits are never used|does not use the tray's digits/);
    const v = sceneOf(ARRANGE);
    const fv = frame(v, 2, 1);
    if (fv.from) delete fv.from['r0.1'];
    bites(v, /r0.1 does not come from the tray/);
  });
  it('a tray goes with an arrange, and only with one', () => {
    const s = sceneOf(ARRANGE);
    s.facts = s.facts.filter((f) => f.kind !== 'arrange');
    bites(s, /a tray goes with an arrange/);
  });

  it('the smallest or greatest n-digit number is exact, and its check steps over the edge', () => {
    const s = sceneOf(EXTREME);
    const f = s.facts.find((x) => x.kind === 'extreme');
    if (f && f.kind === 'extreme') f.digits = 4;
    bites(s, /extreme: the smallest 4-digit number is 1000, not 100/);
    const t = sceneOf(EXTREME);
    const e = t.facts.find((x) => x.kind === 'edge');
    if (e && e.kind === 'edge') e.row = 'r1';
    bites(t, /edge: 100 − 1 is not 100/);
  });

  it('the greatest of some options is crossed through column by column', () => {
    const s = sceneOf(MOST);
    const f = s.facts.find((x) => x.kind === 'most');
    if (f && f.kind === 'most') f.goal = 'smallest';
    bites(s, /most: 3.4 is not more than 3.9/);
    const t = sceneOf(MOST);
    // Cross them out at the ones, where every option still has a 3.
    frame(t, 1, 0).out = frame(t, 2, 0).out;
    delete frame(t, 2, 0).out;
    bites(t, /not beaten in place 0/);
    const u = sceneOf(MOST);
    frame(u, 2, 0).out = ['r0', 'r1', 'r2', 'r3'];
    bites(u, /most: the answer is crossed out/);
    const v = sceneOf(MOST);
    frame(v, 2, 0).light = { places: [0, -1] };
    bites(v, /crossed out without one column lit/);
  });
  it('the check of the greatest is a real, positive difference', () => {
    const s = sceneOf(MOST);
    const f = s.facts.find((x) => x.kind === 'ahead');
    if (f && f.kind === 'ahead') { const m = f.more; f.more = f.less; f.less = m; }
    bites(s, /ahead/);
  });
});
