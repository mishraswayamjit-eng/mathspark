/**
 * The fractions board's truth rules. A scene is shown only when this finds nothing
 * (checked in the unit tests over every question, and again before serving).
 *
 *   Pictures: every whole the same, pieces equal and adding up to the whole, no
 *   piece thinner than 1/48, counters in equal groups; every picture worth exactly
 *   what its symbol says (as written: "6/8" is 6 of 8 pieces).
 *   Moves: each new picture follows exactly from the one it came from (a cut keeps
 *   the amount, glued pieces are never half shaded, copied pieces keep their size
 *   and count, taking away takes exactly that many, counters keep their total).
 *   Plumb lines: "same" only between equal amounts, "greater" only when it is.
 *   Writing: every working note equals what it becomes; every written line is true.
 *   Answer: worked out again from the question; it equals the keyed answer, and the
 *   ringed token is written exactly as the key.
 *   Turns and speech: at most two turns, each with a choice that works; no
 *   forbidden words. Pure; client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { equalParts, tapeProblems } from '../tape/layout';
import { barReach, finalPicture, pictureAt, pictureValue, runCount, tapeBarsOf, tokenText, tokensText, tokenValue } from './board';
import { MAX_COUNTERS, MAX_GROUPS, MAX_PARTS } from './build';
import { wallProblems } from './wall';
import type { BarPicture, FracLine, FractionsScene, GroupPicture, Note, Picture, Run, SymToken } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;

function fracEq(t: SymToken, n: number, d: number): boolean {
  return t.kind === 'frac' && t.n === n && t.d === d;
}

/** A sum or product written as "a op b" with whole numbers: "2 + 6", "36 ÷ 4", "3 × 2". */
export function evalNote(text: string): Q | null {
  const m = /^(\d+)\s*([+−×÷])\s*(\d+)$/.exec(text.trim());
  if (m) {
    const a = R.q(Number(m[1]));
    const b = R.q(Number(m[3]));
    switch (m[2]) {
      case '+': return R.add(a, b);
      case '−': return R.sub(a, b);
      case '×': return R.mul(a, b);
      case '÷': return R.isZero(b) ? null : R.div(a, b);
    }
  }
  const n = /^(\d+)$/.exec(text.trim());
  return n ? R.q(Number(n[1])) : null;
}

/** One side of a written line, worked out: × ÷ and "of" first, then + and −. */
function evalSide(tokens: SymToken[], names?: Record<string, Q>): Q | null {
  if (tokens.length === 0 || tokens.length % 2 === 0) return null;
  const terms: Q[] = [];
  const signs: number[] = [1];
  let cur = tokenValue(tokens[0], names);
  if (!cur) return null;
  for (let i = 1; i < tokens.length; i += 2) {
    const op = tokens[i];
    const v = tokenValue(tokens[i + 1], names);
    if (op.kind !== 'op' || !v) return null;
    if (op.op === '×' || op.op === 'of') cur = R.mul(cur, v);
    else if (op.op === '÷') {
      if (R.isZero(v)) return null;
      cur = R.div(cur, v);
    } else if (op.op === '+' || op.op === '−') {
      terms.push(cur);
      signs.push(op.op === '+' ? 1 : -1);
      cur = v;
    } else return null;
  }
  terms.push(cur);
  return terms.reduce((s, t, i) => (signs[i] > 0 ? R.add(s, t) : R.sub(s, t)), R.ZERO);
}

/**
 * Is a written line true? "2/10 + 6/10 = 4/5", "6/8 > 2/8", "1/3 < 3/7". A chain
 * ("8/24 < 17/24 < 21/24", "m − y = 9 − 3 = 6") uses one sign throughout and every step
 * holds. A name ("n") has the value the question gives it (`names`), else the line is not true.
 */
export function lineTrue(tokens: SymToken[], names?: Record<string, Q>): boolean {
  const rel = tokens.map((t, i) => (t.kind === 'op' && (t.op === '=' || t.op === '>' || t.op === '<') ? i : -1)).filter((i) => i >= 0);
  if (rel.length === 0) return false;
  const op = (tokens[rel[0]] as { op: string }).op;
  if (rel.some((i) => (tokens[i] as { op: string }).op !== op)) return false;
  const sides: Q[] = [];
  let from = 0;
  for (const i of [...rel, tokens.length]) {
    const v = evalSide(tokens.slice(from, i), names);
    if (!v) return false;
    sides.push(v);
    from = i + 1;
  }
  for (let k = 1; k < sides.length; k++) {
    const c = R.cmp(sides[k - 1], sides[k]);
    if (op === '=' ? c !== 0 : op === '>' ? c <= 0 : c >= 0) return false;
  }
  return true;
}

function runsOk(runs: Run[], where: string, out: string[]): void {
  const ids = new Set<string>();
  for (const r of runs) {
    if (!Number.isInteger(r.count) || r.count <= 0) out.push(`${where}: run ${r.id} has no pieces`);
    if (ids.has(r.id)) out.push(`${where}: run id ${r.id} is used twice`);
    ids.add(r.id);
  }
}

function pictureProblems(p: Picture, where: string, hiddenWhole = false): string[] {
  const out: string[] = [];
  runsOk(p.runs, where, out);
  if (p.kind === 'bar') {
    if (!Number.isInteger(p.parts) || p.parts < 1 || p.parts > MAX_PARTS) out.push(`${where}: ${p.parts} pieces is outside 1 to ${MAX_PARTS}`);
    const shaded = runCount(p.runs, ['a', 'b', 'taken']);
    const need = shaded > p.parts ? 2 : 1;
    if (p.wholes !== need) out.push(`${where}: ${shaded} pieces of ${p.parts} needs ${need} whole(s), not ${p.wholes}`);
    if (shaded > 2 * p.parts) out.push(`${where}: more than two wholes`);
  } else {
    if (!Number.isInteger(p.total) || p.total < 1) out.push(`${where}: no counters`);
    if (!Number.isInteger(p.groups) || p.groups < 1 || p.groups > MAX_GROUPS || p.total % p.groups !== 0) out.push(`${where}: ${p.groups} equal groups do not fit ${p.total}`);
    if (runCount(p.runs, ['a', 'b', 'taken']) > p.groups) out.push(`${where}: more groups shaded than there are`);
    if (p.show === 'counters' && p.total > MAX_COUNTERS) out.push(`${where}: too many counters to draw`);
    // A whole not worked out yet shows "?" in its groups, and its symbol is only what the question gives.
    // (For a top and bottom found from their total, that total is what the question gives.)
    if (p.hide && (p.show !== 'numbers' || p.counts !== (hiddenWhole ? 'all' : 'b'))) out.push(`${where}: hidden numbers only count the part the question gives`);
  }
  if (out.length > 0) return out;
  // The shared tape's own rules: each whole is exactly 1, cut into equal parts.
  for (const t of tapeBarsOf(p, 'chk')) {
    out.push(...tapeProblems(t, R.ONE).map((m) => `${where}: ${m}`));
    if (!equalParts(t)) out.push(`${where}: pieces are not equal`);
  }
  return out;
}

function sameRuns(a: Run[], b: Run[], scale = 1): boolean {
  return a.length === b.length && a.every((r, i) => r.ink === b[i].ink && r.count * scale === b[i].count);
}

/** Does the picture match its symbol exactly, as written? */
function symbolProblems(line: FracLine, p: Picture, where: string): string[] {
  if (line.tokens.length !== 1) return [`${where}: a picture row has one symbol`];
  const t = line.tokens[0];
  const v = tokenValue(t);
  if (!v) return [`${where}: the symbol has no value`];
  if (!R.eq(v, pictureValue(p))) return [`${where}: the picture is not worth ${tokenText(t)}`];
  if (p.kind === 'bar' && !fracEq(t, runCount(p.runs, ['a', 'b']), p.parts)) return [`${where}: the shading does not read ${tokenText(t)}`];
  if (p.kind === 'groups' && t.kind !== 'num') return [`${where}: counters are counted with a number`];
  return [];
}

function noteProblems(note: Note, t: SymToken, where: string): string[] {
  const top = evalNote(note.top);
  if (!top) return [`${where}: the note "${note.top}" does not work out`];
  if (note.bottom !== undefined) {
    const bottom = evalNote(note.bottom);
    if (!bottom || t.kind !== 'frac' || !R.eq(top, R.q(t.n)) || !R.eq(bottom, R.q(t.d))) return [`${where}: the note does not make ${tokenText(t)}`];
    return [];
  }
  if (t.kind !== 'num' || !R.eq(top, R.q(t.v))) return [`${where}: the note does not make ${tokenText(t)}`];
  return [];
}

