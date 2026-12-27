/**
 * The place-value board's truth rules. A scene is shown only when this finds
 * nothing wrong. All arithmetic is exact (./num.ts): no floating point.
 *
 *  1. Cells match rows: each row's digits, read by column, are its value.
 *  2. Every claim is exact: a place value is digit × the column's worth, a face value
 *     is the digit, a sum, difference or product is right, a slide of k columns is
 *     × 10^k with every digit moving exactly k places (zeros only as placeholders).
 *  3. Carries are honest: a column total s writes s mod 10 and carries floor(s / 10)
 *     to the very next column, and a carry appears only then.
 *  4. Borrows are honest: the lender goes down by 1, zeros passed on end at 9, the
 *     receiver goes up by 10, only where the top digit is smaller; the top row's value
 *     is unchanged (the badge says so, and is checked).
 *  5. The check closes: the opposite operation rebuilds a number from the start.
 *  6. The answer is the row the scene rings, and the scene ends on a tick.
 *  7. The usual rules: every reference points at something that exists and is on the
 *     board by then; every cell is shown exactly once; at most two turns, each with one
 *     answer; no forbidden words; every number spoken is on the board (or is a small
 *     column total); it fits a phone.
 *
 * Client-safe: no server imports.
 */

import {
  add, cmp, decStr, eq, formatDec, fromInt, mul, parseDec, readDigits, shift, spokenNumbers, sub,
  HIGHEST_PLACE, LOWEST_PLACE, type Dec,
} from './num';
import { MAX_ASKS, MAX_COLUMNS } from './build';
import type { PlaceCell, PlaceFact, PlaceFrame, PlaceMark, PlaceRow, PlaceScene } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|fails|error|errors)\b/i;
/** Most rows a scene may lay out (the board scrolls, but stays readable). */
const MAX_ROWS = 12;
const MAX_FRAMES = 45;

interface Ctx {
  rows: Map<string, PlaceRow>;
  cells: Map<string, PlaceCell>;
  rowOfCell: Map<string, string>;
  /** Every mark, in the order written. */
  marks: PlaceMark[];
  /** Flights into each cell. */
  flights: Map<string, string[]>;
  strikes: Set<string>;
}

function val(row: PlaceRow): Dec | null {
  return parseDec(row.value);
}

function framesOf(scene: PlaceScene): PlaceFrame[] {
  return scene.lines.flatMap((l) => l.frames);
}

