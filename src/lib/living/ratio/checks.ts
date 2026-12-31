/**
 * Truth rules for a ratio-table scene (design A4). Empty means the scene may be shown. They
 * run in the unit tests over every question the board accepts, and again in the registry
 * before a child sees a scene (src/lib/living/registry.ts).
 *
 *   1  one or two tables; 2 or 3 rows; 2 to 4 columns; every cell once, positive and exact
 *   2  a count row holds whole numbers, except in a column below one ("½ minute")
 *   3  direct: bottom ÷ top is the same in every column
 *   4  inverse: top × bottom is the same in every column
 *   5  three rows: answer ÷ (row 1 × row 2) is the same in every column, and each step changes
 *      exactly one input row (the other carries "=" and an equal cell)
 *   6  every arrow's factor is a whole number from 2 to 100000, and from × or ÷ factor = to
 *   7  every arrow has its twin: same sign (direct, three rows) or opposite sign (inverse)
 *   8  a unit chip's facts are fixed facts (units.ts), and its cell is the old amount × the facts
 *   9  every working note works out exactly to what it becomes
 *   10 every ledger line is a true sum and records a move on the board
 *   11 every number written is a given, or worked out on the board in that move
 *   12 a bridge carries an equal cell, and both tables' "1 part" values are on the board
 *   13 the ring is on the answer cell, showing the answer (the keyed answer is the adapter's job)
 *   14 the check is last: one badge per column of every table, each the same rate (or product),
 *      then a tick
 *   15 every number said is on the board, a given or a unit fact; no word we never say
 *   16 at most two turns; the right choice works out to the move's result; a one-sided choice
 *      really breaks its column
 *   17 everything fits the phone board (cells at 22px, numbers at 20px), arrows never overlap
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { evalExpr, ledgerValue, numbersOf } from '../bar/arith';
import { UNIT_FACTORS, UNIT_FACTS } from '../units';
import { applyFrame, emptyState, framesOf, parseCell, phoneLayout, PHONE_MAX_H } from './board';
import { cellText, moneyParts, num } from './format';
import type { RatioCell, RatioFrame, RatioScene, RatioTable } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;
const MAX_FACTOR = 100000;

function cellOf(scene: RatioScene, ref: string): { table: RatioTable; cell: RatioCell } | null {
  const p = parseCell(ref);
  if (!p) return null;
  const table = scene.tables.find((x) => x.id === p.table);
  const cell = table?.cells.find((c) => c.row === p.row && c.col === p.col);
  return table && cell ? { table, cell } : null;
}

function valueAt(t: RatioTable, row: string, col: string): Q | undefined {
  return t.cells.find((c) => c.row === row && c.col === col)?.value;
}

/** A table's invariant in one column: the rate (direct), the product (inverse), answer ÷ inputs (three rows). */
function invariant(t: RatioTable, col: string, override?: { row: string; value: Q }): Q | null {
  const v = (row: string) => (override && override.row === row ? override.value : valueAt(t, row, col));
  const [a, b, c] = t.rows.map((r) => v(r.id));
  if (!a || !b) return null;
  if (t.kind === 'direct') return R.div(b, a);
  if (t.kind === 'inverse') return R.mul(a, b);
  if (!c) return null;
  const per = t.per ?? [R.ONE, R.ONE];
  return R.mul(R.div(c, R.mul(a, b)), R.mul(per[0], per[1]));
}