/** Does `next` follow from the picture(s) it came from by its move? */
function moveProblems(scene: FractionsScene, l: number, f: number, initial: boolean, where: string): string[] {
  const frame = scene.lines[l].frames[f];
  const next = frame.picture as Picture;
  const move = frame.move;
  if (!move) return [`${where}: a picture change without a move`];
  const before = f > 0 ? pictureAt(scene.lines[l], f - 1) : null;
  const earlier = (from: number): Picture | null =>
    from >= 0 && from < l && scene.lines[from].kind === 'picture' ? finalPicture(scene.lines[from]) : null;
  const bar = (p: Picture | null): p is BarPicture => !!p && p.kind === 'bar';
  const groups = (p: Picture | null): p is GroupPicture => !!p && p.kind === 'groups';

  switch (move.kind) {
    case 'draw':
      return initial && f === 0 ? [] : [`${where}: only the first rows are drawn from the question`];
    case 'down': {
      const src = earlier(move.from);
      if (before) return [`${where}: a copy comes down onto an empty row`];
      return src && JSON.stringify(src) === JSON.stringify(next) ? [] : [`${where}: the copy is not the row it came from`];
    }
    case 'cut': {
      const src = earlier(move.from);
      if (before || !bar(src) || !bar(next)) return [`${where}: a cut needs a bar above and an empty row`];
      if (!Number.isInteger(move.by) || move.by < 2) return [`${where}: cut into ${move.by}`];
      if (next.parts !== src.parts * move.by || !sameRuns(src.runs, next.runs, move.by)) return [`${where}: the cut does not keep the amount`];
      return [];
    }
    case 'join': {
      const src = earlier(move.from);
      if (before || !bar(src) || !bar(next)) return [`${where}: gluing needs a bar above and an empty row`];
      const k = move.by;
      if (!Number.isInteger(k) || k < 2 || src.parts % k !== 0 || next.parts !== src.parts / k) return [`${where}: pieces cannot be glued in ${k}s`];
      if (runCount(src.runs, ['taken']) > 0) return [`${where}: glue only what is left`];
      const shaded = runCount(src.runs, ['a', 'b']);
      // The shading ends on a glue line, so no glued piece is half coloured.
      if (shaded % k !== 0) return [`${where}: a glued piece would be half coloured`];
      if (runCount(next.runs, ['taken']) > 0 || runCount(next.runs, ['a', 'b']) !== shaded / k) return [`${where}: gluing does not keep the amount`];
      if (next.runs.length > 1 && !sameRuns(src.runs, next.runs.map((r) => ({ ...r, count: r.count * k })))) return [`${where}: glued runs do not match`];
      return [];
    }
    case 'gather': {
      if (!bar(next)) return [`${where}: pieces gather into a bar`];
      const held = before ? (bar(before) ? before.runs : null) : [];
      if (!held || (before && bar(before) && before.parts !== next.parts)) return [`${where}: pieces gather into a bar of the same pieces`];
      const want: Run[] = [...held];
      for (const s of move.from) {
        const src = earlier(s.line);
        if (!bar(src) || src.parts !== next.parts) return [`${where}: pieces only fly between bars of the same size of piece`];
        const r = src.runs.find((x) => x.id === s.run);
        if (!r) return [`${where}: no run ${s.run} on row ${s.line}`];
        want.push(r);
      }
      return JSON.stringify(want) === JSON.stringify(next.runs) ? [] : [`${where}: the pieces that arrive are not the pieces that flew`];
    }
    case 'take': {
      if (!bar(before) || !bar(next) || before.parts !== next.parts) return [`${where}: taking away happens on a bar already there`];
      const have = runCount(before.runs, ['a', 'b']);
      if (runCount(before.runs, ['taken']) > 0) return [`${where}: take away once`];
      if (runCount(next.runs, ['taken']) !== move.count || runCount(next.runs, ['a', 'b']) !== have - move.count || move.count <= 0) {
        return [`${where}: taking away ${move.count} does not leave the rest`];
      }
      const last = next.runs[next.runs.length - 1];
      return last && last.ink === 'taken' ? [] : [`${where}: the pieces taken are the last ones`];
    }
    case 'drop': {
      if (!bar(before) || !bar(next) || before.parts !== next.parts) return [`${where}: nothing to take away`];
      const kept = before.runs.filter((r) => r.ink !== 'taken');
      return runCount(before.runs, ['taken']) > 0 && JSON.stringify(kept) === JSON.stringify(next.runs) ? [] : [`${where}: only the taken pieces go`];
    }
    case 'group': {
      const src = earlier(move.from);
      if (before || !groups(src) || !groups(next)) return [`${where}: sharing needs counters above and an empty row`];
      if (src.groups !== 1 || next.total !== src.total || next.groups !== move.groups || next.runs.length > 0) return [`${where}: sharing does not keep the counters`];
      return [];
    }
    case 'count': {
      const src = earlier(move.from);
      if (before || !groups(src) || !groups(next)) return [`${where}: counting again needs counters above and an empty row`];
      if (src.total !== next.total || src.groups !== next.groups || src.show !== next.show || src.brace !== next.brace || JSON.stringify(src.runs) !== JSON.stringify(next.runs)) {
        return [`${where}: counting again changes the counters`];
      }
      // Numbers that came out never go back to "?".
      return next.hide && !src.hide ? [`${where}: hides numbers already shown`] : [];
    }
    case 'pick': {
      const src = move.from !== undefined ? (before ? null : earlier(move.from)) : before;
      if (!groups(src) || !groups(next)) return [`${where}: groups are picked from counters`];
      if (src.total !== next.total || src.groups !== next.groups || src.show !== next.show || src.groups < 2) return [`${where}: picking changes the counters`];
      // What was coloured stays coloured, in its place.
      const kept = next.runs.slice(0, src.runs.length);
      return JSON.stringify(kept) === JSON.stringify(src.runs) ? [] : [`${where}: groups already picked change`];
    }
  }
}