export function placeProblems(scene: PlaceScene): string[] {
  const out: string[] = [];
  const bad = (s: string) => out.push(s);
  if (scene.board !== 'place') bad('not a place-value scene');
  const { high, low } = scene.columns;
  if (high > HIGHEST_PLACE || low < LOWEST_PLACE || high < low) bad('columns out of range');
  if (high - low + 1 > MAX_COLUMNS) bad('too many columns for a phone');
  if (scene.rows.length > MAX_ROWS) bad('too many rows');

  // ── Rows and cells ──
  const ctx: Ctx = { rows: new Map(), cells: new Map(), rowOfCell: new Map(), marks: [], flights: new Map(), strikes: new Set() };
  for (const r of scene.rows) {
    if (ctx.rows.has(r.id)) bad(`row ${r.id} used twice`);
    if (r.id.includes('.') || r.id.includes(':')) bad(`row id ${r.id} has a dot or colon`);
    ctx.rows.set(r.id, r);
    const v = val(r);
    if (!v) { bad(`row ${r.id} value "${r.value}" is not a number`); continue; }
    if (decStr(v) !== r.value) bad(`row ${r.id} value "${r.value}" is not written canonically`);
    if (r.cells.length === 0) bad(`row ${r.id} has no digits`);
    const places = new Set<number>();
    for (const c of r.cells) {
      if (c.id !== r.id + '.' + c.place) bad(`cell ${c.id} is misnamed`);
      if (ctx.cells.has(c.id)) bad(`cell ${c.id} used twice`);
      ctx.cells.set(c.id, c);
      ctx.rowOfCell.set(c.id, r.id);
      if (!Number.isInteger(c.digit) || c.digit < 0 || c.digit > 9) bad(`cell ${c.id} digit ${c.digit} is not a digit`);
      if (places.has(c.place)) bad(`row ${r.id} has two digits in one column`);
      places.add(c.place);
      if (c.place > high || c.place < low) bad(`cell ${c.id} is outside the chart`);
    }
    if (r.cells.length > 0 && !eq(readDigits(r.cells), v)) bad(`row ${r.id}: digits read ${decStr(readDigits(r.cells))}, not ${r.value}`);
    const top = r.cells.reduce((a, c) => (c.place > a.place ? c : a), r.cells[0]);
    if (top && top.digit === 0 && top.place > 0) bad(`row ${r.id} starts with a 0`);
    const hasPoint = r.cells.some((c) => c.place < 0);
    if (hasPoint && !r.cells.some((c) => c.place === 0)) bad(`row ${r.id} has no ones digit before the point`);
  }

  // ── Frames, in order ──
  const frames = framesOf(scene);
  if (frames.length === 0) bad('no frames');
  if (frames.length > MAX_FRAMES) bad('too many frames');
  const shown = new Set<string>();
  const markIds = new Set<string>();
  const ringed: string[] = [];
  const ticked: string[] = [];
  let asks = 0;
  frames.forEach((f, i) => {
    const where = `frame ${i}`;
    if (!f.say || !f.say.trim()) bad(`${where} says nothing`);
    const before = new Set(shown);
    const marksBefore = new Set(markIds);
    const now: string[] = [];
    for (const id of f.show ?? []) {
      const row = ctx.rows.get(id);
      const keys = row ? row.cells.map((c) => c.id) : [id];
      for (const k of keys) {
        if (k.startsWith('op:')) {
          const r = ctx.rows.get(k.slice(3));
          if (!r || !r.op) bad(`${where} shows a sign on ${k.slice(3)}, which has none`);
        } else if (k.startsWith('rule:')) {
          const r = ctx.rows.get(k.slice(5));
          if (!r || !r.rule) bad(`${where} shows a line on ${k.slice(5)}, which has none`);
        } else if (!ctx.cells.has(k)) {
          bad(`${where} shows ${k}, which does not exist`);
        }
        if (shown.has(k)) bad(`${where} shows ${k} a second time`);
        shown.add(k);
        now.push(k);
      }
    }
    for (const [to, sources] of Object.entries(f.from ?? {})) {
      if (!now.includes(to)) bad(`${where}: ${to} flies in but is not shown now`);
      for (const s of sources) {
        if (s.startsWith('mark:')) {
          if (!marksBefore.has(s.slice(5))) bad(`${where}: ${to} flies from ${s}, not written yet`);
        } else if (!ctx.cells.has(s) || !before.has(s)) bad(`${where}: ${to} flies from ${s}, not on the board yet`);
      }
      ctx.flights.set(to, sources);
    }
    for (const mk of f.marks ?? []) {
      if (markIds.has(mk.id)) bad(`mark ${mk.id} used twice`);
      markIds.add(mk.id);
      ctx.marks.push(mk);
      const row = ctx.rows.get(mk.row);
      if (!row) bad(`${where}: mark ${mk.id} on missing row ${mk.row}`);
      else if (!row.cells.some((c) => shown.has(c.id))) bad(`${where}: mark ${mk.id} on a row not shown yet`);
      if (mk.place > high || mk.place < low) bad(`${where}: mark ${mk.id} outside the chart`);
      if (!/^\d{1,2}$/.test(mk.text)) bad(`${where}: mark ${mk.id} text "${mk.text}"`);
    }
    for (const s of f.strike ?? []) {
      if (!ctx.cells.has(s) || !shown.has(s)) bad(`${where}: crosses out ${s}, not on the board`);
      if (ctx.strikes.has(s)) bad(`${where}: crosses out ${s} twice`);
      ctx.strikes.add(s);
    }
    for (const p of f.light?.places ?? []) if (p > high || p < low) bad(`${where}: lights a column outside the chart`);
    for (const c of f.light?.cells ?? []) if (!ctx.cells.has(c)) bad(`${where}: lights missing cell ${c}`);
    for (const p of f.worth ?? []) if (p > high || p < low) bad(`${where}: turns a header outside the chart`);
    if (f.zoom) {
      if (f.zoom.high > high || f.zoom.high - 1 < low) bad(`${where}: close-up outside the chart`);
      if (!(f.marks ?? []).length) bad(`${where}: close-up with no regroup`);
    }
    if (f.badge) {
      const row = ctx.rows.get(f.badge.row);
      if (!row) bad(`${where}: badge on missing row`);
      else {
        const v = val(row) as Dec;
        if (f.badge.text !== `still ${formatDec(v)}`) bad(`${where}: badge says "${f.badge.text}"`);
        const held = heldValue(row, ctx.marks);
        if (!eq(held, v)) bad(`${where}: after regrouping, ${row.id} holds ${decStr(held)}, not ${row.value}`);
      }
    }
    if (f.expand) {
      const row = ctx.rows.get(f.expand.row);
      if (!row) bad(`${where}: expanded form of a missing row`);
      else {
        const parts = f.expand.parts.map(parseDec);
        if (parts.some((p) => !p) || parts.length < 2) bad(`${where}: expanded form parts are not numbers`);
        else {
          const total = (parts as Dec[]).reduce((t, p) => add(t, p), fromInt(0));
          if (!eq(total, val(row) as Dec)) bad(`${where}: parts add to ${decStr(total)}, not ${row.value}`);
        }
        if (f.expand.lit !== undefined && (f.expand.lit < 0 || f.expand.lit >= f.expand.parts.length)) bad(`${where}: rings a missing part`);
      }
    }
    if (f.ring) {
      const row = ctx.rows.get(f.ring);
      if (!row || !row.cells.every((c) => shown.has(c.id))) bad(`${where}: rings ${f.ring}, not fully on the board`);
      ringed.push(f.ring);
    }
    if (f.tick) {
      const row = ctx.rows.get(f.tick);
      if (!row || !row.cells.every((c) => shown.has(c.id))) bad(`${where}: ticks ${f.tick}, not fully on the board`);
      ticked.push(f.tick);
    }
    if (f.ask) {
      asks += 1;
      const a = f.ask;
      if (i === 0) bad('the first frame cannot ask (there is no beat before it)');
      if (a.choices.length < 2 || a.choices.length > 4) bad(`${where}: ask has ${a.choices.length} choices`);
      if (new Set(a.choices).size !== a.choices.length) bad(`${where}: ask repeats a choice`);
      if (!Number.isInteger(a.answer) || a.answer < 0 || a.answer >= a.choices.length) bad(`${where}: ask answer out of range`);
      if (!a.prompt.trim() || !a.ifNot.trim()) bad(`${where}: ask needs a prompt and an ifNot`);
      for (const [k, miss] of Object.entries(a.miss ?? {})) {
        const n = Number(k);
        if (n === a.answer || n < 0 || n >= a.choices.length) bad(`${where}: a miss for the answer or a missing choice`);
        if (!ctx.rows.has(miss.row)) bad(`${where}: miss on a missing row`);
        out.push(...missTextProblems(miss.text).map((p) => `${where}: ${p}`));
      }
    }
  });
  if (asks > MAX_ASKS) bad(`${asks} asks (at most ${MAX_ASKS})`);
  for (const r of scene.rows) {
    for (const c of r.cells) if (!shown.has(c.id)) bad(`cell ${c.id} is never shown`);
    if (r.op && !shown.has('op:' + r.id)) bad(`the sign on ${r.id} is never shown`);
    if (r.rule && !shown.has('rule:' + r.id)) bad(`the line on ${r.id} is never shown`);
  }

  // ── Facts ──
  for (const fact of scene.facts) out.push(...factProblems(fact, ctx, scene));

  // ── The answer ──
  const ans = ctx.rows.get(scene.answer.row);
  if (!ans) bad('the answer row is missing');
  else if (ans.value !== scene.answer.value) bad('the answer value does not match its row');
  if (scene.ends === 'answer') {
    if (!ringed.includes(scene.answer.row)) bad('the answer is never ringed');
    if (ringed.length !== 1) bad('exactly one ring');
    if (ticked.length !== 1) bad('the scene must end on one ticked check');
    const lastFrame = frames[frames.length - 1];
    if (!lastFrame || !lastFrame.tick) bad('the last frame must tick the check');
    // The tick must close a check: a 'same' or 'sumOf' fact, or the expanded form of the ticked row.
    const t = ticked[0];
    const closes = scene.facts.some((f) => (f.kind === 'same' && (f.a === t || f.b === t)) || (f.kind === 'sumOf' && f.row === t))
      || frames.some((f) => f.expand && f.expand.row === t);
    if (t && !closes) bad('the tick does not close a check');
  } else {
    if (ringed.length > 0 || ticked.length > 0) bad('a scene that hands back neither rings nor ticks');
  }

  // ── Words and numbers ──
  const known = knownNumbers(scene);
  frames.forEach((f, i) => {
    const texts = [f.say];
    if (f.ask) texts.push(f.ask.prompt, f.ask.ifNot, ...f.ask.choices);
    for (const t of texts) {
      if (FORBIDDEN.test(t)) bad(`frame ${i}: forbidden word in "${t}"`);
      for (const n of spokenNumbers(t)) {
        const small = n.s === 0 && n.n < BigInt(100);
        if (!small && !known.has(decStr(n))) bad(`frame ${i}: says ${decStr(n)}, which is not on the board`);
      }
    }
    for (const m of Object.values(f.ask?.miss ?? {})) if (FORBIDDEN.test(m.text)) bad(`frame ${i}: forbidden word in a miss`);
  });
  return out;
}

