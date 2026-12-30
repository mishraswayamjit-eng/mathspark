/**
 * The truth rules for sequence strip scenes (design section 4). Returns a list of
 * problems; an empty list means the scene may be shown. The unit tests run this over
 * every bank question the board serves, and the registry runs it again before a child
 * sees a scene.
 *
 * Written apart from the generator (build.ts, rule.ts): it reads the rule off the
 * question's own printed terms again with its own closed forms, and works every value
 * out from them, never from the frames.
 *
 *    1. the scene is a sequence scene in a known mode;
 *    2. box ids are unique, places rise; a given box prints the question's term at that
 *       place and its value is that print read exactly;
 *    3. the rule reproduces every given term (add a + (p − 1)d, multiply a·r^(p − 1),
 *       growing: the jumps change by the same step), not just the last two;
 *    4. enough terms establish it (add 3, or a stated jump; multiply 3 with two
 *       neighbours, and with only 3 the narration says the rule comes from doubling
 *       (or multiplying or dividing by r) each time, as the lesson states it;
 *       growing 4 in a row), and no other rule fits every given term with a different
 *       value at any box;
 *    5. every arc joins neighbours and to = from op by exactly; its label prints that;
 *    6. odd mode: exactly the arcs touching the odd box break the rule and are drawn as
 *       breaking; its replacement makes every jump equal; no other single box does;
 *    7. every jumps-row chip equals its arc's amount (or the chip before it and its
 *       little arc); every little arc is the exact difference of its chips and all of
 *       them equal the rule's step;
 *    8. every box (but the odd one) equals the rule's value at its place, by the closed
 *       form; a filled box is filled once, from a row that comes to its value;
 *    9. a squeezed run counts to − from jumps; its total is jumps × the jump, and the
 *       target is the start plus that total;
 *   10. sums: each rainbow joins places i and n + 1 − i and its total is the two boxes
 *       added, the same for every pair; the middle (odd n) is half a pair; the total is
 *       every term added one by one, and equals pairs × pair total (+ the middle);
 *   11. a counted sum's last term is on the sequence at place n;
 *   12. middle out: the count is odd, the middle box is the average, the asked end is
 *       (n − 1) ÷ 2 jumps away;
 *   13. every row is exactly true, in the usual order, with exact fractions;
 *   14. every number in a row comes from something on the board at that moment (a box,
 *       an arc, a chip, a rainbow, a shown tag, the jumps between two boxes, a number
 *       the question states, an earlier row), and a copy equals what it copies; the
 *       only numbers from nothing are the method's 1 and 2; every token is shown once;
 *   15. nothing is rounded (exact values; a decimal printed in 6 places or fewer);
 *   16. the answer boxes (or the total) print the scene's expected answer;
 *   17. the scene ends on a ticked check or a ringed answer, with at least one check;
 *   18. at most two turns, each with one answer and different choices; replies and
 *       miss-plays only for other choices, every miss-play's number worked out exactly;
 *       at most 8 things move at once; spoken lines use no maths symbols and never a
 *       word a child must not hear from us.
 *   22. built (number round three): each printed term taken apart again here (a number times
 *       itself or times itself twice, a top over a bottom, a digit written so many times); each
 *       row is shown by three printed terms or more and goes up by one step, the one the scene
 *       states; every box is what its rows make, printed that way ("8/4"); every chip sits under
 *       its box with its row's value there, read off a printed box or worked out from the chip
 *       before it in its row (by a little arc of the row's step, unless the row stays the same);
 *       a box is filled from a row of its chips (times) or from its two chips (top and bottom,
 *       digit and count); and any other rule that fits the printed terms agrees on every box.
 *   23. steps from a start written with a letter (number round three): only for a far term, never
 *       with a counted number; the start is the other kind from what is counted (so the 1st is 1
 *       away), the strip is 1, 3, 5, … (1 away, then 2 apart), the strip's first words call the
 *       start the start and say each step is more (after) or less (before) than it, and the
 *       answer is said as that many more (less) than the start.
 *   24. prime jumps (number round three, growing mode): five printed terms or more in a row from
 *       the 1st; every jump goes the same way and is a whole number; the jumps are prime numbers
 *       in order with none left out (tested here by trial division); the scene's rule starts on
 *       the first jump; no other rule (add, multiply, growing) fits the printed terms; there are
 *       no little arcs; the jumps row is every jump in order, each a prime and the next prime
 *       after the chip before it; the scene says they are the prime numbers, and says each new
 *       jump as the next prime after the one before.
 * Rule 19 (the lesson's own notes, jumps row and values agree) is checked where the
 * lesson is read (fromLesson.ts).
 */

import { cursorsOf } from '../scene';
import { add, cmp, div, eq, isZero, mul, q, sub, type Q } from '../build/rational';
import { sequenceBoardAt } from './state';
import { lineSource, type SeqArc, type SeqBox, type SeqFrame, type SequenceScene } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;
const SYMBOLS = /[×÷=+−*/<>≠✓]/;
const MODES = new Set(['fill', 'growing', 'far', 'sum', 'odd', 'middle', 'built']);
const MAX_MOVING = 8;

export function sequenceProblems(scene: SequenceScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

// ── Reading numbers, on its own ───────────────────────────────────────────────

/** A printed number read exactly: "12", "0.001", "7/2". Null otherwise. */
function read(text: string): Q | null {
  let m = /^(\d{1,7})\/(\d{1,2})$/.exec(text);
  if (m) return Number(m[2]) === 0 ? null : q(Number(m[1]), Number(m[2]));
  m = /^(\d{1,7})(?:\.(\d{1,6}))?$/.exec(text);
  if (!m) return null;
  const places = (m[2] ?? '').length;
  return q(Number(m[1] + (m[2] ?? '')), 10 ** places);
}

function pow(r: Q, k: number): Q {
  let v = q(1);
  for (let i = 0; i < k; i++) v = mul(v, r);
  return v;
}

/** Evaluate a row's tokens (numbers, + − × ÷ and brackets) in the usual order. */
function evaluate(texts: string[]): Q {
  let i = 0;
  const peek = () => texts[i];
  const atom = (): Q => {
    const t = texts[i++];
    if (t === '(') {
      const v = sum();
      if (texts[i++] !== ')') throw new Error('an unclosed bracket');
      return v;
    }
    const v = t === undefined ? null : read(t);
    if (!v) throw new Error(`"${t}" is not a number`);
    return v;
  };
  const product = (): Q => {
    let v = atom();
    while (peek() === '×' || peek() === '÷') {
      const op = texts[i++];
      const w = atom();
      if (op === '÷' && isZero(w)) throw new Error('division by zero');
      v = op === '×' ? mul(v, w) : div(v, w);
    }
    return v;
  };
  const sum = (): Q => {
    let v = product();
    while (peek() === '+' || peek() === '−') {
      const op = texts[i++];
      const w = product();
      v = op === '+' ? add(v, w) : sub(v, w);
    }
    return v;
  };
  const v = sum();
  if (i !== texts.length) throw new Error('a stray token');
  return v;
}

function opApply(op: string, a: Q, b: Q): Q {
  if (op === '+') return add(a, b);
  if (op === '−') return sub(a, b);
  if (op === '×') return mul(a, b);
  if (op === '÷') return div(a, b);
  throw new Error('an unknown op ' + op);
}

function ord(k: number): string {
  const t = k % 100;
  if (t >= 11 && t <= 13) return k + 'th';
  return k % 10 === 1 ? k + 'st' : k % 10 === 2 ? k + 'nd' : k % 10 === 3 ? k + 'rd' : k + 'th';
}

// ── The rule, worked out again from the printed terms ────────────────────────

interface Closed {
  kind: 'add' | 'multiply' | 'growing' | 'built' | 'primes';
  at: (p: number) => Q;
}

// ── Prime jumps (rule 24), worked out again on its own ──────────────────────

function primeHere(n: number): boolean {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let k = 2; k * k <= n; k++) if (n % k === 0) return false;
  return true;
}