/** The answer, worked out again from the question. */
function expected(scene: FractionsScene): { value: Q; written?: string } | null {
  const q = scene.question;
  if (q.shape === 'whole') {
    const w = wholeWorked(q);
    return w ? { value: w.answer } : null;
  }
  if (q.shape === 'chainPair') {
    const v = namesOf(q);
    const [a, b] = q.ask.minus;
    return v && v[a] && v[b] ? { value: R.sub(v[a], v[b]) } : null;
  }
  if (q.shape === 'missingBottom' || q.shape === 'missingTop' || q.shape === 'midpoint' || q.shape === 'boxes') {
    const v = namesOf(q);
    const name = q.shape === 'midpoint' ? q.name : 'n';
    return v && v[name] ? { value: v[name] } : null;
  }
  if (q.shape === 'extreme') {
    // The one choice beyond every other, exactly.
    const vs = q.options.map((o) => R.q(o.n, o.d));
    const best = q.options.filter((_, i) => vs.every((v, j) => j === i || R.cmp(vs[i], v) * (q.pick === 'greatest' ? 1 : -1) > 0));
    return best.length === 1 ? { value: R.q(best[0].n, best[0].d), written: best[0].n + '/' + best[0].d } : null;
  }
  if (q.shape === 'spread') {
    const vs = q.options.map((o) => R.q(o.n, o.d));
    const top = vs.reduce((m, v) => (R.cmp(v, m) > 0 ? v : m));
    const low = vs.reduce((m, v) => (R.cmp(v, m) < 0 ? v : m));
    return R.cmp(top, low) > 0 ? { value: R.sub(top, low) } : null;
  }
  if (q.shape === 'partOf') {
    const pw = partWhole(q.how);
    if (!pw) return null;
    const v = R.q(pw.part, pw.whole);
    return { value: v, written: `${v.n}/${v.d}` };
  }
  if (q.shape === 'toMixed') {
    // The most wholes that fit, and what is left over (less than a whole), written as a mixed number.
    if (q.x.d < 1 || q.x.n <= q.x.d) return null;
    const w = Math.floor(q.x.n / q.x.d);
    const r = q.x.n - w * q.x.d;
    return r > 0 && r < q.x.d ? { value: R.q(q.x.n, q.x.d), written: `${w} ${r}/${q.x.d}` } : null;
  }
  if (q.shape === 'toImproper') {
    // Every whole is d pieces; the extra pieces are added on top.
    if (q.d < 1 || q.n < 0 || q.n >= q.d) return null;
    const top = q.whole * q.d + q.n;
    return q.ask === 'top' ? { value: R.q(top), written: String(top) } : { value: R.q(top, q.d), written: `${top}/${q.d}` };
  }
  if (q.shape === 'between') {
    const lo = R.q(q.lo.n, q.lo.d);
    const hi = R.q(q.hi.n, q.hi.d);
    const inside = q.options.filter((o) => o.d > 0 && R.cmp(R.q(o.n, o.d), lo) > 0 && R.cmp(R.q(o.n, o.d), hi) < 0);
    return inside.length === 1 ? { value: R.q(inside[0].n, inside[0].d), written: inside[0].n + '/' + inside[0].d } : null;
  }
  const fx = R.q(q.x.n, q.x.d);
  switch (q.shape) {
    case 'add':
      return { value: R.add(fx, R.q(q.y.n, q.y.d)) };
    case 'subtract':
      return { value: R.sub(fx, R.q(q.y.n, q.y.d)) };
    case 'compare': {
      const c = R.cmp(fx, R.q(q.y.n, q.y.d));
      if (c === 0) return null;
      const g = c > 0 ? q.x : q.y;
      return { value: R.q(g.n, g.d), written: g.n + '/' + g.d };
    }
    case 'equivalent': {
      const top = R.mul(fx, R.q(q.d));
      return top.d === 1 ? { value: top } : null;
    }
    case 'ofAmount':
      return { value: R.mul(fx, R.q(q.total)) };
    case 'setLeft':
      return { value: R.sub(R.q(q.total), R.mul(fx, R.q(q.total))) };
    case 'equalTo': {
      const same = q.options.filter((o) => o.d > 0 && R.eq(R.q(o.n, o.d), fx));
      return same.length === 1 ? { value: fx, written: same[0].n + '/' + same[0].d } : null;
    }
    case 'lowest':
      return { value: fx, written: fx.n + '/' + fx.d };
    case 'partsTotal': {
      // Every equal fraction is the lowest form times one number; the top and bottom share the total.
      const s = fx.n + fx.d;
      if (q.total % s !== 0) return null;
      const per = q.total / s;
      return { value: R.q(per * (q.ask === 'top' ? fx.n : fx.d)) };
    }
    case 'repeat': {
      const top = R.mul(R.mul(fx, R.q(q.times)), R.q(q.d));
      return top.d === 1 ? { value: top } : null;
    }
  }
}

/**
 * A part and its whole, worked out again from the question: a day is 24 hours; hours and
 * minutes in minutes; what is still to come is all of them take away those done; the letters
 * counted one by one.
 */
export function partWhole(how: Extract<FractionsScene['question'], { shape: 'partOf' }>['how']): { part: number; whole: number } | null {
  let part: number;
  let whole: number;
  switch (how.kind) {
    case 'day': part = how.hours; whole = 24; break;
    case 'time': part = how.h * 60 + how.m; whole = how.of * 60; break;
    case 'left': part = how.all - how.done; whole = how.all; break;
    case 'count': part = how.letters.reduce((s, l) => s + (l === how.want ? 1 : 0), 0); whole = how.letters.length; break;
  }
  return part > 0 && part < whole ? { part, whole } : null;
}

/**
 * The value of the question's unknown, worked out again here: the bottom that makes the tops
 * add up to the wholes, the top that makes the mixed number, the fraction halfway.
 */
export function namesOf(q: FractionsScene['question']): Record<string, Q> | null {
  switch (q.shape) {
    case 'missingBottom': {
      const tops = q.tops.reduce((s, t) => s + t, 0);
      if (q.total < 1 || tops % q.total !== 0) return null;
      return { n: R.q(tops / q.total) };
    }
    case 'missingTop': {
      // whole + n/d = to.whole + to.n/d, so n/d = (to.whole − whole) + to.n/d.
      const top = R.mul(R.add(R.q(q.to.whole - q.whole), R.q(q.to.n, q.d)), R.q(q.d));
      return top.d === 1 && top.n > 0 ? { n: top } : null;
    }
    case 'midpoint':
      return { [q.name]: R.div(R.add(R.q(q.a.n, q.a.d), R.q(q.b.n, q.b.d)), R.q(2)) };
    case 'chainPair': {
      // Each top is the fraction times its bottom.
      const out: Record<string, Q> = {};
      for (const s of q.slots) {
        const top = R.mul(R.q(q.x.n, q.x.d), R.q(s.d));
        if (top.d !== 1) return null;
        out[s.name] = top;
      }
      return out;
    }
    case 'boxes': {
      // The tops, known and boxed, make (total − the wholes) wholes of d pieces.
      const wholes = q.parts.reduce((s, p) => s + p.whole, 0);
      const known = q.parts.reduce((s, p) => s + (p.n ?? 0), 0);
      const boxes = q.parts.filter((p) => p.n === null).length;
      const n = R.div(R.q((q.total - wholes) * q.d - known), R.q(boxes || 1));
      return boxes > 0 && n.d === 1 && n.n >= 0 ? { n } : null;
    }
    default:
      return null;
  }
}

/**
 * A whole found from a part, worked out again here (exactly, sharing nothing with the
 * generator): one part, the whole, and what the question asks for.
 */
function wholeWorked(q: Extract<FractionsScene['question'], { shape: 'whole' }>): { whole: Q; answer: Q } | null {
  if (q.known.n < 1 || q.d < 2) return null;
  const named = q.shown.reduce((s, p) => s + p.n, 0);
  // The known part is the rest of the whole after the named parts, or the named fraction itself.
  if (q.known.rest ? named + q.known.n !== q.d : q.shown.length > 0) return null;
  const one = R.div(R.q(q.known.value), R.q(q.known.n));
  const whole = R.mul(one, R.q(q.d));
  const parts = (of: number[]) => (of.every((i) => q.shown[i]) ? R.mul(one, R.q(of.reduce((s, i) => s + q.shown[i].n, 0))) : null);
  const a = q.ask;
  let answer: Q | null;
  switch (a.kind) {
    case 'whole': answer = whole; break;
    case 'divide': answer = a.by > 0 ? R.div(whole, R.q(a.by)) : null; break;
    case 'of': answer = R.mul(whole, R.q(a.f.n, a.f.d)); break;
    case 'parts': answer = parts(a.of); break;
    case 'ofParts': { const p = parts(a.of); answer = p ? R.mul(p, R.q(a.f.n, a.f.d)) : null; break; }
  }
  return answer ? { whole, answer } : null;
}

/**
 * A fraction too big to draw may be drawn in its lowest form instead, but only with the
 * sharing written over it: the question's own top and bottom, each shared by one number.
 */
function drawnAsLowest(scene: FractionsScene, p: Picture | undefined, row: number | undefined, x: { n: number; d: number }): boolean {
  if (!p || p.kind !== 'bar' || row === undefined || runCount(p.runs, ['taken']) > 0) return false;
  const top = runCount(p.runs, ['a', 'b']);
  const g = x.d / p.parts;
  const note = scene.lines[row].note;
  return Number.isInteger(g) && g >= 2 && top * g === x.n && !!note && note.top === `${x.n} ÷ ${g}` && note.bottom === `${x.d} ÷ ${g}`;
}