/** The value a row holds once its newest marks replace the crossed-out digits. */
function heldValue(row: PlaceRow, marks: PlaceMark[]): Dec {
  const latest = new Map<number, number>();
  for (const m of marks) if (m.row === row.id && m.kind === 'borrow') latest.set(m.place, Number(m.text));
  let total = fromInt(0);
  const places = new Set<number>(row.cells.map((c) => c.place));
  Array.from(latest.keys()).forEach((p) => places.add(p));
  Array.from(places).forEach((p) => {
    const d = latest.has(p) ? (latest.get(p) as number) : row.cells.find((c) => c.place === p)?.digit ?? 0;
    total = add(total, shift(fromInt(d), p));
  });
  return total;
}

function digitAt(row: PlaceRow, p: number): number {
  return row.cells.find((c) => c.place === p)?.digit ?? 0;
}
function lowOf(row: PlaceRow): number {
  return Math.min(...row.cells.map((c) => c.place));
}
function highOf(row: PlaceRow): number {
  return Math.max(...row.cells.map((c) => c.place));
}

function marksOn(ctx: Ctx, row: string, kind: PlaceMark['kind']): PlaceMark[] {
  return ctx.marks.filter((m) => m.row === row && m.kind === kind);
}

/** Carries of a column addition or a short multiplication: place → carry. */
function expectedCarries(columnTotal: (p: number) => number, low: number, high: number): Map<number, number> {
  const out = new Map<number, number>();
  let carry = 0;
  for (let p = low; p <= high; p++) {
    const s = columnTotal(p) + carry;
    carry = Math.floor(s / 10);
    if (carry > 0) out.set(p + 1, carry);
  }
  return out;
}