export function ratioProblems(scene: RatioScene): string[] {
  const out: string[] = [];
  if (scene.board !== 'ratio') out.push('not a ratio scene');
  if (scene.tables.length < 1 || scene.tables.length > 2) out.push('a ratio scene has one or two tables');

  // 1–7: the tables themselves.
  for (const t of scene.tables) {
    const where = `table ${t.id}`;
    const need = t.kind === 'three' ? 3 : 2;
    if (t.rows.length !== need) out.push(`${where}: a ${t.kind} table has ${need} rows`);
    if (t.cols.length < 2 || t.cols.length > 4) out.push(`${where}: 2 to 4 columns`);
    for (const r of t.rows) for (const c of t.cols) {
      const cells = t.cells.filter((x) => x.row === r.id && x.col === c.id);
      if (cells.length !== 1) { out.push(`${where}: cell ${r.id}/${c.id} appears ${cells.length} times`); continue; }
      const v = cells[0].value;
      if (R.sign(v) <= 0) out.push(`${where}: cell ${r.id}/${c.id} is not positive`);
      if (r.count && !c.part && v.d !== 1) out.push(`${where}: ${r.name} must be a whole number in ${c.head}`);
      if (cellText(v, { money: r.money, part: c.part }) === null) out.push(`${where}: cell ${r.id}/${c.id} cannot be written exactly`);
    }
    if (t.cells.length !== t.rows.length * t.cols.length) out.push(`${where}: stray cells`);
    const inv = t.cols.map((c) => invariant(t, c.id));
    if (inv.some((x) => !x) || inv.some((x) => x && inv[0] && !R.eq(x, inv[0]))) {
      out.push(`${where}: ${t.kind === 'direct' ? 'the rate' : t.kind === 'inverse' ? 'the product' : 'the rate for one of each'} is not the same in every column`);
    }
    if (t.kind === 'three') {
      for (let i = 1; i < t.cols.length; i++) {
        const changed = t.rows.slice(0, 2).filter((r) => !R.eq(valueAt(t, r.id, t.cols[i].id) as Q, valueAt(t, r.id, t.cols[i - 1].id) as Q));
        if (changed.length !== 1) out.push(`${where}: column ${t.cols[i].head} must change exactly one of the first two rows`);
        const still = t.rows.slice(0, 2).find((r) => !changed.includes(r));
        if (still && !(t.same ?? []).some((s) => s.row === still.id && s.from === t.cols[i - 1].id && s.to === t.cols[i].id)) out.push(`${where}: the row that does not change needs its "=" mark`);
      }
      for (const s of t.same ?? []) {
        const a = valueAt(t, s.row, s.from);
        const b = valueAt(t, s.row, s.to);
        if (!a || !b || !R.eq(a, b)) out.push(`${where}: "=" on ${s.row} joins two different numbers`);
      }
    }
    for (const a of t.arrows) {
      const at = `${where}: arrow ${a.id}`;
      if (a.factor.d !== 1 || a.factor.n < 2 || a.factor.n > MAX_FACTOR) out.push(`${at}: the factor must be a whole number from 2 to ${MAX_FACTOR}`);
      const from = valueAt(t, a.row, a.from);
      const to = valueAt(t, a.row, a.to);
      if (!from || !to) { out.push(`${at}: joins cells that do not exist`); continue; }
      const got = a.op === '×' ? R.mul(from, a.factor) : R.div(from, a.factor);
      if (!R.eq(got, to)) out.push(`${at}: ${num(from)} ${a.op} ${num(a.factor)} is not ${num(to)}`);
      const twin = t.arrows.find((x) => x.id === a.twin);
      if (!twin) { out.push(`${at}: has no twin`); continue; }
      if (twin.twin !== a.id) out.push(`${at}: its twin does not point back`);
      if (twin.from !== a.from || twin.to !== a.to || !R.eq(twin.factor, a.factor) || twin.row === a.row) out.push(`${at}: its twin must join the same columns on another row with the same factor`);
      const sameSign = twin.op === a.op;
      if (t.kind === 'inverse' ? sameSign : !sameSign) out.push(`${at}: ${t.kind === 'inverse' ? 'twins in an inverse table go opposite ways' : 'twins must have the same sign'}`);
      if (t.kind === 'three' && a.row !== t.rows[2].id && twin.row !== t.rows[2].id) out.push(`${at}: in a three-row table the twin is on the answer row`);
    }
  }

  // 8–16: the story, frame by frame.
  const frames = framesOf(scene);
  const s = emptyState();
  const known = new Set<number>([...scene.givens, ...Array.from(UNIT_FACTORS), 1, 2]);
  const knowQ = (v: Q) => {
    known.add(R.toNumber(v));
    moneyParts(v).forEach((x) => known.add(x));
  };
  const written = new Map<string, Q>();
  const drawn = new Set<string>();
  const given = (v: Q) => scene.givens.some((g) => Math.abs(g - R.toNumber(v)) < 1e-9);
  const ledgers: string[] = [];
  let asks = 0;
  let ring: string | null = null;
  let ticked = false;
  let checkSeen = false;
  const kindOf = (f: RatioFrame) => scene.lines.find((l) => l.frames.includes(f))?.kind;
  for (const t of scene.tables) {
    for (const c of t.cols) numbersOf(c.head).forEach((n) => known.add(n));
    if (t.title) numbersOf(t.title).forEach((n) => known.add(n));
  }

  frames.forEach((f, i) => {
    const at = `frame ${i + 1}`;
    const noteValue = f.note ? evalExpr(f.note.text) : null;
    if (f.note && !noteValue) out.push(`${at}: the note "${f.note.text}" is not a sum`);
    const arrowsNow = (f.arrows ?? []).map((id) => {
      for (const t of scene.tables) {
        const a = t.arrows.find((x) => x.id === id);
        if (a) return { t, a };
      }
      out.push(`${at}: draws arrow ${id}, which is not on any table`);
      return null;
    }).filter((x): x is NonNullable<typeof x> => x !== null);
    // Twins are drawn together.
    for (const { a } of arrowsNow) if (!(f.arrows ?? []).includes(a.twin)) out.push(`${at}: arrow ${a.id} is drawn without its twin`);
    const sameNow = (f.same ?? []).map((id) => {
      for (const t of scene.tables) {
        const x = (t.same ?? []).find((y) => y.id === id);
        if (x) return { t, x };
      }
      out.push(`${at}: draws "=" ${id}, which is not on any table`);
      return null;
    }).filter((x): x is NonNullable<typeof x> => x !== null);

    // 8: the chip.
    if (f.chip) {
      const c = f.chip;
      let factor = R.ONE;
      for (const id of c.facts) {
        const fact = UNIT_FACTS[id];
        if (!fact) { out.push(`${at}: "${id}" is not a unit fact`); continue; }
        factor = R.mul(factor, R.q(fact.factor));
      }
      if (c.facts.length === 0 || UNIT_FACTS[c.facts[0]]?.text !== c.text) out.push(`${at}: the chip must show its fact as written in units.ts`);
      if (!R.eq(R.mul(c.old, factor), c.value)) out.push(`${at}: ${num(c.old)} × the fact is not ${num(c.value)}`);
      const target = cellOf(scene, c.into);
      if (!target || !R.eq(target.cell.value, c.value)) out.push(`${at}: the chip does not become its cell`);
      if (target && target.cell.caption !== c.caption) out.push(`${at}: the chip's cell must keep its old words as a caption`);
      numbersOf(c.text).forEach((n) => known.add(n));
      knowQ(c.old);
    }

    // 9 and 11: every write is a given or worked out now.
    const writesNow: Q[] = [];
    for (const w of f.write ?? []) {
      const target = cellOf(scene, w.at);
      if (!target) { out.push(`${at}: writes ${w.at}, which is not a cell`); continue; }
      const row = target.table.rows.find((r) => r.id === target.cell.row);
      const col = target.table.cols.find((c) => c.id === target.cell.col);
      if (!w.value) {
        if (w.text !== '?') out.push(`${at}: a cell with no value shows "?"`);
        continue;
      }
      if (!R.eq(w.value, target.cell.value)) out.push(`${at}: writes ${num(w.value)} in a cell that holds ${num(target.cell.value)}`);
      if (w.text !== cellText(target.cell.value, { money: row?.money, part: col?.part })) out.push(`${at}: the cell text "${w.text}" is not its value`);
      if (written.has(w.at) && !R.eq(written.get(w.at) as Q, w.value)) out.push(`${at}: rewrites ${w.at}`);
      const p = parseCell(w.at);
      const byNote = noteValue !== null && R.eq(noteValue, w.value);
      const byChip = f.chip?.into === w.at;
      const byArrow = arrowsNow.some(({ t, a }) => p && t.id === p.table && a.row === p.row && a.to === p.col);
      const bySame = sameNow.some(({ t, x }) => p && t.id === p.table && x.row === p.row && x.to === p.col);
      const isOne = col?.role === 'one' && R.isOne(w.value) && row === target.table.rows[0];
      if (!(given(w.value) || byNote || byChip || byArrow || bySame || isOne)) out.push(`${at}: writes ${num(w.value)} with no working and it is not a given`);
      writesNow.push(w.value);
      written.set(w.at, w.value);
    }
    if (f.carry) {
      const from = written.get(f.carry.from);
      const to = cellOf(scene, f.carry.to);
      if (!from) out.push(`${at}: carries a cell that is not written yet`);
      else if (!to || !R.eq(to.cell.value, from)) out.push(`${at}: the carried cell is not equal to its source`);
      else { written.set(f.carry.to, from); writesNow.push(from); }
    }
    if (f.note && noteValue) {
      const becomes = writesNow.some((w) => R.eq(w, noteValue))
        || arrowsNow.some(({ a }) => R.eq(a.factor, noteValue))
        || (f.chip !== undefined && R.eq(f.chip.value, noteValue));
      if (!becomes) out.push(`${at}: the note "${f.note.text}" is ${num(noteValue)}, which becomes nothing on the board`);
      numbersOf(f.note.text).forEach((n) => known.add(n));
    }
    // Arrows join written cells.
    for (const { t, a } of arrowsNow) {
      const from = `cell:${t.id}:${a.row}:${a.from}`;
      const to = `cell:${t.id}:${a.row}:${a.to}`;
      if (!written.has(from) || !written.has(to)) out.push(`${at}: arrow ${a.id} joins a cell that is not written`);
      drawn.add(a.id);
      knowQ(a.factor);
    }
    if (f.strip) {
      const tb = scene.tables.find((x) => x.id === f.strip?.table);
      const inv = tb ? invariant(tb, tb.cols[0].id) : null;
      if (!tb || tb.kind !== 'inverse' || !inv || !R.eq(inv, f.strip.value)) out.push(`${at}: the product strip is not the table's product`);
      if (!numbersOf(f.strip.text).some((x) => Math.abs(x - R.toNumber(f.strip?.value as Q)) < 1e-9)) out.push(`${at}: the product strip does not show its product`);
      numbersOf(f.strip.text).forEach((n) => known.add(n));
    }
    if (f.hint) {
      if (FORBIDDEN.test(f.hint)) out.push(`${at}: the hint uses a word we never say`);
      numbersOf(f.hint).forEach((n) => known.add(n));
    }

    // 10: the ledger.
    if (f.ledger) {
      const v = ledgerValue(f.ledger);
      if (!v) out.push(`${at}: the ledger line "${f.ledger}" is not true`);
      else if (kindOf(f) === 'check') {
        // A check line comes back to the rate (or a value on the board).
        const back = Array.from(written.values()).some((w) => R.eq(w, v)) || (f.badges ?? []).some((b) => R.eq(b.value, v));
        if (!back) out.push(`${at}: the check comes to ${num(v)}, which is not on the board`);
      } else if (!writesNow.some((w) => R.eq(w, v)) && !(noteValue && R.eq(noteValue, v)) && !(f.chip && R.eq(f.chip.value, v))) {
        out.push(`${at}: the ledger line "${f.ledger}" does not record this move`);
      }
      if (noteValue && v && !R.eq(noteValue, v)) out.push(`${at}: the ledger line does not match the note`);
      if (ledgers.includes(f.ledger)) out.push(`${at}: the ledger line "${f.ledger}" is written twice`);
      ledgers.push(f.ledger);
      numbersOf(f.ledger).forEach((n) => known.add(n));
    }

    // 14: badges.
    if (f.badges) {
      checkSeen = true;
      if (kindOf(f) !== 'check') out.push(`${at}: badges belong to the check`);
      for (const t of scene.tables) {
        const inv = invariant(t, t.cols[0].id);
        for (const c of t.cols) {
          const b = f.badges.filter((x) => x.at === `badge:${t.id}:${c.id}`);
          if (b.length !== 1) { out.push(`${at}: column ${c.head} needs one badge`); continue; }
          if (!inv || !R.eq(b[0].value, inv)) out.push(`${at}: the badge under ${c.head} is not the table's ${t.kind === 'inverse' ? 'product' : 'rate'}`);
          const shown = numbersOf(b[0].text);
          if (shown.length !== 1 || Math.abs(shown[0] - R.toNumber(b[0].value)) > 1e-9) out.push(`${at}: the badge "${b[0].text}" does not show its value`);
        }
      }
      for (const b of f.badges) numbersOf(b.text).forEach((n) => known.add(n));
    }

    written.forEach((v) => knowQ(v));

    // 15: words and numbers said.
    const texts = [f.say, f.ask?.prompt, f.ask?.ifNot, ...Object.values(f.ask?.replies ?? {}), ...(f.ask?.choices ?? [])];
    for (const x of texts) if (x && FORBIDDEN.test(x)) out.push(`${at}: "${x}" uses a word we never say to a child`);
    if (!f.say.trim()) out.push(`${at}: says nothing`);
    for (const n of numbersOf(f.say)) if (!known.has(n)) out.push(`${at}: says ${n}, which is not on the board, a given or a unit fact`);

    // 16: the child's turn.
    if (f.ask) {
      asks++;
      const a = f.ask;
      if (a.choices.length < 2 || a.choices.length > 4) out.push(`${at}: a turn has two to four choices`);
      if (!(a.answer >= 0 && a.answer < a.choices.length)) out.push(`${at}: the turn's answer is not a choice`);
      if (new Set(a.choices).size !== a.choices.length) out.push(`${at}: two choices are the same`);
      if (!a.ifNot.trim()) out.push(`${at}: a turn needs a kind line for a miss`);
      const right = evalExpr(a.choices[a.answer] ?? '');
      const result = noteValue ?? writesNow[writesNow.length - 1];
      if (!right || !result || !R.eq(right, result)) out.push(`${at}: the right choice does not work out to this move's result`);
      for (const c of a.choices) if (c !== a.choices[a.answer]) {
        const v = evalExpr(c);
        if (v && result && R.eq(v, result)) out.push(`${at}: the choice "${c}" also works out to the result`);
      }
      for (const [k, lop] of Object.entries(a.lopsided ?? {})) {
        const ci = Number(k);
        if (ci === a.answer) out.push(`${at}: the right choice cannot be one-sided`);
        const target = cellOf(scene, lop.cell);
        const picked = evalExpr(a.choices[ci] ?? '');
        if (!target) { out.push(`${at}: a one-sided choice points at ${lop.cell}, not a cell`); continue; }
        if (!picked || !R.eq(picked, lop.value)) out.push(`${at}: the one-sided choice "${a.choices[ci]}" is not ${num(lop.value)}`);
        const row = target.table.rows.find((r) => r.id === target.cell.row);
        if (lop.text !== cellText(lop.value, { money: row?.money })) out.push(`${at}: the one-sided cell text "${lop.text}" is not its value`);
        const broken = invariant(target.table, target.cell.col, { row: target.cell.row, value: lop.value });
        const others = target.table.cols.filter((c) => c.id !== target.cell.col).map((c) => invariant(target.table, c.id));
        if (!broken || others.every((o) => o && R.eq(o, broken))) out.push(`${at}: the one-sided choice does not break the table`);
      }
    }

    // 13: the ring.
    if (f.ring) {
      if (ring) out.push(`${at}: a second ring`);
      ring = f.ring;
      if (f.ring !== scene.answer.at) out.push(`${at}: the ring is not on the answer`);
      const v = written.get(f.ring);
      if (!v || !R.eq(v, scene.answer.value)) out.push(`${at}: the ringed cell does not show the answer`);
    }
    if (f.tick) {
      if (!f.ledger) out.push(`${at}: a tick needs a ledger line to tick`);
      if (i !== frames.length - 1) out.push(`${at}: the tick must be the last move`);
      if (!checkSeen) out.push(`${at}: a tick before the badges`);
      ticked = true;
    }
    applyFrame(s, f);
  });

  // 12: a bridge.
  if (scene.tables.length === 2) {
    if (!frames.some((f) => f.carry)) out.push('a bridge needs a carried cell');
    for (const t of scene.tables) {
      const one = t.cols.find((c) => c.role === 'one');
      if (!one || !written.has(`cell:${t.id}:${t.rows[1].id}:${one.id}`)) out.push(`table ${t.id}: its "1 part" value is not on the board`);
    }
  }
  // Every cell ends written with its value; every arrow drawn.
  for (const t of scene.tables) {
    for (const c of t.cells) {
      const ref = `cell:${t.id}:${c.row}:${c.col}`;
      const v = written.get(ref);
      if (!v || !R.eq(v, c.value)) out.push(`table ${t.id}: cell ${c.row}/${c.col} is never worked out`);
    }
    for (const a of t.arrows) if (!drawn.has(a.id)) out.push(`table ${t.id}: arrow ${a.id} is never drawn`);
  }
  if (asks > 2) out.push(`${asks} turns: at most two`);
  if (!ring) out.push('nothing is ringed');
  if (!ticked) out.push('the scene does not end on a ticked check');
  if (scene.lines[scene.lines.length - 1]?.kind !== 'check') out.push('the last stage must be the check');
  const ans = cellOf(scene, scene.answer.at);
  if (!ans || !R.eq(ans.cell.value, scene.answer.value)) out.push('the answer cell does not hold the answer');

  // 17: it fits a phone.
  const g = phoneLayout(scene);
  for (const m of g.misfits) out.push(`phone: ${m}`);
  if (g.h > PHONE_MAX_H) out.push(`phone: the board is ${g.h}px tall, more than ${PHONE_MAX_H}px`);
  return out;
}