/** The first rows, drawn from the question, must be the question. */
function drawnProblems(scene: FractionsScene, drawn: Picture[], rows: number[] = []): string[] {
  const q = scene.question;
  const isBar = (p: Picture | undefined, n: number, d: number) =>
    !!p && p.kind === 'bar' && p.parts === d && runCount(p.runs, ['a', 'b']) === n && runCount(p.runs, ['taken']) === 0;
  switch (q.shape) {
    case 'add':
    case 'compare':
      return drawn.length === 2 && isBar(drawn[0], q.x.n, q.x.d) && isBar(drawn[1], q.y.n, q.y.d) ? [] : ['the first rows are not the two fractions'];
    case 'subtract':
      if (q.x.d === q.y.d) return drawn.length === 1 && isBar(drawn[0], q.x.n, q.x.d) ? [] : ['the first row is not the fraction we start from'];
      return drawn.length === 2 && isBar(drawn[0], q.x.n, q.x.d) && isBar(drawn[1], q.y.n, q.y.d) ? [] : ['the first rows are not the two fractions'];
    case 'equivalent':
    case 'equalTo':
    case 'lowest':
      return drawn.length === 1 && (isBar(drawn[0], q.x.n, q.x.d) || drawnAsLowest(scene, drawn[0], rows[0], q.x)) ? [] : ['the first row is not the fraction'];
    case 'whole': {
      const p = drawn[0];
      const w = wholeWorked(q);
      if (drawn.length !== 1 || rows[0] !== 0 || !p || p.kind !== 'groups' || !w) return ['the first row is not the whole'];
      const want = [...q.shown.map((s) => ['a', s.n]), ['b', q.known.n]];
      const have = p.runs.map((r) => [r.ink, r.count]);
      return p.groups === q.d && R.eq(R.q(p.total), w.whole) && p.hide && p.counts === 'b' && JSON.stringify(have) === JSON.stringify(want)
        ? [] : ['the first row is not the whole, its named parts and the part we know'];
    }
    case 'ofAmount':
    case 'setLeft': {
      const p = drawn[0];
      return drawn.length === 1 && p.kind === 'groups' && p.total === q.total && p.groups === 1 && p.runs.length === 0 ? [] : ['the first row is not the amount'];
    }
    case 'missingBottom': {
      // One bar cut into the unknown's pieces, coloured with each top in turn.
      const n = namesOf(q)?.n;
      const p = drawn[0];
      return drawn.length === 1 && !!n && p.kind === 'bar' && n.d === 1 && p.parts === n.n && runCount(p.runs, ['taken']) === 0 &&
        JSON.stringify(p.runs.map((r) => r.count)) === JSON.stringify(q.tops) ? [] : ['the first row is not the tops over the bottom we found'];
    }
    case 'missingTop': {
      // The whole left over, as pieces, and the fraction part of the mixed number; or, for
      // more wholes than the wall holds, one whole in pieces (the rest is written).
      const k = q.to.whole - q.whole;
      if (k > 1) return drawn.length === 1 && isBar(drawn[0], q.d, q.d) ? [] : ['the first row is not one whole in pieces'];
      return drawn.length === 2 && isBar(drawn[0], k * q.d, q.d) && isBar(drawn[1], q.to.n, q.d) ? [] : ['the first rows are not what is left to make'];
    }
    case 'repeat':
      // Every lot drawn (then gathered), or one lot when the sum is too long to draw.
      return (drawn.length === q.times || drawn.length === 1) && drawn.every((p) => isBar(p, q.x.n, q.x.d)) ? [] : ['the first rows are not the lots we add'];
    case 'between': {
      const want = expected(scene);
      const k = want?.written?.split('/').map(Number);
      return drawn.length === 3 && !!k && isBar(drawn[0], q.lo.n, q.lo.d) && isBar(drawn[1], q.hi.n, q.hi.d) && isBar(drawn[2], k[0], k[1]) ? [] : ['the first rows are not the two ends and the fraction between'];
    }
    case 'midpoint':
      return drawn.length === 2 && isBar(drawn[0], q.a.n, q.a.d) && isBar(drawn[1], q.b.n, q.b.d) ? [] : ['the first rows are not the two ends'];
    case 'chainPair':
      // The fraction, in its lowest form, as the first unknown's pieces.
      return drawn.length === 1 && drawn[0].kind === 'bar' && drawn[0].parts === q.slots[0].d && drawnAsLowest(scene, drawn[0], rows[0], q.x) ? [] : ['the first row is not the fraction in its lowest form'];
    case 'boxes': {
      // What the fractions must make, in pieces: the tops known, then the boxes.
      const wholes = q.parts.reduce((s, p) => s + p.whole, 0);
      return drawn.length === 1 && isBar(drawn[0], (q.total - wholes) * q.d, q.d) ? [] : ['the first row is not what the fractions must make'];
    }
    case 'toMixed': {
      // One whole in the question's pieces, then what is left over after the wholes.
      const r = q.x.d > 0 ? q.x.n % q.x.d : -1;
      return drawn.length === 2 && isBar(drawn[0], q.x.d, q.x.d) && isBar(drawn[1], r, q.x.d) ? [] : ['the first rows are not one whole and what is left over'];
    }
    case 'toImproper':
      return drawn.length === 1 && isBar(drawn[0], q.d, q.d) ? [] : ['the first row is not one whole in the pieces asked for'];
    case 'partOf': {
      // The part out of the whole, drawn as it is or (too many pieces) in its lowest form with the sharing written.
      const pw = partWhole(q.how);
      return pw && drawn.length === 1 && (isBar(drawn[0], pw.part, pw.whole) || drawnAsLowest(scene, drawn[0], rows[0], { n: pw.part, d: pw.whole }))
        ? [] : ['the first row is not the part out of the whole'];
    }
    case 'extreme':
    case 'spread':
      // Every choice, as given.
      return drawn.length === q.options.length && q.options.every((o, i) => isBar(drawn[i], o.n, o.d)) ? [] : ['the first rows are not the choices'];
    case 'partsTotal': {
      // The total, hidden, in top-and-bottom parts: the top's parts, then the bottom's.
      const p = drawn[0];
      return drawn.length === 1 && rows[0] === 1 && p.kind === 'groups' && p.total === q.total && p.groups === q.x.n + q.x.d && p.hide && p.counts === 'all' &&
        JSON.stringify(p.runs.map((r) => [r.ink, r.count])) === JSON.stringify([['a', q.x.n], ['b', q.x.d]]) ? [] : ['the first row is not the total in top and bottom parts'];
    }
  }
}