function sameCarries(ctx: Ctx, top: string, expected: Map<number, number>): string[] {
  const got = marksOn(ctx, top, 'carry');
  const out: string[] = [];
  const seen = new Set<number>();
  for (const m of got) {
    if (seen.has(m.place)) out.push(`two carries over one column on ${top}`);
    seen.add(m.place);
    if (expected.get(m.place) !== Number(m.text)) out.push(`carry ${m.text} over place ${m.place} on ${top} is not what the column makes`);
  }
  Array.from(expected.keys()).forEach((p) => {
    if (!seen.has(p)) out.push(`the carry over place ${p} on ${top} is missing`);
  });
  return out;
}

function factProblems(fact: PlaceFact, ctx: Ctx, scene: PlaceScene): string[] {
  const out: string[] = [];
  const row = (id: string): PlaceRow | undefined => {
    const r = ctx.rows.get(id);
    if (!r) out.push(`${fact.kind}: missing row ${id}`);
    return r;
  };
  switch (fact.kind) {
    case 'value':
    case 'face': {
      const cell = ctx.cells.get(fact.cell);
      const r = row(fact.row);
      if (!cell) { out.push(`${fact.kind}: missing cell ${fact.cell}`); break; }
      if (!r) break;
      const want = fact.kind === 'value' ? shift(fromInt(cell.digit), cell.place) : fromInt(cell.digit);
      if (!eq(val(r) as Dec, want)) out.push(`${fact.kind} of ${fact.cell} is ${decStr(want)}, not ${r.value}`);
      if (cell.digit === 0) out.push(`${fact.kind} of a 0`);
      break;
    }
    case 'sum': {
      const rows = fact.rows.map(row);
      const res = row(fact.result);
      if (rows.some((r) => !r) || !res) break;
      const rs = rows as PlaceRow[];
      const total = rs.reduce((t, r) => add(t, val(r) as Dec), fromInt(0));
      if (!eq(total, val(res) as Dec)) out.push(`sum: ${rs.map((r) => r.value).join(' + ')} is ${decStr(total)}, not ${res.value}`);
      if (rs.length < 2 || rs.length > 4) out.push('sum: two to four numbers');
      if (!fact.rows.includes(fact.top) || fact.rows[0] !== fact.top) out.push('sum: carries go on the top number');
      const lo = Math.min(...rs.map(lowOf));
      const hi = Math.max(...rs.map(highOf));
      if (rs.some((r) => lowOf(r) !== lo) || lowOf(res) !== lo) out.push('sum: numbers are not lined up on the point');
      out.push(...sameCarries(ctx, fact.top, expectedCarries((p) => rs.reduce((s, r) => s + digitAt(r, p), 0), lo, hi)));
      break;
    }
    case 'difference': {
      const a = row(fact.a);
      const b = row(fact.b);
      const res = row(fact.result);
      if (!a || !b || !res) break;
      const d = sub(val(a) as Dec, val(b) as Dec);
      if (!d) { out.push(`difference: ${a.value} − ${b.value} is negative`); break; }
      if (!eq(d, val(res) as Dec)) out.push(`difference: ${a.value} − ${b.value} is ${decStr(d)}, not ${res.value}`);
      if (lowOf(a) !== lowOf(b) || lowOf(res) !== lowOf(a)) out.push('difference: numbers are not lined up on the point');
      // Replay the borrows; the newest mark at each place must be what the column ends with.
      const top = new Map<number, number>();
      a.cells.forEach((c) => top.set(c.place, c.digit));
      const changed = new Set<number>();
      const hi = highOf(a);
      for (let p = lowOf(a); p <= hi; p++) {
        const bd = digitAt(b, p);
        const t = top.get(p) ?? 0;
        if (t >= bd) continue;
        let q = p + 1;
        while (q <= hi && (top.get(q) ?? 0) === 0) q++;
        if (q > hi) { out.push('difference: nothing to borrow from'); break; }
        top.set(q, (top.get(q) as number) - 1);
        for (let r = p + 1; r < q; r++) top.set(r, 9);
        top.set(p, t + 10);
        for (let r = p; r <= q; r++) changed.add(r);
      }
      const latest = new Map<number, number>();
      for (const m of marksOn(ctx, a.id, 'borrow')) latest.set(m.place, Number(m.text));
      Array.from(changed).forEach((p) => {
        if (latest.get(p) !== top.get(p)) out.push(`difference: over place ${p}, ${a.id} should end at ${top.get(p)}, the mark says ${latest.get(p)}`);
        const cell = a.cells.find((c) => c.place === p);
        if (cell && !ctx.strikes.has(cell.id)) out.push(`difference: ${cell.id} lent or received but is not crossed out`);
      });
      Array.from(latest.keys()).forEach((p) => {
        if (!changed.has(p)) out.push(`difference: a borrow mark over place ${p}, where nothing was borrowed`);
      });
      for (const c of a.cells) if (ctx.strikes.has(c.id) && !changed.has(c.place)) out.push(`difference: ${c.id} crossed out for nothing`);
      if (marksOn(ctx, a.id, 'carry').length) out.push('difference: a carry on the top number');
      break;
    }
    case 'product': {
      const a = row(fact.a);
      const b = row(fact.b);
      const res = row(fact.result);
      if (!a || !b || !res) break;
      const bv = val(b) as Dec;
      if (b.cells.length !== 1 || bv.s !== 0 || bv.n < BigInt(2) || bv.n > BigInt(9)) out.push('product: multiply by one digit from 2 to 9');
      if ((val(a) as Dec).s !== 0) out.push('product: whole numbers only');
      const p = mul(val(a) as Dec, bv);
      if (!eq(p, val(res) as Dec)) out.push(`product: ${a.value} × ${b.value} is ${decStr(p)}, not ${res.value}`);
      const d = Number(bv.n);
      out.push(...sameCarries(ctx, a.id, expectedCarries((q) => d * digitAt(a, q), lowOf(a), highOf(a))));
      break;
    }
    case 'slide': {
      const from = row(fact.from);
      const to = row(fact.to);
      if (!from || !to) break;
      if (fact.by === 0) out.push('slide: by 0');
      const want = shift(val(from) as Dec, fact.by);
      if (!eq(want, val(to) as Dec)) out.push(`slide: ${from.value} moved ${fact.by} places is ${decStr(want)}, not ${to.value}`);
      const moved = new Set<string>();
      const flownPlaces: number[] = [];
      for (const c of to.cells) {
        const src = ctx.flights.get(c.id);
        if (src && src.length > 0) {
          const s = src.length === 1 ? ctx.cells.get(src[0]) : undefined;
          if (!s || ctx.rowOfCell.get(src[0]) !== from.id) { out.push(`slide: ${c.id} flies from somewhere else`); continue; }
          if (s.digit !== c.digit || s.place + fact.by !== c.place) out.push(`slide: ${s.id} → ${c.id} is not a move of exactly ${fact.by} places`);
          moved.add(s.id);
          flownPlaces.push(c.place);
        }
      }
      for (const c of to.cells) {
        if (ctx.flights.get(c.id)?.length) continue;
        if (c.digit !== 0) { out.push(`slide: ${c.id} is a new digit, not a placeholder 0`); continue; }
        // Between the point and the digits: after them on the left, before them on the
        // right, or the 0 in the ones of a number less than 1.
        const ok = c.place > 0
          ? flownPlaces.every((p) => p > c.place)
          : c.place === 0
            ? flownPlaces.every((p) => p > 0) || flownPlaces.every((p) => p < 0)
            : flownPlaces.every((p) => p < c.place);
        if (!ok) out.push(`slide: placeholder 0 at ${c.id} is not between the digits and the point`);
      }
      for (const s of from.cells) {
        if (moved.has(s.id)) continue;
        const land = s.place + fact.by;
        const dropped = s.digit === 0 && !to.cells.some((c) => c.place === land);
        if (!dropped) out.push(`slide: the ${s.digit} at ${s.id} does not move`);
      }
      break;
    }
    case 'same': {
      const a = row(fact.a);
      const b = row(fact.b);
      if (a && b && !eq(val(a) as Dec, val(b) as Dec)) out.push(`check: ${a.value} is not ${b.value}`);
      break;
    }
    case 'sumOf': {
      const rows = fact.rows.map(row);
      const r = row(fact.row);
      if (rows.some((x) => !x) || !r) break;
      const total = (rows as PlaceRow[]).reduce((t, x) => add(t, val(x) as Dec), fromInt(0));
      if (!eq(total, val(r) as Dec)) out.push(`check: the others make ${decStr(total)}, not ${r.value}`);
      break;
    }
  }
  void scene;
  return out;
}