function primeAfter(n: number): number {
  let k = n + 1;
  while (!primeHere(k)) k++;
  return k;
}

/** Rule 24's reading of the printed terms: the prime jumps, again, or null. */
function primesOf(terms: Array<{ pos: number; value: Q }>, bad: (msg: string) => void): Closed | null {
  const t = [...terms].sort((a, b) => a.pos - b.pos);
  let run = 0;
  while (run < t.length && t[run].pos === run + 1) run++;
  if (run < 5) { bad('prime jumps need five printed terms in a row from the 1st'); return null; }
  const jumps = t.slice(1, run).map((x, i) => sub(x.value, t[i].value));
  const up = jumps[0].n > 0;
  if (jumps.some((j) => j.d !== 1 || j.n === 0 || (j.n > 0) !== up)) { bad('the prime jumps do not all go one way in whole numbers'); return null; }
  const sizes = jumps.map((j) => Math.abs(j.n));
  if (!primeHere(sizes[0]) || sizes.some((s, i) => i > 0 && s !== primeAfter(sizes[i - 1]))) { bad('the jumps are not the prime numbers in order'); return null; }
  const a = t[0].value;
  const first = sizes[0];
  return {
    kind: 'primes',
    at: (p) => {
      let v = a;
      let j = first;
      for (let k = 1; k < p; k++) { v = up ? add(v, q(j)) : sub(v, q(j)); j = primeAfter(j); }
      return v;
    },
  };
}

// ── Built mode (rule 22), worked out again on its own ───────────────────────

type BuiltMaker = 'square' | 'cube' | 'frac' | 'repdigit';
const BUILT_ROWS: Record<string, number> = { square: 1, cube: 1, frac: 2, repdigit: 2 };

/** A printed term's row values under a maker, by plain arithmetic, or null. */
function takeApart(maker: BuiltMaker, text: string): number[] | null {
  if (maker === 'frac') {
    const m = /^(\d+)\/(\d+)$/.exec(text);
    return m ? [Number(m[1]), Number(m[2])] : null;
  }
  if (maker === 'repdigit') {
    if (!/^[1-9]+$/.test(text) || text.split('').some((c) => c !== text[0])) return null;
    return [Number(text[0]), text.length];
  }
  if (!/^\d+$/.test(text)) return null;
  const v = Number(text);
  for (let x = 1; x * x <= v; x++) if ((maker === 'square' ? x * x : x * x * x) === v) return [x];
  return null;
}

/** The print a maker gives row values, or null when they make nothing. */
function putTogether(maker: BuiltMaker, vals: number[]): string | null {
  const [a, b] = vals;
  if (vals.some((v) => !Number.isInteger(v) || v < 1)) return null;
  if (maker === 'square') return String(a * a);
  if (maker === 'cube') return String(a * a * a);
  if (maker === 'frac') return b <= 12 ? `${a}/${b}` : null;
  return a <= 9 && b <= 7 ? String(a).repeat(b) : null;
}

interface BuiltRead { maker: BuiltMaker; row: (r: number, p: number) => number; print: (p: number) => string | null }

/** Rule 22's reading of the printed terms: the rows, again, or a list of problems. */
function readBuilt(scene: SequenceScene, bad: (msg: string) => void): BuiltRead | null {
  const b = scene.built;
  if (!b || !(b.maker in BUILT_ROWS)) { bad('built mode needs a maker'); return null; }
  const maker = b.maker as BuiltMaker;
  const n = BUILT_ROWS[maker];
  if (b.rows.length !== n) { bad(`a ${maker} term is made from ${n} row${n > 1 ? 's' : ''}`); return null; }
  if (scene.rule.kind !== 'built') bad('built mode and the built rule go together');
  const parts = scene.given.map((g) => ({ pos: g.pos, vals: takeApart(maker, g.text) }));
  if (parts.some((x) => !x.vals)) { bad(`a printed term is not made that way (${maker})`); return null; }
  if (parts.length < 3) { bad('fewer than three printed terms show the rows'); return null; }
  const firsts: number[] = [];
  const steps: number[] = [];
  for (let r = 0; r < n; r++) {
    const pts = parts.map((x) => ({ pos: x.pos, v: x.vals![r] })).sort((x, y) => x.pos - y.pos);
    const step = (pts[1].v - pts[0].v) / (pts[1].pos - pts[0].pos);
    const first = pts[0].v - (pts[0].pos - 1) * step;
    if (!Number.isInteger(step) || pts.some((x) => x.v !== first + (x.pos - 1) * step)) { bad(`row ${r + 1} does not go up by the same whole step`); return null; }
    if (!eq(b.rows[r].first, q(first)) || !eq(b.rows[r].step, q(step))) bad(`the scene states row ${r + 1} differently`);
    firsts.push(first);
    steps.push(step);
  }
  const row = (r: number, p: number) => firsts[r] + (p - 1) * steps[r];
  const print = (p: number) => putTogether(maker, Array.from({ length: n }, (_, r) => row(r, p)));
  return { maker, row, print };
}

/** Each rule that fits all the terms, with enough terms to count (rule 4). */
function rulesOf(terms: Array<{ pos: number; value: Q }>, stated?: Q): Closed[] {
  const t = [...terms].sort((a, b) => a.pos - b.pos);
  const out: Closed[] = [];
  const fitsAll = (c: Closed) => t.every((x) => eq(c.at(x.pos), x.value));
  // add
  if (t.length >= 3 || (stated && t.length >= 1)) {
    const d = stated ?? div(sub(t[1].value, t[0].value), q(t[1].pos - t[0].pos));
    const a = sub(t[0].value, mul(q(t[0].pos - 1), d));
    const c: Closed = { kind: 'add', at: (p) => add(a, mul(q(p - 1), d)) };
    if (!isZero(d) && fitsAll(c)) out.push(c);
  }
  // multiply
  const k = t.findIndex((x, i) => i > 0 && x.pos === t[i - 1].pos + 1);
  if (!stated && t.length >= 3 && k > 0 && t.every((x) => x.value.n > 0)) {
    const r = div(t[k].value, t[k - 1].value);
    const a = div(t[0].value, pow(r, t[0].pos - 1));
    const c: Closed = { kind: 'multiply', at: (p) => mul(a, pow(r, p - 1)) };
    if (!eq(r, q(1)) && fitsAll(c)) out.push(c);
  }
  // growing: four or more in a row from the 1st, constant second difference
  let run = 0;
  while (run < t.length && t[run].pos === run + 1) run++;
  if (!stated && run >= 4) {
    const j1 = sub(t[1].value, t[0].value);
    const s = sub(sub(t[2].value, t[1].value), j1);
    const a = t[0].value;
    const c: Closed = {
      kind: 'growing',
      at: (p) => add(a, add(mul(q(p - 1), j1), mul(q(((p - 1) * (p - 2)) / 2), s))),
    };
    if (!isZero(s) && fitsAll(c)) out.push(c);
  }
  return out;
}