export function fractionsProblems(scene: FractionsScene): string[] {
  const out: string[] = [];
  if (scene.board !== 'fractions') out.push('not a fractions scene');
  if (scene.lines.length === 0) return [...out, 'no lines'];
  const drawn: Picture[] = [];
  const drawnRows: number[] = [];
  const names = namesOf(scene.question) ?? undefined;
  let initial = true;
  let asks = 0;
  let answers = 0;

  scene.lines.forEach((line, l) => {
    const where = `line ${l + 1}`;
    if (line.frames.length === 0) out.push(`${where}: no frames`);
    if (line.text !== tokensText(line.tokens)) out.push(`${where}: text "${line.text}" does not match its symbols`);
    if (!line.frames.some((f) => f.showSym)) out.push(`${where}: its symbols are never written`);
    if (line.frames.filter((f) => f.showSym).length > 1) out.push(`${where}: written twice`);
    const isPicture = line.kind === 'picture';
    if (!isPicture && line.frames.some((f) => f.picture)) out.push(`${where}: only picture rows have pictures`);
    if (line.note && !isPicture) out.push(`${where}: only picture rows have notes`);
    if (line.note && !line.frames.some((f) => f.showNote)) out.push(`${where}: its note is never written`);
    if (!line.note && line.frames.some((f) => f.showNote)) out.push(`${where}: writes a note it does not have`);
    if (line.frames.some((f) => f.ring) && line.kind !== 'answer') out.push(`${where}: only the answer is ringed`);
    if (line.frames.some((f) => f.tick) && line.kind !== 'check') out.push(`${where}: only a check is ticked`);

    let sawPicture = false;
    line.frames.forEach((frame, f) => {
      const fw = `${where}, move ${f + 1}`;
      if (!frame.say || !frame.say.trim()) out.push(`${fw}: says nothing`);
      if (FORBIDDEN.test(frame.say)) out.push(`${fw}: says a word we never use`);
      if (frame.picture) {
        out.push(...pictureProblems(frame.picture, fw, scene.question.shape === 'partsTotal'));
        const draws = frame.move?.kind === 'draw';
        if (!draws) initial = false;
        if (draws && !initial) out.push(`${fw}: drawn after the working began`);
        out.push(...moveProblems(scene, l, f, initial && draws, fw));
        if (draws) {
          drawn.push(frame.picture);
          drawnRows.push(l);
        }
        sawPicture = true;
      } else if (frame.move) {
        out.push(`${fw}: a move with no picture`);
      }
      if (isPicture && frame.showSym && !sawPicture) out.push(`${fw}: the symbol comes before its picture`);
      if (frame.lineUp) {
        const [r1, r2] = frame.lineUp.rows;
        const p1 = r1 < l ? finalPicture(scene.lines[r1]) : r1 === l ? pictureAt(line, f) : null;
        const p2 = r2 < l ? finalPicture(scene.lines[r2]) : r2 === l ? pictureAt(line, f) : null;
        if (!p1 || !p2 || p1.kind !== 'bar' || p2.kind !== 'bar' || r1 === r2) out.push(`${fw}: a plumb line joins two bars already drawn`);
        else {
          const c = R.cmp(pictureValue(p1), pictureValue(p2));
          if (frame.lineUp.claim === 'same' && c !== 0) out.push(`${fw}: the plumb line says "same" but they differ`);
          if (frame.lineUp.claim === 'greater' && c <= 0) out.push(`${fw}: the plumb line says "greater" but it is not`);
          if (runCount(p1.runs, ['taken']) + runCount(p2.runs, ['taken']) > 0 || !R.eq(barReach(p1), pictureValue(p1))) out.push(`${fw}: line up only what is left`);
        }
      }
      for (const [gl, gr] of frame.glow ?? []) {
        const p = gl < l ? finalPicture(scene.lines[gl]) : gl === l ? pictureAt(line, f) : null;
        if (!p || !p.runs.some((r) => r.id === gr)) out.push(`${fw}: lights up run ${gr} on row ${gl + 1}, which is not there`);
      }
      if (frame.ask) {
        asks++;
        const a = frame.ask;
        if (l === 0 && f === 0) out.push(`${fw}: a turn before anything is on the board`);
        if (a.choices.length < 2 || a.choices.length > 4) out.push(`${fw}: a turn needs 2 to 4 choices`);
        if (new Set(a.choices).size !== a.choices.length) out.push(`${fw}: two choices are the same`);
        if (!Number.isInteger(a.answer) || a.answer < 0 || a.answer >= a.choices.length) out.push(`${fw}: no choice works`);
        for (const text of [a.prompt, a.ifNot, ...a.choices, ...Object.values(a.replies ?? {})]) {
          if (FORBIDDEN.test(text)) out.push(`${fw}: a turn uses a word we never use`);
        }
        for (const [k, br] of Object.entries(a.breaks ?? {})) {
          const bw = `${fw}, breakage for choice ${Number(k) + 1}`;
          if (Number(k) === a.answer || Number(k) < 0 || Number(k) >= a.choices.length) out.push(`${bw}: drawn for the choice that works`);
          out.push(...pictureProblems(br.picture, bw, scene.question.shape === 'partsTotal'));
          const against = br.against <= l ? (br.against < l ? finalPicture(scene.lines[br.against]) : pictureAt(line, Math.max(0, f - 1))) : null;
          if (!against || against.kind !== 'bar') { out.push(`${bw}: compared with a bar that is not there`); continue; }
          const v = tokenValue(br.sym[0]);
          if (br.sym.length !== 1 || !v || !R.eq(v, pictureValue(br.picture)) || !fracEq(br.sym[0], runCount(br.picture.runs, ['a', 'b']), br.picture.parts)) out.push(`${bw}: its symbol does not match it`);
          const c = R.cmp(pictureValue(br.picture), pictureValue(against));
          const claim = c < 0 ? 'shorter' : c === 0 ? 'same' : 'longer';
          if (claim !== br.claim) out.push(`${bw}: it says ${br.claim} but it is ${claim}`);
        }
      }
    });

    if (isPicture) {
      const p = finalPicture(line);
      if (!p) out.push(`${where}: a picture row with no picture`);
      else {
        out.push(...symbolProblems(line, p, where));
        if (line.note) out.push(...noteProblems(line.note, line.tokens[0], where));
      }
    } else {
      if (!lineTrue(line.tokens, names)) out.push(`${where}: "${line.text}" is not true`);
    }

    if (line.kind === 'answer') {
      answers++;
      const r = line.ringAt;
      const t = r ? line.tokens[r.token] : undefined;
      if (!r || !t || t.kind === 'op') out.push(`${where}: the ring is on nothing`);
      else {
        const part = r.top ? 'n' : r.bottom ? 'd' : null;
        const written = part ? (t.kind === 'frac' ? String(t[part]) : '') : tokenText(t);
        const value = part ? (t.kind === 'frac' ? R.q(t[part]) : null) : tokenValue(t);
        if (written !== scene.answer.keyed) out.push(`${where}: the ring shows ${written}, the key is ${scene.answer.keyed}`);
        if (!value || !R.eq(value, R.q(scene.answer.value.n, scene.answer.value.d))) out.push(`${where}: the ringed value is not the answer`);
      }
      if (!line.frames.some((f) => f.ring)) out.push(`${where}: the answer is never ringed`);
      out.push(...answerStatesQuestion(scene, line, where));
    }
  });

  out.push(...drawnProblems(scene, drawn, drawnRows));
  out.push(...workingProblems(scene));
  // Comparisons are drawn on one scale, the plumb line at the value it names (wall.ts).
  if (out.length === 0) out.push(...wallProblems(scene));
  if (asks > 2) out.push(`${asks} turns; at most 2`);
  if (answers !== 1) out.push('a scene has one answer row');
  const last = scene.lines[scene.lines.length - 1];
  if (last.kind !== 'check' || !last.frames[last.frames.length - 1]?.tick) out.push('the scene ends on a ticked check');

  const want = expected(scene);
  if (!want) out.push('the question has no single answer');
  else {
    if (!R.eq(want.value, R.q(scene.answer.value.n, scene.answer.value.d))) out.push('the answer is not what the question comes to');
    if (want.written !== undefined && want.written !== scene.answer.keyed) out.push('the key is not the greater fraction as written');
  }
  if (FORBIDDEN.test(scene.title)) out.push('the title uses a word we never use');
  return out;
}