/** "4 + 5 = 9, not 1", "3.25 ÷ 100 = 0.0325, smaller": every sum true, every "not" really different. */
export function missTextProblems(text: string): string[] {
  const out: string[] = [];
  const N = String.raw`\d+(?:,\d+)*(?:\.\d+)?`;
  const re = new RegExp(`(${N}) ([+−×÷]) (${N}) = (${N})(?:, (not (${N})|smaller|bigger))?`, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const a = parseDec(m[1]);
    const b = parseDec(m[3]);
    const c = parseDec(m[4]);
    if (!a || !b || !c) { out.push(`miss "${text}" has a bad number`); continue; }
    let got: Dec | null = null;
    if (m[2] === '+') got = add(a, b);
    else if (m[2] === '−') got = sub(a, b);
    else if (m[2] === '×') got = mul(a, b);
    else {
      // ÷ only by a power of ten.
      const k = /^10*$/.test(decStr(b)) ? decStr(b).length - 1 : -1;
      got = k >= 0 ? shift(a, -k) : null;
    }
    if (!got || !eq(got, c)) out.push(`miss "${text}" is not true`);
    if (m[6] !== undefined) {
      const d = parseDec(m[6]);
      if (!d || eq(d, c)) out.push(`miss "${text}" says "not" of the same number`);
    }
    if (m[5] === 'smaller' && cmp(c, a) >= 0) out.push(`miss "${text}" is not smaller`);
    if (m[5] === 'bigger' && cmp(c, a) <= 0) out.push(`miss "${text}" is not bigger`);
  }
  return out;
}

/** Numbers the board shows: row values, marks, worths, expanded-form parts, and what miss notes say. */
function knownNumbers(scene: PlaceScene): Set<string> {
  const known = new Set<string>();
  const addText = (t: string) => {
    const d = parseDec(t);
    if (d) known.add(decStr(d));
  };
  for (const r of scene.rows) {
    known.add(r.value);
    // What each digit is worth: the chart shows it by its column.
    for (const c of r.cells) known.add(decStr(shift(fromInt(c.digit), c.place)));
  }
  for (let p = scene.columns.low - 1; p <= scene.columns.high + 1; p++) known.add(decStr(shift(fromInt(1), p)));
  for (const f of framesOf(scene)) {
    for (const m of f.marks ?? []) addText(m.text);
    for (const p of f.expand?.parts ?? []) addText(p);
    for (const miss of Object.values(f.ask?.miss ?? {})) for (const n of spokenNumbers(miss.text)) known.add(decStr(n));
  }
  return known;
}