// ── The check ─────────────────────────────────────────────────────────────────

function check(scene: SequenceScene, bad: (msg: string) => void): void {
  // 1.
  if (scene.board !== 'sequence') bad('not a sequence scene');
  if (!MODES.has(scene.mode)) { bad('an unknown mode'); return; }
  const mode = scene.mode;

  // 2. Boxes.
  const boxes = new Map(scene.boxes.map((b) => [b.id, b]));
  if (boxes.size !== scene.boxes.length) bad('a box id is used twice');
  scene.boxes.forEach((b, i) => {
    if (!Number.isInteger(b.pos) || b.pos < 1) bad(`box ${b.id} has no proper place`);
    if (i > 0 && b.pos <= scene.boxes[i - 1].pos) bad('box places do not rise');
    const printed = read(b.text);
    if (!printed || !eq(printed, b.value)) bad(`box ${b.id} prints "${b.text}", which is not its value`);
  });
  const givenAt = new Map(scene.given.map((g) => [g.pos, g.text]));
  for (const b of scene.boxes) {
    if (b.given && givenAt.get(b.pos) !== b.text) bad(`box ${b.id} is not the question's ${ord(b.pos)} term`);
    if (!b.given && givenAt.has(b.pos)) bad(`box ${b.id} hides a term the question prints`);
  }
  const terms = scene.given.map((g) => {
    const v = read(g.text);
    if (!v) bad(`the question's term "${g.text}" cannot be read`);
    return { pos: g.pos, value: v ?? q(0) };
  });
  const byPos = (p: number) => scene.boxes.find((b) => b.pos === p);
  const oddBox = scene.boxes.find((b) => b.role === 'odd');
  if ((mode === 'odd') !== !!oddBox) bad('an odd box outside odd mode, or none in it');

  // 3 and 4. The rule, again.
  const stated = scene.stated?.jump;
  let closed: Closed | null = null;
  let built: BuiltRead | null = null;
  if (mode === 'built') {
    built = readBuilt(scene, bad);
    if (!built) return;
    const br = built;
    closed = { kind: 'built', at: (p) => read(br.print(p) ?? '') ?? q(-1) };
    for (const bx of scene.boxes) {
      const pr = br.print(bx.pos);
      if (!pr) bad(`the rows make no term at place ${bx.pos}`);
      else if (bx.text !== pr) bad(`box ${bx.id} prints "${bx.text}", but its rows make "${pr}"`);
    }
    for (const other of rulesOf(terms)) {
      if (scene.boxes.some((bx) => !eq(other.at(bx.pos), closed!.at(bx.pos)))) bad(`a ${other.kind} rule fits too, with different numbers`);
    }
  } else if (mode === 'middle') {
    const n = scene.count ?? 0;
    const avg = scene.stated?.average;
    const step = scene.stated?.jump;
    if (!avg || !step || n % 2 !== 1) { bad('middle out needs an odd count, an average and a step'); return; }
    const first = sub(avg, mul(q((n - 1) / 2), step));
    closed = { kind: 'add', at: (p) => add(first, mul(q(p - 1), step)) };
    if (scene.rule.kind !== 'add' || !eq(scene.rule.step, step)) bad('the rule is not the stated step');
  } else {
    const fitting = mode === 'odd' ? terms.filter((t) => t.pos !== oddBox?.pos) : terms;
    const found = rulesOf(fitting, mode === 'odd' ? undefined : stated);
    // 24. Prime jumps: read again on their own, only for a scene whose rule says primes.
    if (scene.rule.kind === 'primes') {
      if (mode !== 'growing' || stated) bad('prime jumps belong to growing mode, with no stated jump');
      const pr = primesOf(fitting, bad);
      if (pr) found.push(pr);
    }
    const mine = found.find((c) => c.kind === scene.rule.kind);
    if (!mine) { bad(`the ${scene.rule.kind} rule does not fit every given term (or too few terms show it)`); return; }
    closed = mine;
    const growingTaught = mode === 'growing';
    for (const other of found) {
      if (other === mine || (other.kind === 'growing' && !growingTaught)) continue;
      if (scene.boxes.some((b) => !eq(other.at(b.pos), mine.at(b.pos)))) bad(`a ${other.kind} rule fits too, with different numbers`);
    }
    if (mine.kind === 'multiply' && fitting.length < 4) {
      const how = eq(scene.rule.step, q(2)) ? 'doubling' : cmp(scene.rule.step, q(1)) > 0 ? 'multiplying by' : 'dividing by';
      if (!scene.lines.some((l) => l.frames.some((f) => f.say.includes('The rule comes from ' + how)))) bad(`a three-term multiply rule is not said to come from ${how} each time`);
    }
    if ((mode === 'growing') !== (mine.kind === 'growing' || mine.kind === 'primes')) bad('growing mode and the growing rule go together');
    if (mine.kind === 'primes' && found.length > 1) bad('another rule fits the printed terms too, so the jumps need not be primes');
    if (mode === 'odd' && oddBox && eq(mine.at(oddBox.pos), oddBox.value)) bad('the odd box fits the rule');
    // The scene's own statement of the rule agrees.
    const r = scene.rule;
    if (r.kind === 'add' && !eq(sub(mine.at(2), mine.at(1)), r.step)) bad('the scene states a different jump');
    if (r.kind === 'multiply' && !eq(div(mine.at(2), mine.at(1)), r.step)) bad('the scene states a different ratio');
    if (r.kind === 'growing' && (!eq(sub(mine.at(2), mine.at(1)), r.step) || !r.second || !eq(sub(sub(mine.at(3), mine.at(2)), sub(mine.at(2), mine.at(1))), r.second))) bad('the scene states different jumps');
    if (r.kind === 'primes' && (!eq(sub(mine.at(2), mine.at(1)), r.step) || r.second !== undefined)) bad('the scene states different jumps');
  }
  const at = closed.at;

  // 8. Every box but the odd one is the rule's value at its place.
  for (const b of scene.boxes) if (b !== oddBox && !eq(b.value, at(b.pos))) bad(`box ${b.id} is not the ${ord(b.pos)} term`);

  // 5, 6. Arcs.
  const arcs = new Map(scene.arcs.map((a) => [a.id, a]));
  if (arcs.size !== scene.arcs.length) bad('an arc id is used twice');
  const fixFrame = scene.lines.flatMap((l) => l.frames).find((f) => f.fix);
  const fixValue = fixFrame?.fix ? read(fixFrame.fix.text) : null;
  const chips = new Map(scene.chips.map((c) => [c.id, c]));
  for (const a of scene.arcs) {
    const amount = read(a.text.slice(1));
    if (a.text[0] !== a.op || !amount || !eq(amount, a.by) || a.by.n <= 0) bad(`arc ${a.id}: its label "${a.text}" is not ${a.op} its amount`);
    if (a.tier === 1) {
      const f = boxes.get(a.from);
      const t = boxes.get(a.to);
      if (!f || !t) { bad(`arc ${a.id} joins boxes that are not there`); continue; }
      if (t.pos !== f.pos + 1) bad(`arc ${a.id} does not join neighbours`);
      const fv = a.fixed && f === oddBox ? fixValue : f.value;
      const tv = a.fixed && t === oddBox ? fixValue : t.value;
      if (a.fixed && !fixValue) bad(`arc ${a.id} joins a fix that is never written`);
      if (fv && tv && !eq(opApply(a.op, fv, a.by), tv)) bad(`arc ${a.id}: ${a.text} does not take ${f.text} to ${t.text}`);
      const touchesOdd = !a.fixed && (f === oddBox || t === oddBox);
      if (mode === 'odd') {
        if (a.fits === touchesOdd) bad(`arc ${a.id} is drawn as ${a.fits ? 'fitting' : 'breaking'}, but it ${touchesOdd ? 'breaks' : 'fits'} the rule`);
        if (touchesOdd && fv && tv && eq(sub(tv, fv), sub(at(2), at(1)))) bad(`arc ${a.id} touches the odd box but fits`);
      } else if (!a.fits) bad(`arc ${a.id} breaks the rule outside odd mode`);
    } else {
      const f = chips.get(a.from);
      const t = chips.get(a.to);
      if (!f || !t) { bad(`arc ${a.id} joins chips that are not there`); continue; }
      if (!eq(opApply(a.op, f.value, a.by), t.value)) bad(`little arc ${a.id}: ${a.text} does not take ${f.text} to ${t.text}`);
    }
  }
  if (mode === 'odd' && oddBox) {
    // The odd box's replacement makes every jump equal, and no other single box would.
    const want = at(oddBox.pos);
    if (!fixValue || !eq(fixValue, want)) bad('the fix is not the rule\'s value');
    for (const other of scene.boxes) {
      if (other === oddBox) continue;
      const rest = terms.filter((t) => t.pos !== other.pos);
      if (rulesOf(rest).some((c) => c.kind === 'add' && !eq(c.at(other.pos), other.value))) bad(`replacing ${other.text} would also make the jumps equal`);
    }
  }

  // 7. Chips (growing).
  if (scene.chips.length > 0 && mode !== 'growing' && mode !== 'built') bad('a jumps row outside growing mode');
  for (const c of scene.chips) {
    const printed = read(c.text);
    if (!printed || !eq(printed, c.value)) bad(`chip ${c.id} prints "${c.text}", not its value`);
    if (built) {
      // 22. A chip sits under its box with its row's value there.
      const bx = c.under ? boxes.get(c.under) : undefined;
      const r = c.row ?? -1;
      if (!bx || !Number.isInteger(r) || r < 0 || r >= (scene.built?.rows.length ?? 0)) { bad(`chip ${c.id} does not sit under a box in a row`); continue; }
      if (!eq(c.value, q(built.row(r, bx.pos)))) bad(`chip ${c.id} is not row ${r + 1}'s value under ${bx.text}`);
      if (c.prev) {
        const pc = chips.get(c.prev);
        const pb = pc?.under ? boxes.get(pc.under) : undefined;
        if (!pc || !pb || pc.row !== r || pb.pos !== bx.pos - 1) bad(`chip ${c.id} does not follow the chip before it in its row`);
        const step = scene.built!.rows[r].step;
        const link = scene.arcs.find((a) => a.tier === 2 && a.from === c.prev && a.to === c.id);
        if (!isZero(step) && !link) bad(`chip ${c.id} is not joined to the chip before it`);
        if (isZero(step) && pc && !eq(pc.value, c.value)) bad(`chip ${c.id} changes in a row that stays the same`);
      } else if (!bx.given) bad(`chip ${c.id} is read off a box that is not printed`);
      continue;
    }
    if (c.arc) {
      const a = arcs.get(c.arc);
      if (!a || a.tier !== 1 || !eq(a.by, c.value)) bad(`chip ${c.id} is not a copy of its arc`);
    } else if (c.prev && scene.rule.kind === 'primes') {
      // 24. A new jump is the next prime after the chip before it.
      const pc = chips.get(c.prev);
      if (!pc || pc.value.d !== 1 || c.value.d !== 1 || c.value.n !== primeAfter(pc.value.n)) bad(`chip ${c.id} is not the next prime after the chip before it`);
    } else if (c.prev) {
      const link = scene.arcs.find((a) => a.tier === 2 && a.from === c.prev && a.to === c.id);
      if (!link) bad(`chip ${c.id} is not joined to the chip before it`);
    } else bad(`chip ${c.id} comes from nothing`);
  }
  if (mode === 'growing') {
    const second = sub(sub(at(3), at(2)), sub(at(2), at(1)));
    const down = sub(at(2), at(1)).n < 0;
    for (const a of scene.arcs.filter((x) => x.tier === 2)) {
      const signed = a.op === '+' ? a.by : sub(q(0), a.by);
      if (!eq(down ? sub(q(0), signed) : signed, second)) bad(`little arc ${a.id} is not the rule's step`);
    }
    // Every arc between boxes is that place's jump.
    for (const a of scene.arcs.filter((x) => x.tier === 1)) {
      const f = boxes.get(a.from)!;
      const jump = sub(at(f.pos + 1), at(f.pos));
      if ((jump.n > 0 ? a.op !== '+' : a.op !== '−') || !eq(a.by, jump.n > 0 ? jump : sub(q(0), jump))) bad(`arc ${a.id} is not the ${ord(f.pos)} jump`);
    }
  }

  if (scene.rule.kind === 'primes') {
    // 24. The jumps row: every jump in order, each the next prime; no little arcs; said as primes.
    if (scene.arcs.some((a) => a.tier === 2)) bad('prime jumps have no little arcs: the next prime is not a fixed step');
    const tier1 = scene.arcs.filter((a) => a.tier === 1);
    if (scene.chips.length !== tier1.length) bad('the jumps row is not every jump');
    scene.chips.forEach((c, i) => {
      if (c.value.d !== 1 || !primeHere(c.value.n)) bad(`chip ${c.id} is not a prime`);
      const before = scene.chips[i - 1];
      if (before && c.value.n !== primeAfter(before.value.n)) bad(`chip ${c.id} leaves out a prime, or comes before the chip it follows`);
    });
    const says = scene.lines.flatMap((l) => l.frames.map((f) => f.say));
    if (!says.some((s) => /\bthe prime numbers\b/i.test(s))) bad('the scene never says the jumps are the prime numbers');
    for (const c of scene.chips.filter((x) => x.prev)) {
      const pc = chips.get(c.prev!);
      const drop = scene.lines.flatMap((l) => l.frames).find((f) => f.chips?.includes(c.id));
      if (!pc || !drop || !drop.say.includes(`next prime after ${pc.text} is ${c.text}`)) bad(`chip ${c.id} is not said as the next prime after ${pc?.text ?? 'the one before'}`);
    }
  }

  if (built) {
    // 22. Every little arc joins neighbours in one row, by the row's step.
    for (const a of scene.arcs) {
      if (a.tier !== 2) { bad(`arc ${a.id}: a built strip has no arcs between its boxes`); continue; }
      const f = chips.get(a.from);
      const t = chips.get(a.to);
      const fb = f?.under ? boxes.get(f.under) : undefined;
      const tb = t?.under ? boxes.get(t.under) : undefined;
      if (!f || !t || !fb || !tb || f.row !== t.row || tb.pos !== fb.pos + 1) { bad(`little arc ${a.id} does not join neighbours in a row`); continue; }
      const step = scene.built!.rows[f.row ?? 0].step;
      const signed = a.op === '+' ? a.by : sub(q(0), a.by);
      if (!eq(signed, step)) bad(`little arc ${a.id} is not its row's step`);
    }
  }

  // 9. The squeezed run.
  if (scene.run) {
    const r = scene.run;
    const f = boxes.get(r.from);
    const t = boxes.get(r.to);
    if (!f || !t) bad('the run joins boxes that are not there');
    else {
      if (r.jumps !== t.pos - f.pos || r.jumps < 1) bad('the run does not count the jumps between its boxes');
      const d = sub(at(2), at(1));
      const each = read(r.each.slice(1));
      const total = read(r.total.slice(1));
      const sign = d.n > 0 ? '+' : '−';
      const mag = d.n > 0 ? d : sub(q(0), d);
      if (scene.rule.kind !== 'add') bad('a run needs an add rule');
      if (r.each[0] !== sign || !each || !eq(each, mag)) bad('the run\'s jump is not the rule\'s');
      if (r.total[0] !== sign || !total || !eq(total, mul(q(r.jumps), mag))) bad('the run\'s total is not jumps × the jump');
      if (!eq(t.value, add(f.value, mul(q(r.jumps), d)))) bad('the target is not the start plus the run\'s total');
    }
  }
  if ((mode === 'far') !== !!scene.run && mode !== 'sum') bad('a far term needs a run, and only a far term or a sum has one');

  // 10, 11. Sums.
  if (mode === 'sum') {
    const n = scene.count ?? 0;
    if (!Number.isInteger(n) || n < 4) { bad('a sum with no proper count'); return; }
    const last = byPos(n);
    if (!last) bad('the last term\'s box is missing');
    if (scene.rule.kind !== 'add') bad('a sum needs an add rule');
    let total = q(0);
    for (let p = 1; p <= n; p++) total = add(total, at(p));
    const S = add(at(1), at(n));
    for (const p of scene.pairs) {
      const a = boxes.get(p.a);
      const b = boxes.get(p.b);
      if (!a || !b) { bad(`pair ${p.id} joins boxes that are not there`); continue; }
      if (a.pos + b.pos !== n + 1 || a.pos >= b.pos) bad(`pair ${p.id} does not join places i and n + 1 − i`);
      if (!eq(p.sum, add(a.value, b.value)) || !eq(p.sum, S)) bad(`pair ${p.id} does not make the pair total`);
      const printed = read(p.text);
      if (!printed || !eq(printed, p.sum)) bad(`pair ${p.id} prints "${p.text}"`);
    }
    if (scene.pairs.length < 2) bad('a sum shows fewer than two pairs');
    const pairs = Math.floor(n / 2);
    const mid = scene.boxes.find((b) => b.role === 'middle');
    if (n % 2 === 1) {
      if (!mid || mid.pos !== (n + 1) / 2) bad('the middle box is not in the middle');
      if (mid && !eq(mid.value, div(S, q(2)))) bad('the middle is not half a pair');
    } else if (mid) bad('an even count has no middle');
    const viaPairs = add(mul(q(pairs), S), n % 2 === 1 ? div(S, q(2)) : q(0));
    if (!eq(viaPairs, total)) bad('pairs × pair total does not make the total');
    if (scene.expect.values.length !== 1 || !eq(scene.expect.values[0], total)) bad('the scene\'s total is not every term added');
    const tp = read(scene.expect.printed[0] ?? '');
    if (!tp || !eq(tp, total)) bad('the printed total is not the total');
    if (scene.firstN) {
      const want = scene.firstN === 'natural' ? [1, 2, 3] : scene.firstN === 'even' ? [2, 4, 6] : [1, 3, 5];
      if (scene.given.length !== 3 || scene.given.some((g, i) => g.pos !== i + 1 || g.text !== String(want[i]))) bad(`the strip is not the ${scene.firstN} numbers`);
    }
  }

  // 12. Middle out.
  if (mode === 'middle') {
    const n = scene.count ?? 0;
    const mid = scene.boxes.find((b) => b.role === 'middle');
    if (!mid || mid.pos !== (n + 1) / 2 || !scene.stated?.average || !eq(mid.value, scene.stated.average)) bad('the middle box is not the average');
    const endPos = scene.place !== undefined ? scene.place : scene.pick === 'largest' ? n : scene.pick === 'smallest' ? 1 : -1;
    if (scene.goal.boxes.length !== 1 || boxes.get(scene.goal.boxes[0])?.pos !== endPos) bad('the asked end is not the goal');
    if (scene.boxes.length !== n) bad('middle out shows a box for every number');
    // 21. From a total, to a place (round three): the average is the total shared by the count,
    // the middle box is filled from a row that divides the total by the count, the place is on the
    // strip and ringed, every box is filled, and the check adds every box back to the total.
    if (scene.place !== undefined || scene.stated?.sum !== undefined) {
      const sum = scene.stated?.sum;
      const avg = scene.stated?.average;
      if (scene.place === undefined || sum === undefined || !avg) bad('a middle from a total needs the total, the average and the place');
      else {
        if (!Number.isInteger(scene.place) || scene.place < 1 || scene.place > n) bad('the place asked for is not on the strip');
        if (!eq(mul(avg, q(n)), sum)) bad('the average times the count is not the total');
        if (scene.pick !== undefined) bad('a place and an end cannot both be asked');
        const midRow = scene.lines.findIndex((l) => l.kind === 'middle');
        const mr = scene.lines[midRow];
        const toks = mr?.tokens?.map((t) => t.text) ?? [];
        const fillsMid = mr?.frames.some((f) => (f.fill ?? []).some((x) => x.box === mid?.id));
        if (!mr || toks.join(' ') !== `${sum.n} ÷ ${n} = ${avg.n}` || !fillsMid) bad('the middle is not the total divided by the count');
        if (mr && (mr.frames[0].from?.t0 ?? []).join() !== 'q:sum') bad('the total in the middle row is not the one the question gives');
        const goalBox = boxes.get(scene.goal.boxes[0] ?? '');
        const ringed = scene.lines.some((l) => l.frames.some((f) => (f.ringBoxes ?? []).includes(goalBox?.id ?? '')));
        if (!ringed) bad('the place asked for is never ringed');
        const filledAll = scene.boxes.every((b) => b.id === mid?.id || scene.lines.some((l) => l.frames.some((f) => (f.fill ?? []).some((x) => x.box === b.id))));
        if (!filledAll) bad('stepping out from the middle leaves a box empty');
        const chk = scene.lines.filter((l) => l.kind === 'check').pop();
        const ct = chk?.tokens?.map((t) => t.text) ?? [];
        const want = [...scene.boxes.flatMap((b, i) => (i === 0 ? [b.text] : ['+', b.text])), '=', String(sum.n)];
        if (ct.join(' ') !== want.join(' ')) bad('the check does not add every box back to the total');
      }
    }
  }

  // 20. Counted from a number (round three): the even (odd) numbers before (after) it, the 1st
  // the nearest one, every printed term of that kind, 2 apart, and the target named by its place.
  if (scene.counted) {
    const ct = scene.counted;
    if (mode !== 'far') bad('only a far term is counted from a number');
    if (!Number.isInteger(ct.from) || ct.from < 1 || (ct.kind !== 'even' && ct.kind !== 'odd') || (ct.dir !== 'before' && ct.dir !== 'after')) bad('counted from a number: the number, the kind or the way is not one we know');
    const want = ct.kind === 'even' ? 0 : 1;
    // The nearest of that kind, found on its own: step from the number one at a time.
    let first = ct.from;
    do first += ct.dir === 'before' ? -1 : 1; while (Math.abs(first % 2) !== want);
    const g1 = scene.given.find((g) => g.pos === 1);
    if (!g1 || read(g1.text) === null || !eq(read(g1.text) as Q, q(first))) bad(`the 1st ${ct.kind} number ${ct.dir} ${ct.from} is ${first}, not the strip's first term`);
    for (const g of scene.given) {
      const v = read(g.text);
      if (!v || v.d !== 1 || Math.abs(v.n % 2) !== want) bad(`the printed term ${g.text} is not ${ct.kind}`);
      else if (!eq(v, q(first + (g.pos - 1) * (ct.dir === 'before' ? -2 : 2)))) bad(`the printed term ${g.text} is not the ${ord(g.pos)} ${ct.kind} number ${ct.dir} ${ct.from}`);
    }
    if (scene.rule.kind !== 'add' || !eq(scene.rule.step, q(ct.dir === 'before' ? -2 : 2))) bad(`${ct.kind} numbers ${ct.dir} a number go ${ct.dir === 'before' ? 'down' : 'up'} by 2`);
    if (scene.run && scene.run.from !== scene.boxes.find((b) => b.pos === 1)?.id) bad('counted from a number: the jumps are counted from the 1st');
  }

  // 23. Steps from a start written with a letter (number round three).
  if (scene.offsets) {
    const o = scene.offsets;
    if (mode !== 'far' || scene.counted) bad('only a far term is counted in steps from a start');
    if ((o.kind !== 'even' && o.kind !== 'odd') || (o.startKind !== 'even' && o.startKind !== 'odd') || (o.dir !== 'before' && o.dir !== 'after') || !/[A-Za-z]/.test(o.start) || !o.startSaid.trim()) {
      bad('steps from a start: the start, the kind or the way is not one we know');
    }
    if (o.startKind === o.kind) bad(`steps from a start: from an ${o.startKind} start the ${o.kind} numbers are 2 apart from the start itself, not 1 away`);
    const g = [...scene.given].sort((x, y) => x.pos - y.pos);
    if (g.length < 3 || g.some((x, i) => x.pos !== i + 1 || !eq(read(x.text) ?? q(-1), q(2 * i + 1)))) bad('steps from a start: the strip is not 1, 3, 5 away');
    if (scene.rule.kind !== 'add' || !eq(scene.rule.step, q(2))) bad('steps from a start go 2 further each time');
    const word = o.dir === 'before' ? 'less' : 'more';
    const frames = scene.lines.flatMap((l) => l.frames);
    const first = frames[0]?.say ?? '';
    if (!first.includes(`Call ${o.startSaid} the start`) || !first.includes(`1 ${word} than the start`)) bad(`steps from a start: the strip does not say each step is ${word} than the start`);
    const ring = frames.find((f) => (f.ringBoxes ?? []).length > 0);
    if (!ring || !ring.say.includes(`${word} than the start`)) bad(`steps from a start: the answer is not said as ${word} than the start`);
  }

  // 16. The expected answer.
  if (mode !== 'sum') {
    const goal = scene.goal.boxes.map((id) => boxes.get(id));
    if (goal.some((b) => !b) || goal.length === 0) bad('the goal boxes are not there');
    else {
      const want = goal.map((b) => (b === oddBox ? b!.value : at(b!.pos)));
      if (scene.expect.values.length !== want.length || want.some((v, i) => !eq(v, scene.expect.values[i]))) bad('the expected answer is not the rule\'s');
      if (scene.expect.printed.join('|') !== goal.map((b) => b!.text).join('|')) bad('the expected answer does not print as the answer boxes');
    }
  }

  walk(scene, bad, { boxes, arcs, oddBox, fixValue, at });
  for (const c of cursorsOf(scene)) sequenceBoardAt(scene, c);
}