/** The answer row starts from the question: "x + y = …", "3/4 of 36 = …", "24 − 4 = …". */
function answerStatesQuestion(scene: FractionsScene, line: FracLine, where: string): string[] {
  const q = scene.question;
  const t = line.tokens;
  const op = (i: number, o: string) => t[i]?.kind === 'op' && (t[i] as { op: string }).op === o;
  let ok = false;
  switch (q.shape) {
    case 'add':
    case 'subtract':
      ok = fracEq(t[0], q.x.n, q.x.d) && op(1, q.shape === 'add' ? '+' : '−') && fracEq(t[2], q.y.n, q.y.d) && op(3, '=') && t.length === 5;
      break;
    case 'compare':
      ok = t.length === 3 && op(1, '>') && ((fracEq(t[0], q.x.n, q.x.d) && fracEq(t[2], q.y.n, q.y.d)) || (fracEq(t[0], q.y.n, q.y.d) && fracEq(t[2], q.x.n, q.x.d)));
      break;
    case 'equivalent':
      ok = t.length === 3 && fracEq(t[0], q.x.n, q.x.d) && op(1, '=') && t[2]?.kind === 'frac' && (t[2] as { d: number }).d === q.d;
      break;
    case 'ofAmount':
      ok = t.length === 5 && fracEq(t[0], q.x.n, q.x.d) && op(1, 'of') && t[2]?.kind === 'num' && (t[2] as { v: number }).v === q.total && op(3, '=');
      break;
    case 'setLeft':
      ok = t.length === 5 && t[0]?.kind === 'num' && (t[0] as { v: number }).v === q.total && op(1, '−') && op(3, '=');
      break;
    case 'equalTo':
    case 'lowest':
      ok = t.length === 3 && fracEq(t[0], q.x.n, q.x.d) && op(1, '=') && t[2]?.kind === 'frac';
      break;
    case 'whole':
      // The working's last step, ending on the ringed answer.
      ok = t.length === 5 && op(3, '=') && line.ringAt?.token === 4;
      break;
    case 'chainPair': {
      // "m − y = 9 − 3 = 6", ringed on the end.
      const [a, b] = q.ask.minus;
      ok = t.length === 9 && t[0]?.kind === 'name' && t[0].name === a && op(1, '−') && t[2]?.kind === 'name' && t[2].name === b && op(3, '=') &&
        t[4]?.kind === 'num' && op(5, '−') && t[6]?.kind === 'num' && op(7, '=') && line.ringAt?.token === 8;
      break;
    }
    case 'boxes':
    case 'missingBottom':
    case 'missingTop':
    case 'midpoint': {
      const name = q.shape === 'midpoint' ? q.name : 'n';
      ok = t.length === 3 && t[0]?.kind === 'name' && t[0].name === name && op(1, '=') && line.ringAt?.token === 2;
      break;
    }
    case 'repeat':
      ok = t.length === 3 && fracEq(t[0], q.x.n * q.times, q.x.d) && op(1, '=') && t[2]?.kind === 'frac' && (t[2] as { d: number }).d === q.d;
      break;
    case 'between':
      ok = t.length === 5 && fracEq(t[0], q.lo.n, q.lo.d) && op(1, '<') && op(3, '<') && fracEq(t[4], q.hi.n, q.hi.d) && line.ringAt?.token === 2;
      break;
    case 'spread': {
      // The greatest take away the smallest, ringed on what is left.
      const [G, S] = spreadEnds(q.options);
      ok = t.length === 5 && fracEq(t[0], G.n, G.d) && op(1, '−') && fracEq(t[2], S.n, S.d) && op(3, '=') && line.ringAt?.token === 4;
      break;
    }
    case 'extreme': {
      // The winner first, then choices or a landmark, one sign throughout, the winner ringed.
      const sign = q.pick === 'greatest' ? '>' : '<';
      const known = (x: SymToken) => q.options.some((o) => fracEq(x, o.n, o.d)) || fracEq(x, 1, 2) || (x.kind === 'num' && x.v === 1);
      ok = t.length >= 3 && t.length % 2 === 1 && t[0]?.kind === 'frac' && line.ringAt?.token === 0 &&
        t.every((x, i) => (i % 2 === 1 ? op(i, sign) : known(x)));
      break;
    }
    case 'partOf': {
      // "8/24 = 1/3": the part over the whole, ringed on its lowest form.
      const pw = partWhole(q.how);
      ok = !!pw && t.length === 3 && fracEq(t[0], pw.part, pw.whole) && op(1, '=') && t[2]?.kind === 'frac' && line.ringAt?.token === 2;
      break;
    }
    case 'toMixed':
      // "57/17 = 3 6/17", ringed on the mixed number.
      ok = t.length === 3 && fracEq(t[0], q.x.n, q.x.d) && op(1, '=') && t[2]?.kind === 'mixed' && t[2].d === q.x.d && line.ringAt?.token === 2;
      break;
    case 'toImproper': {
      // "3 2/5 = 17/5" or "4 = 12/3" ringed on the fraction; "129/19 = 6 15/19" ringed on its top.
      const given = (x: SymToken | undefined) => (q.n > 0
        ? x?.kind === 'mixed' && x.w === q.whole && x.n === q.n && x.d === q.d
        : x?.kind === 'num' && x.v === q.whole);
      ok = q.ask === 'top'
        ? t.length === 3 && t[0]?.kind === 'frac' && t[0].d === q.d && op(1, '=') && given(t[2]) && line.ringAt?.token === 0 && !!line.ringAt.top
        : t.length === 3 && given(t[0]) && op(1, '=') && t[2]?.kind === 'frac' && t[2].d === q.d && line.ringAt?.token === 2 && !line.ringAt.top;
      break;
    }
    case 'partsTotal': {
      // "3/5 = 27/45", ringed on the number asked for, the two numbers making the total.
      const f = t[2];
      ok = t.length === 3 && fracEq(t[0], q.x.n, q.x.d) && op(1, '=') && f?.kind === 'frac' && f.n + f.d === q.total &&
        line.ringAt?.token === 2 && (q.ask === 'top' ? !!line.ringAt.top : !!line.ringAt.bottom);
      break;
    }
  }
  return ok ? [] : [`${where}: the answer row does not start from the question`];
}

/**
 * A comparison anyone can see at a glance: the same bottom (compare the tops), the same top
 * (compare the bottoms), or a fraction against 1 (its top against its bottom) or one half
 * (twice its top against its bottom).
 */
function evident(a: SymToken, b: SymToken): boolean {
  const one = (x: SymToken) => x.kind === 'num' && x.v === 1;
  const half = (x: SymToken) => fracEq(x, 1, 2);
  if (a.kind === 'frac' && b.kind === 'frac') return a.d === b.d || a.n === b.n || half(a) || half(b);
  return (one(a) && b.kind === 'frac') || (one(b) && a.kind === 'frac');
}

/**
 * Greatest or smallest: before the answer, the working shows the winner beyond every other
 * choice, and shows every step the answer row states. A step is shown by a true line of
 * evident comparisons ("7/6 > 1", "9/19 < 1/2", "1/11 > 1/12 > 1/22"), or follows from a gap
 * written as "11/12 = 1 − 1/12": then the fraction is below 1, above one half when the gap is
 * evidently under one half, and the bigger of two gaps leaves the smaller fraction. Steps chain.
 */
function shownOrder(scene: FractionsScene, answerAt: number): (a: string, b: string) => boolean {
  if (answerAt < 0) return () => false;
  const key = (t: SymToken) => {
    const v = tokenValue(t);
    return v ? `${v.n}/${v.d}` : '';
  };
  const less = new Map<string, Set<string>>();
  const add = (a: string, b: string) => {
    if (!a || !b) return;
    if (!less.has(a)) less.set(a, new Set());
    less.get(a)!.add(b);
  };
  const gaps: Array<{ x: string; g: string }> = [];
  for (const l of scene.lines.slice(0, answerAt)) {
    const t = l.tokens;
    if (l.kind !== 'statement' || !lineTrue(t)) continue;
    if (t.length === 5 && t[0].kind === 'frac' && t[1].kind === 'op' && t[1].op === '=' && t[2].kind === 'num' && t[2].v === 1 &&
      t[3].kind === 'op' && t[3].op === '−' && t[4].kind === 'frac') {
      gaps.push({ x: key(t[0]), g: key(t[4]) });
      add(key(t[0]), '1/1');
      if (2 * t[4].n < t[4].d) add('1/2', key(t[0]));
      continue;
    }
    const signs = t.filter((_, i) => i % 2 === 1);
    if (t.length < 3 || t.length % 2 === 0 || signs.some((s) => s.kind !== 'op' || (s.op !== '<' && s.op !== '>'))) continue;
    if (t.some((x, i) => i % 2 === 0 && x.kind !== 'frac' && x.kind !== 'num')) continue;
    for (let i = 0; i + 2 < t.length; i += 2) {
      if (!evident(t[i], t[i + 2])) continue;
      const up = (t[i + 1] as { op: string }).op === '<';
      add(key(up ? t[i] : t[i + 2]), key(up ? t[i + 2] : t[i]));
    }
  }
  // Chain the steps, and turn gaps the other way round.
  for (let grew = true; grew;) {
    grew = false;
    const size = () => Array.from(less.values()).reduce((s, v) => s + v.size, 0);
    const before = size();
    for (const [a, bs] of Array.from(less)) for (const b of Array.from(bs)) for (const c of Array.from(less.get(b) ?? [])) add(a, c);
    for (const p of gaps) for (const r of gaps) if (less.get(p.g)?.has(r.g)) add(r.x, p.x);
    grew = size() > before;
  }
  return (a: string, b: string) => !!less.get(a)?.has(b);
}

/** The greatest and the smallest of the choices, worked out exactly. */
function spreadEnds(options: Array<{ n: number; d: number }>): [{ n: number; d: number }, { n: number; d: number }] {
  const c = (a: { n: number; d: number }, b: { n: number; d: number }) => R.cmp(R.q(a.n, a.d), R.q(b.n, b.d));
  return [options.reduce((m, o) => (c(o, m) > 0 ? o : m)), options.reduce((m, o) => (c(o, m) < 0 ? o : m))];
}

function shownBeaten(scene: FractionsScene, answerAt: number): string[] {
  const q = scene.question;
  if (q.shape !== 'extreme' || answerAt < 0) return [];
  const lt = shownOrder(scene, answerAt);
  const key = (t: SymToken) => {
    const v = tokenValue(t);
    return v ? `${v.n}/${v.d}` : '';
  };
  const out: string[] = [];
  const want = expected(scene);
  const W = want ? `${want.value.n}/${want.value.d}` : '';
  const big = q.pick === 'greatest';
  for (const o of q.options) {
    const k = key({ kind: 'frac', n: o.n, d: o.d });
    if (k !== W && !(big ? lt(k, W) : lt(W, k))) {
      out.push('a choice is not shown beaten before the answer');
      break;
    }
  }
  const t = scene.lines[answerAt].tokens;
  for (let i = 0; i + 2 < t.length; i += 2) {
    if (!(big ? lt(key(t[i + 2]), key(t[i])) : lt(key(t[i]), key(t[i + 2])))) {
      out.push('the answer row says more than the working shows');
      break;
    }
  }
  return out;
}

/** The like-pieces renaming a comparison uses, written or drawn before it is used. */
function renamedBefore(scene: FractionsScene, upto: number, t: SymToken): boolean {
  for (let l = 0; l < upto; l++) {
    const line = scene.lines[l];
    if (line.kind === 'picture' && line.tokens.length === 1 && fracEq(line.tokens[0], (t as { n: number }).n, (t as { d: number }).d)) return true;
    const last = line.tokens[line.tokens.length - 1];
    if (line.kind === 'statement' && last && JSON.stringify(last) === JSON.stringify(t) && line.tokens.some((x) => x.kind === 'op' && x.op === '=')) return true;
  }
  return false;
}

/**
 * Rules on the working itself, beyond each line being true:
 *   compare     the comparison is made with like pieces (one bottom), the two sides are the
 *               question's fractions, greater first, and each renaming is shown before it.
 *   renaming    written multiplying (pieces too thin to draw) uses one number for the top and
 *               the bottom, starts from the fraction drawn above it and reaches the answer.
 *   whole       when the known part is "the rest", the rest is worked out (the whole take
 *               away the named parts) before the known amount is shared out.
 */
export function workingProblems(scene: FractionsScene): string[] {
  const q = scene.question;
  const out: string[] = [];
  const answerAt = scene.lines.findIndex((l) => l.kind === 'answer');
  if (q.shape === 'compare') {
    const c = R.cmp(R.q(q.x.n, q.x.d), R.q(q.y.n, q.y.d));
    const [G, S] = c > 0 ? [q.x, q.y] : [q.y, q.x];
    const at = scene.lines.findIndex((l, i) => {
      if (l.kind !== 'statement' || i > answerAt || l.tokens.length !== 3) return false;
      const [a, o, b] = l.tokens;
      return a.kind === 'frac' && b.kind === 'frac' && o.kind === 'op' && o.op === '>' && a.d === b.d &&
        R.eq(R.q(a.n, a.d), R.q(G.n, G.d)) && R.eq(R.q(b.n, b.d), R.q(S.n, S.d));
    });
    if (at < 0) out.push('the comparison is not made with like pieces of the two fractions');
    else if (!renamedBefore(scene, at, scene.lines[at].tokens[0]) || !renamedBefore(scene, at, scene.lines[at].tokens[2])) out.push('the like pieces are used before they are shown');
  }
  if (q.shape === 'equivalent' || q.shape === 'equalTo' || q.shape === 'lowest' || q.shape === 'repeat') {
    const times = scene.lines
      .map((l, i) => ({ l, i }))
      .filter(({ l }) => l.kind === 'statement' && l.tokens.length === 5 && l.tokens[1].kind === 'op' && (l.tokens[1] as { op: string }).op === '×');
    if (times.length > 0) {
      const ans = answerAt >= 0 ? scene.lines[answerAt].tokens[2] : undefined;
      const num = (t: SymToken | undefined) => (t && t.kind === 'num' ? t.v : NaN);
      const [b, tp] = times;
      // The fraction it starts from: the nearest line above that ends on one (a picture's symbol, a statement's result).
      const above = b ? scene.lines.slice(0, b.i).filter((l) => l.kind === 'picture' || l.kind === 'statement').pop() : undefined;
      const from = above?.tokens[above.tokens.length - 1];
      const ok = times.length === 2 && tp.i === b.i + 1 && !!ans && ans.kind === 'frac' && !!from && from.kind === 'frac' &&
        num(b.l.tokens[0]) === from.d && num(tp.l.tokens[0]) === from.n &&
        num(b.l.tokens[2]) === num(tp.l.tokens[2]) &&
        num(b.l.tokens[4]) === ans.d && num(tp.l.tokens[4]) === ans.n;
      if (!ok) out.push('the written multiplying does not use one number for the top and the bottom of the fraction above');
    }
  }
  if (q.shape === 'between' || q.shape === 'midpoint') {
    // Like pieces, in order, before the answer: "8/24 < 17/24 < 21/24".
    const ends = q.shape === 'between' ? [q.lo, q.hi] : [q.a, q.b];
    const want = expected(scene);
    const at = scene.lines.findIndex((l, i) => {
      const t = l.tokens;
      if (l.kind !== 'statement' || i > answerAt || t.length !== 5 || !want) return false;
      const fs = [t[0], t[2], t[4]];
      if (fs.some((f) => f.kind !== 'frac') || !(t[1].kind === 'op' && t[1].op === '<' && t[3].kind === 'op' && t[3].op === '<')) return false;
      const [a, m, b] = fs as Array<{ n: number; d: number }>;
      return a.d === m.d && m.d === b.d && R.eq(R.q(a.n, a.d), R.q(ends[0].n, ends[0].d)) && R.eq(R.q(m.n, m.d), want.value) && R.eq(R.q(b.n, b.d), R.q(ends[1].n, ends[1].d));
    });
    if (at < 0) out.push('the ends and the answer are not lined up in like pieces');
    else {
      const t = scene.lines[at].tokens;
      const middleShown = q.shape === 'midpoint' || renamedBefore(scene, at, t[2]);
      if (!renamedBefore(scene, at, t[0]) || !renamedBefore(scene, at, t[4]) || !middleShown) out.push('the like pieces are used before they are shown');
    }
  }
  if (q.shape === 'missingBottom') {
    // The tops are added (and shared over the wholes) before the bottom is drawn.
    const sum = q.tops.reduce((s, t) => s + t, 0);
    const added = JSON.stringify([...q.tops.flatMap((t, i) => (i === 0 ? [{ kind: 'num', v: t }] : [{ kind: 'op', op: '+' }, { kind: 'num', v: t }])), { kind: 'op', op: '=' }, { kind: 'num', v: sum }]);
    const addAt = scene.lines.findIndex((l) => l.kind === 'statement' && JSON.stringify(l.tokens) === added);
    const drawAt = scene.lines.findIndex((l) => l.frames.some((f) => f.move?.kind === 'draw'));
    if (addAt < 0 || addAt > drawAt) out.push('the tops are not added before the bottom is found');
  }
  if (q.shape === 'missingTop') {
    const left = JSON.stringify([{ kind: 'num', v: q.to.whole }, { kind: 'op', op: '−' }, { kind: 'num', v: q.whole }, { kind: 'op', op: '=' }, { kind: 'num', v: q.to.whole - q.whole }]);
    const at = scene.lines.findIndex((l) => l.kind === 'statement' && JSON.stringify(l.tokens) === left);
    const drawAt = scene.lines.findIndex((l) => l.frames.some((f) => f.move?.kind === 'draw'));
    if (at < 0 || at > drawAt) out.push('the whole numbers are not taken away first');
    const k = q.to.whole - q.whole;
    if (k > 1) {
      // The wholes left are written as pieces, then the extra pieces added, before the answer.
      const seq = (...ts: unknown[]) => JSON.stringify(ts);
      const row = (want: string) => scene.lines.findIndex((l) => l.kind === 'statement' && JSON.stringify(l.tokens) === want);
      const timesAt = row(seq({ kind: 'num', v: k }, { kind: 'op', op: '×' }, { kind: 'num', v: q.d }, { kind: 'op', op: '=' }, { kind: 'num', v: k * q.d }));
      const plusAt = row(seq({ kind: 'num', v: k * q.d }, { kind: 'op', op: '+' }, { kind: 'num', v: q.to.n }, { kind: 'op', op: '=' }, { kind: 'num', v: k * q.d + q.to.n }));
      if (!(at < timesAt && timesAt < plusAt && plusAt < answerAt)) out.push('the wholes left are not counted in pieces before the answer');
    }
  }
  if (q.shape === 'extreme') out.push(...shownBeaten(scene, answerAt));
  if (q.shape === 'chainPair') {
    // Each unknown is found ("y = 3") before the answer uses it, and the first is reached by
    // dividing the top and the bottom by one number.
    const v = namesOf(q);
    const found = (name: string) => scene.lines.findIndex((l, i) => i < answerAt && l.kind === 'statement' && l.tokens.length === 3 &&
      l.tokens[0].kind === 'name' && l.tokens[0].name === name && l.tokens[2].kind === 'num');
    if (q.slots.some((s) => found(s.name) < 0)) out.push('an unknown is used before it is found');
    const g = q.x.d / q.slots[0].d;
    const first = v?.[q.slots[0].name];
    const seq = (a: number, b: number, c: number) => JSON.stringify([{ kind: 'num', v: a }, { kind: 'op', op: '÷' }, { kind: 'num', v: b }, { kind: 'op', op: '=' }, { kind: 'num', v: c }]);
    const row = (want: string) => scene.lines.findIndex((l) => l.kind === 'statement' && JSON.stringify(l.tokens) === want);
    const bAt = Number.isInteger(g) ? row(seq(q.x.d, g, q.slots[0].d)) : -1;
    const tAt = Number.isInteger(g) && first ? row(seq(q.x.n, g, first.n)) : -1;
    if (bAt < 0 || tAt < 0 || tAt !== bAt + 1 || tAt > found(q.slots[0].name)) out.push('the top and the bottom are not divided by one number');
  }
  if (q.shape === 'boxes') {
    // The wholes are added first, and what is left made into pieces.
    const ws = q.parts.filter((p) => p.whole > 0).map((p) => p.whole);
    const sum = ws.reduce((s, w) => s + w, 0);
    const want = JSON.stringify([...ws.flatMap((w, i) => (i === 0 ? [{ kind: 'num', v: w }] : [{ kind: 'op', op: '+' }, { kind: 'num', v: w }])), { kind: 'op', op: '=' }, { kind: 'num', v: sum }]);
    const addAt = scene.lines.findIndex((l) => l.kind === 'statement' && JSON.stringify(l.tokens) === want);
    const drawAt = scene.lines.findIndex((l) => l.frames.some((f) => f.move?.kind === 'draw'));
    if (addAt < 0 || addAt > drawAt) out.push('the whole numbers are not added first');
  }
  if (q.shape === 'spread') {
    // The greatest and the smallest are shown, then taken away in like pieces shown before.
    const [G, S] = spreadEnds(q.options);
    const lt = shownOrder(scene, answerAt);
    const k = (f: { n: number; d: number }) => { const v = R.q(f.n, f.d); return `${v.n}/${v.d}`; };
    if (q.options.some((o) => (k(o) !== k(G) && !lt(k(o), k(G))) || (k(o) !== k(S) && !lt(k(S), k(o))))) out.push('the greatest and the smallest are not shown before the answer');
    const at = scene.lines.findIndex((l, i) => {
      const t = l.tokens;
      return i < answerAt && l.kind === 'statement' && t.length === 5 && t[0].kind === 'frac' && t[2].kind === 'frac' && t[4].kind === 'frac' &&
        t[1].kind === 'op' && t[1].op === '−' && t[0].d === t[2].d && t[2].d === t[4].d && k(t[0]) === k(G) && k(t[2]) === k(S);
    });
    if (at < 0) out.push('the take-away is not made with like pieces');
    else if (!renamedBefore(scene, at, scene.lines[at].tokens[0]) || !renamedBefore(scene, at, scene.lines[at].tokens[2])) out.push('the like pieces are used before they are shown');
  }
  if (q.shape === 'partsTotal') {
    // The parts are added, then the total shared over them, then the top and the bottom built from one part.
    const per = (q.x.n + q.x.d) > 0 ? q.total / (q.x.n + q.x.d) : NaN;
    const seq = (...ts: unknown[]) => JSON.stringify(ts);
    const num = (v: number) => ({ kind: 'num', v });
    const row = (want: string) => scene.lines.findIndex((l) => l.kind === 'statement' && JSON.stringify(l.tokens) === want);
    const addAt = row(seq(num(q.x.n), { kind: 'op', op: '+' }, num(q.x.d), { kind: 'op', op: '=' }, num(q.x.n + q.x.d)));
    const shareAt = scene.lines.findIndex((l) => l.frames.some((f) => f.move?.kind === 'count'));
    if (addAt < 0 || shareAt < 0 || addAt > shareAt) out.push('the parts are not added before the total is shared');
    const topAt = row(seq(num(q.x.n), { kind: 'op', op: '×' }, num(per), { kind: 'op', op: '=' }, num(q.x.n * per)));
    const bottomAt = row(seq(num(q.x.d), { kind: 'op', op: '×' }, num(per), { kind: 'op', op: '=' }, num(q.x.d * per)));
    if (topAt < shareAt || bottomAt < shareAt || topAt > answerAt || bottomAt > answerAt) out.push('the top and the bottom are not built from one part');
  }
  if (q.shape === 'partOf' && (q.how.kind === 'time' || q.how.kind === 'left')) {
    // The part and the whole are worked out (in minutes; what is still to come) before the first picture.
    const how = q.how;
    const seq = (a: number, o: string, b: number, c: number) => JSON.stringify([{ kind: 'num', v: a }, { kind: 'op', op: o }, { kind: 'num', v: b }, { kind: 'op', op: '=' }, { kind: 'num', v: c }]);
    const want = how.kind === 'left'
      ? [seq(how.all, '−', how.done, how.all - how.done)]
      : [
        ...(how.h === 1 ? [seq(60, '+', how.m, 60 + how.m)] : [seq(how.h, '×', 60, how.h * 60), seq(how.h * 60, '+', how.m, how.h * 60 + how.m)]),
        seq(how.of, '×', 60, how.of * 60),
      ];
    const firstPicture = scene.lines.findIndex((l) => l.kind === 'picture');
    const at = want.map((w) => scene.lines.findIndex((l) => l.kind === 'statement' && JSON.stringify(l.tokens) === w));
    if (at.some((i) => i < 0 || (firstPicture >= 0 && i > firstPicture))) out.push('the part and the whole are not worked out before they are drawn');
  }
  if (q.shape === 'toMixed' || q.shape === 'toImproper') {
    // The wholes are made into pieces (and the left over, or the extra pieces, worked out) before the answer.
    const seq = (...ts: unknown[]) => JSON.stringify(ts);
    const num = (v: number) => ({ kind: 'num', v });
    const row = (want: string) => scene.lines.findIndex((l, i) => i < answerAt && l.kind === 'statement' && JSON.stringify(l.tokens) === want);
    const steps: string[] = [];
    if (q.shape === 'toMixed' && q.x.d > 0) {
      const w = Math.floor(q.x.n / q.x.d);
      steps.push(seq(num(q.x.d), { kind: 'op', op: '×' }, num(w), { kind: 'op', op: '=' }, num(w * q.x.d)));
      steps.push(seq(num(q.x.n), { kind: 'op', op: '−' }, num(w * q.x.d), { kind: 'op', op: '=' }, num(q.x.n - w * q.x.d)));
    }
    if (q.shape === 'toImproper') {
      steps.push(seq(num(q.whole), { kind: 'op', op: '×' }, num(q.d), { kind: 'op', op: '=' }, num(q.whole * q.d)));
      if (q.n > 0) steps.push(seq(num(q.whole * q.d), { kind: 'op', op: '+' }, num(q.n), { kind: 'op', op: '=' }, num(q.whole * q.d + q.n)));
    }
    const at = steps.map(row);
    if (at.some((i) => i < 0) || at.some((i, k) => k > 0 && i < at[k - 1])) out.push('the wholes are not made into pieces before the answer');
  }
  if (q.shape === 'whole' && q.known.rest) {
    const want = JSON.stringify([{ kind: 'frac', n: q.d, d: q.d }, ...q.shown.flatMap((p) => [{ kind: 'op', op: '−' }, { kind: 'frac', n: p.n, d: q.d }]), { kind: 'op', op: '=' }, { kind: 'frac', n: q.known.n, d: q.d }]);
    const restAt = scene.lines.findIndex((l) => l.kind === 'statement' && JSON.stringify(l.tokens) === want);
    const sharedAt = scene.lines.findIndex((l) => l.frames.some((f) => f.move?.kind === 'count'));
    if (restAt < 0 || sharedAt < 0 || restAt > sharedAt) out.push('the rest is not worked out before it is shared');
  }
  return out;
}