// ── 13, 14, 17, 18: walk the frames ─────────────────────────────────────────

function walk(scene: SequenceScene, bad: (msg: string) => void, ctx: { boxes: Map<string, SeqBox>; arcs: Map<string, SeqArc>; oddBox?: SeqBox; fixValue: Q | null; at: (p: number) => Q }): void {
  const { boxes, arcs } = ctx;
  const chips = new Map(scene.chips.map((c) => [c.id, c]));
  const pairs = new Map(scene.pairs.map((p) => [p.id, p]));
  const shown = new Set<string>();
  const filled = new Set<string>();
  const tags = new Set<string>();
  const drawn = new Set<string>();
  const dropped = new Set<string>();
  const rainbows = new Set<string>();
  const ringed = new Set<string>();
  let runOpen = false;
  let struck: string | null = null;
  let fixed = false;
  let asks = 0;
  let ticks = 0;
  const tokensShown = new Map<number, Set<string>>();
  const tokenOf = (l: number, id: string) => scene.lines[l]?.tokens?.find((t) => t.id === id);
  const known = (b: SeqBox) => b.given || filled.has(b.id);

  /** The value a source stands for, or null when it is not on the board now. */
  const sourceValue = (s: string, l: number): Q | null => {
    if (s.startsWith('b:')) {
      const b = boxes.get(s.slice(2));
      return b && shown.has(b.id) && known(b) ? b.value : null;
    }
    if (s.startsWith('a:')) {
      const a = arcs.get(s.slice(2));
      return a && drawn.has(a.id) && a.fits ? a.by : null;
    }
    if (s.startsWith('c:')) {
      const c = chips.get(s.slice(2));
      return c && dropped.has(c.id) ? c.value : null;
    }
    if (s.startsWith('p:')) {
      const p = pairs.get(s.slice(2));
      return p && rainbows.has(p.id) ? p.sum : null;
    }
    if (s.startsWith('tag:')) {
      const b = boxes.get(s.slice(4));
      return b && tags.has(b.id) ? q(b.pos) : null;
    }
    if (s.startsWith('hops:')) {
      const [, x, y] = s.split(':');
      const a = boxes.get(x);
      const b = boxes.get(y);
      return a && b && shown.has(a.id) && shown.has(b.id) && b.pos > a.pos ? q(b.pos - a.pos) : null;
    }
    if (s === 'q:jump') return scene.stated?.jump ?? null;
    if (s === 'q:average') return scene.stated?.average ?? null;
    if (s === 'q:sum') return scene.stated?.sum ?? null;
    const at = lineSource(s);
    if (!at || at.line > l) return null;
    if (!tokensShown.get(at.line)?.has(at.id)) return null;
    const t = tokenOf(at.line, at.id);
    return t && t.role !== 'op' ? read(t.text) : null;
  };

  scene.lines.forEach((line, l) => {
    const where = `line ${l} (${line.kind}${line.text ? ': ' + line.text : ''})`;
    if (line.frames.length === 0) bad(`${where}: no frames`);
    const ids = (line.tokens ?? []).map((t) => t.id);
    if (line.tokens) {
      if (line.text !== line.tokens.map((t) => t.text).join(' ')) bad(`${where}: text does not match its tokens`);
      if (new Set(ids).size !== ids.length) bad(`${where}: a token id is used twice`);
      tokensShown.set(l, new Set());
      // 13. The row is true.
      const texts = line.tokens.map((t) => t.text);
      const e = texts.indexOf('=');
      if (e <= 0 || e !== texts.lastIndexOf('=') || e !== texts.length - 2) bad(`${where}: not "working = number"`);
      else {
        try {
          if (!eq(evaluate(texts.slice(0, e)), evaluate(texts.slice(e + 1)))) bad(`${where}: not true`);
        } catch (err) {
          bad(`${where}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      for (const t of line.tokens) {
        if (t.role === 'const' && t.text !== '1' && t.text !== '2') bad(`${where}: ${t.text} is written from nothing`);
        if (t.role === 'op' && !['+', '−', '×', '÷', '=', '(', ')'].includes(t.text)) bad(`${where}: a stray sign ${t.text}`);
      }
    }
    const shownHere: string[] = [];

    line.frames.forEach((frame, f) => {
      const fw = `${where} frame ${f}`;
      for (const said of [frame.say, frame.ask?.prompt, frame.ask?.ifNot, ...Object.values(frame.ask?.replies ?? {})]) {
        if (said === undefined) continue;
        if (FORBIDDEN.test(said)) bad(`${fw}: a forbidden word in "${said}"`);
        if (SYMBOLS.test(said)) bad(`${fw}: a symbol in a spoken line "${said}"`);
      }
      if (!frame.say.trim()) bad(`${fw}: says nothing`);

      // 18. At most 8 things move at once (the strip's own arrival is one stagger).
      const moving = (l === 0 && f === 0 ? 0 : frame.boxes?.length ?? 0) + (frame.arcs?.length ?? 0) + (frame.chips?.length ?? 0) + (frame.fill?.length ?? 0)
        + (frame.pairs?.length ?? 0) + (frame.tags?.length ?? 0) + (frame.ringBoxes?.length ?? 0) + (frame.run ? 1 : 0) + (frame.strike ? 1 : 0) + (frame.fix ? 1 : 0);
      if (moving > MAX_MOVING) bad(`${fw}: ${moving} things move at once`);

      for (const id of frame.boxes ?? []) {
        if (!boxes.has(id)) bad(`${fw}: shows ${id}, which is not a box`);
        if (shown.has(id)) bad(`${fw}: shows ${id} twice`);
        shown.add(id);
      }
      for (const id of frame.tags ?? []) {
        if (!shown.has(id)) bad(`${fw}: a tag on ${id}, which is not on the strip`);
        if (!scene.tagged.includes(id)) bad(`${fw}: a tag on ${id}, which is not listed`);
        tags.add(id);
      }
      if (frame.run) {
        if (!scene.run) bad(`${fw}: opens a run that the scene does not have`);
        else if (!shown.has(scene.run.from) || !shown.has(scene.run.to)) bad(`${fw}: the run opens before its boxes`);
        runOpen = true;
      }
      if (frame.runLabel && !runOpen) bad(`${fw}: labels a run that is not open`);
      for (const id of frame.chips ?? []) {
        const c = chips.get(id);
        if (!c) { bad(`${fw}: drops ${id}, which is not a chip`); continue; }
        if (dropped.has(id)) bad(`${fw}: drops ${id} twice`);
        if (c.arc && !drawn.has(c.arc)) bad(`${fw}: chip ${id} drops before its arc`);
        if (c.prev && !dropped.has(c.prev)) bad(`${fw}: chip ${id} drops before the chip it follows`);
        if (c.under && !c.prev && !shown.has(c.under)) bad(`${fw}: chip ${id} drops before its box`);
        dropped.add(id);
      }
      // A fix comes before the arcs that join it.
      if (frame.fix) {
        const fx = frame.fix;
        if (fx.box !== ctx.oddBox?.id || struck !== fx.box) bad(`${fw}: a fix on a box that is not the struck odd box`);
        const src = fx.from.length === 1 ? lineSource(fx.from[0]) : null;
        if (!src || src.line !== l || tokenOf(l, src.id)?.text !== fx.text || !(frame.show ?? []).includes(src.id)) bad(`${fw}: the fix does not come from its row`);
        fixed = true;
      }

      // Arcs read off their boxes are drawn before the row (a row may copy their label);
      // arcs whose label comes from the row's result, after it.
      const drawArcs = (ids: string[]) => { for (const id of ids) {
        const a = arcs.get(id);
        if (!a) { bad(`${fw}: draws ${id}, which is not an arc`); continue; }
        if (drawn.has(id)) bad(`${fw}: draws ${id} twice`);
        const src = frame.arcFrom?.[id];
        if (a.tier === 1) {
          const fb = boxes.get(a.from)!;
          const tb = boxes.get(a.to)!;
          if (!shown.has(fb.id) || !shown.has(tb.id)) bad(`${fw}: arc ${id} is drawn before its boxes`);
          if (a.fixed && !fixed) bad(`${fw}: arc ${id} joins a fix not yet written`);
          if (src) {
            if (src.length !== 1) bad(`${fw}: arc ${id}'s label comes from more than one place`);
            const v = sourceValue(src[0], l);
            if (!v || !eq(v, a.by)) bad(`${fw}: arc ${id}'s label is not what it comes from`);
          } else {
            // Read off its boxes: both must be known by the end of this frame.
            const willFill = (b: SeqBox) => known(b) || (frame.fill ?? []).some((x) => x.box === b.id) || (a.fixed && b === ctx.oddBox);
            if (!willFill(fb) || !willFill(tb)) bad(`${fw}: arc ${id} is read off a box we do not know`);
          }
        } else {
          if (!dropped.has(a.from) || !dropped.has(a.to)) bad(`${fw}: little arc ${id} is drawn before its chips`);
        }
        drawn.add(id);
      } };
      drawArcs((frame.arcs ?? []).filter((id) => !frame.arcFrom?.[id]));

      // 14. Row tokens, in order (a result may come from this row's own numbers).
      for (const id of frame.show ?? []) {
        const t = tokenOf(l, id);
        if (!t) { bad(`${fw}: shows ${id}, which is not on this line`); continue; }
        const sources = frame.from?.[id] ?? [];
        if (t.role === 'num') {
          if (sources.length === 0) bad(`${fw}: ${t.text} is written from nothing`);
          const values = sources.map((s) => sourceValue(s, l));
          values.forEach((v, k) => { if (!v) bad(`${fw}: ${t.text} comes from ${sources[k]}, which is not on the board`); });
          const own = sources.every((s) => lineSource(s)?.line === l);
          if (!own) {
            if (sources.length !== 1) bad(`${fw}: ${t.text} comes from more than one place`);
            else if (values[0] && (!read(t.text) || !eq(read(t.text)!, values[0]))) bad(`${fw}: ${t.text} is a copy of something that is not ${t.text}`);
          } else {
            const e = (line.tokens ?? []).findIndex((x) => x.text === '=');
            if (ids.indexOf(id) <= e) bad(`${fw}: ${t.text} comes from its own row but is not the result`);
          }
        } else if (sources.length > 0) bad(`${fw}: a ${t.role} with a source`);
        shownHere.push(id);
        tokensShown.get(l)?.add(id);
      }
      for (const k of Object.keys(frame.from ?? {})) if (!(frame.show ?? []).includes(k)) bad(`${fw}: a source for ${k}, which is not shown now`);

      drawArcs((frame.arcs ?? []).filter((id) => frame.arcFrom?.[id]));
      for (const fl of frame.fill ?? []) {
        const b = boxes.get(fl.box);
        if (!b) { bad(`${fw}: fills ${fl.box}, which is not a box`); continue; }
        if (b.given) bad(`${fw}: fills a given box`);
        if (filled.has(b.id)) bad(`${fw}: fills ${b.id} twice`);
        if (!shown.has(b.id)) bad(`${fw}: fills ${b.id} before it is on the strip`);
        const two = scene.mode === 'built' && (scene.built?.maker === 'frac' || scene.built?.maker === 'repdigit');
        if (two) {
          // 22. A top and a bottom (a digit and a count): its own two chips, both down.
          const cs = fl.from.map((s) => (s.startsWith('c:') ? chips.get(s.slice(2)) : undefined));
          const ok = cs.length === 2 && cs.every((c) => !!c && c.under === b.id && dropped.has(c.id)) && cs[0]!.row === 0 && cs[1]!.row === 1;
          if (!ok) bad(`${fw}: ${b.id} is not filled from its own two chips`);
          else if (putTogether(scene.built!.maker as BuiltMaker, cs.map((c) => c!.value.n / c!.value.d)) !== b.text) bad(`${fw}: ${b.id}'s chips do not make ${b.text}`);
          filled.add(b.id);
          continue;
        }
        if (fl.from.length !== 1) bad(`${fw}: ${b.id} is filled from more than one place`);
        const v = fl.from[0] ? sourceValue(fl.from[0], l) : null;
        if (!v || !eq(v, b.value)) bad(`${fw}: ${b.id} is filled with something that is not ${b.text}`);
        filled.add(b.id);
      }
      for (const id of frame.pairs ?? []) {
        const p = pairs.get(id);
        if (!p) { bad(`${fw}: draws ${id}, which is not a pair`); continue; }
        if (rainbows.has(id)) bad(`${fw}: draws ${id} twice`);
        const a = boxes.get(p.a);
        const b = boxes.get(p.b);
        if (!a || !b || !shown.has(a.id) || !shown.has(b.id) || !known(a) || !known(b)) bad(`${fw}: pair ${id} joins boxes we do not know yet`);
        rainbows.add(id);
      }
      if (frame.strike) {
        if (frame.strike !== ctx.oddBox?.id) bad(`${fw}: strikes a box that is not the odd one`);
        struck = frame.strike;
      }
      for (const id of frame.ringBoxes ?? []) {
        const b = boxes.get(id);
        if (!b || !shown.has(id)) bad(`${fw}: rings ${id}, which is not on the strip`);
        else if (!known(b)) bad(`${fw}: rings ${id} before its number is known`);
        if (!scene.goal.boxes.includes(id)) bad(`${fw}: rings a box that is not the answer`);
        ringed.add(id);
      }
      if (frame.ringRow && line.kind !== 'result') bad(`${fw}: rings a row that is not the answer`);
      if (frame.ringRow) ringed.add('row');
      if (frame.tick) {
        if (line.kind !== 'check') bad(`${fw}: ticks a line that is not a check`);
        ticks++;
        if (!line.tokens && scene.mode !== 'growing' && scene.mode !== 'built') bad(`${fw}: a check with no row`);
      }
      for (const s of frame.lift ?? []) {
        const ok = s === 'run' ? runOpen
          : s.startsWith('b:') ? shown.has(s.slice(2))
          : s.startsWith('a:') ? drawn.has(s.slice(2))
          : s.startsWith('c:') ? dropped.has(s.slice(2))
          : s.startsWith('p:') ? rainbows.has(s.slice(2))
          : s.startsWith('tag:') ? tags.has(s.slice(4))
          : !!lineSource(s) && sourceValue(s, l) !== null;
        if (!ok) bad(`${fw}: lights up ${s}, which is not there`);
      }

      // 18. Turns.
      if (frame.ask) {
        asks++;
        const ask = frame.ask;
        if (l === 0 && f === 0) bad(`${fw}: a turn before anything is on the board`);
        if (ask.answer < 0 || ask.answer >= ask.choices.length) bad(`${fw}: the answer is not one of the choices`);
        if (ask.choices.length < 2 || new Set(ask.choices).size !== ask.choices.length) bad(`${fw}: the choices are not different`);
        for (const c of Object.keys({ ...ask.replies, ...ask.shows }).map(Number)) {
          if (c === ask.answer || c < 0 || c >= ask.choices.length) bad(`${fw}: a reply for the choice that works`);
        }
        for (const miss of Object.values(ask.shows ?? {})) {
          if (miss.kind === 'ghostJump') {
            const fb = boxes.get(miss.from);
            const nb = boxes.get(miss.next);
            const amount = read(miss.text.slice(1));
            const lands = read(miss.lands);
            if (!fb || !nb || nb.pos !== fb.pos + 1 || !shown.has(fb.id) || !shown.has(nb.id)) bad(`${fw}: a miss-play between boxes that are not neighbours on the strip`);
            else if (!amount || !lands || !eq(opApply(miss.text[0], fb.value, amount), lands)) bad(`${fw}: the miss-play's ${miss.text} does not land on ${miss.lands}`);
            else if (eq(lands, nb.value)) bad(`${fw}: the miss-play lands on the next box after all`);
          } else {
            const r = scene.run;
            const fb = r ? boxes.get(r.from) : undefined;
            const v = read(miss.value);
            if (!r || !fb) bad(`${fw}: an overshoot with no run`);
            else if (!v || !eq(v, ctx.at(fb.pos + miss.jumps))) bad(`${fw}: the overshoot does not land on ${miss.value}`);
            else if (miss.tag !== ord(fb.pos + miss.jumps)) bad(`${fw}: the overshoot's tag is not ${ord(fb.pos + miss.jumps)}`);
          }
        }
      }
    });

    if (line.tokens) {
      const a = [...shownHere].sort();
      const b = [...ids].sort();
      if (a.length !== b.length || a.some((v, k) => v !== b[k])) bad(`${where}: not every token is shown exactly once`);
    }
  });
  if (asks > 2) bad('more than two turns');

  // 8 (fills): every box on the strip ends known (middle out leaves the boxes between dashed).
  for (const b of scene.boxes) {
    if (!shown.has(b.id)) bad(`box ${b.id} never appears`);
    else if (!known(b) && scene.mode !== 'middle') bad(`box ${b.id} is never filled`);
  }
  for (const a of scene.arcs) if (!drawn.has(a.id)) bad(`arc ${a.id} is never drawn`);
  for (const c of scene.chips) if (!dropped.has(c.id)) bad(`chip ${c.id} never drops`);
  for (const p of scene.pairs) if (!rainbows.has(p.id)) bad(`pair ${p.id} is never drawn`);
  for (const id of scene.tagged) if (!tags.has(id)) bad(`the tag on ${id} never shows`);
  if (scene.run && !runOpen) bad('the run never opens');

  // 17. Ends on a ticked check or a ringed answer, with at least one check; the answer is ringed.
  if (ticks === 0) bad('no check');
  const end = scene.lines[scene.lines.length - 1]?.frames.slice(-1)[0] as SeqFrame | undefined;
  if (!end || !(end.tick || end.ringRow || (end.ringBoxes ?? []).length > 0)) bad('the scene does not end on a ticked check or a ringed answer');
  if (scene.mode === 'sum') { if (!ringed.has('row')) bad('the total is never ringed'); }
  else for (const id of scene.goal.boxes) if (!ringed.has(id)) bad(`the answer box ${id} is never ringed`);
}
