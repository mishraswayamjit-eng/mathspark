/**
 * The truth rules for factor tree scenes. Returns a list of problems; an empty list
 * means the scene may be shown. The unit tests run this over every bank question the
 * board can teach, and the registry runs it again before a child sees a scene.
 *
 *   - the HCF and LCM are worked out again here by Euclid and must match the scene's;
 *   - every split is "parent = smallest prime × rest", rest at least 2; a node is ringed
 *     only if it is prime, and every prime is ringed; each tree's leaves multiply back
 *     to its number and are its prime factors;
 *   - each prime line is "N = p × q × …", built from its own tree: N from the root and
 *     each prime from one leaf, every leaf used once;
 *   - the Venn: the middle holds exactly the primes both numbers share (each a pair of
 *     equal primes, one from each line), each side exactly the rest of its number, and
 *     every prime on both lines lands exactly once;
 *   - the answer line multiplies exactly the middle (HCF) or everything (LCM), and comes
 *     to the value worked out by Euclid; "HCF = 8" is ringed and its 8 comes from there;
 *   - each check line is true, uses the answer, its number and the right circle's primes,
 *     and is ticked; there is at least one, and the scene ends on one;
 *   - every number comes from something really on the board; every token is shown once;
 *   - at most two turns, each with one right choice; what a choice that doesn't work
 *     plays out is worked out exactly; nothing said uses symbols or words a child must
 *     never hear from us.
 */

import { cursorsOf } from '../scene';
import { factorBoardAt } from './state';
import { lineSource, type FactorLine, type FactorScene, type Region, type RowToken, type Side } from './types';
import { common, countOf, factorise, gcd, isPrime, lcm, minus, product, sameMultiset, smallestPrime } from './primes';

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;
/** Spoken lines use words: no maths symbols. */
const SYMBOLS = /[×÷=+−*/<>≠✓]/;

const ORDER: FactorLine['kind'][] = ['tree', 'primes', 'tree', 'primes', 'venn'];

export function factorProblems(scene: FactorScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

/** The value of a row token as a whole number, or NaN. */
function num(t: RowToken | undefined): number {
  return t && /^\d+$/.test(t.text) ? Number(t.text) : NaN;
}

function check(scene: FactorScene, bad: (msg: string) => void): void {
  if (scene.board !== 'factors') bad('not a factors scene');
  const [x, y] = scene.numbers;
  if (!scene.numbers.every((n) => Number.isInteger(n) && n >= 2 && n <= 1000) || x === y) { bad('the numbers are not two different whole numbers from 2 to 1000'); return; }

  // Two routes to the answer: Euclid here, the trees and circles below.
  const hcf = gcd(x, y);
  const big = lcm(x, y);
  if (scene.expect.hcf !== hcf) bad(`the HCF is ${hcf}, not ${scene.expect.hcf}`);
  if (scene.expect.lcm !== big) bad(`the LCM is ${big}, not ${scene.expect.lcm}`);
  const value = scene.goal === 'hcf' ? hcf : big;
  if (scene.expect.value !== value) bad('the scene\'s value is not its goal');

  // ── Lines in order ──
  const kinds = scene.lines.map((l) => l.kind);
  ORDER.forEach((k, i) => { if (kinds[i] !== k) bad(`line ${i} should be a ${k} line`); });
  if (scene.lines[0]?.of !== 0 || scene.lines[1]?.of !== 0 || scene.lines[2]?.of !== 1 || scene.lines[3]?.of !== 1) bad('the trees and prime lines are not first number, then second');
  let i = ORDER.length;
  const hasProduct = kinds[i] === 'product';
  if (hasProduct) i++;
  const resultLine = i;
  if (kinds[i] !== 'result') bad('no result line after the Venn');
  i++;
  if (i >= kinds.length) bad('no check');
  for (; i < kinds.length; i++) if (kinds[i] !== 'check') bad(`line ${i} should be a check`);

  // ── Trees ──
  const nodes = new Map(scene.nodes.map((n) => [n.id, n]));
  if (nodes.size !== scene.nodes.length) bad('a node id is used twice');
  const leaves: [string[], string[]] = [[], []];
  for (const s of [0, 1] as Side[]) {
    const mine = scene.nodes.filter((n) => n.of === s);
    const roots = mine.filter((n) => !n.parent);
    if (roots.length !== 1 || roots[0].value !== scene.numbers[s] || roots[0].kind !== 'root') { bad(`tree ${s} does not start from ${scene.numbers[s]}`); continue; }
    for (const n of mine) {
      if (n.prime !== isPrime(n.value)) bad(`node ${n.id} (${n.value}) is marked prime wrongly`);
      const kids = mine.filter((k) => k.parent === n.id);
      if (n.prime) {
        if (kids.length > 0) bad(`prime ${n.value} is split`);
        leaves[s].push(n.id);
        continue;
      }
      const p = kids.find((k) => k.kind === 'prime');
      const rest = kids.find((k) => k.kind === 'rest');
      if (kids.length !== 2 || !p || !rest) { bad(`${n.value} is not split into a prime and the rest`); continue; }
      if (p.value !== smallestPrime(n.value)) bad(`${n.value} should split off ${smallestPrime(n.value)} first, not ${p.value}`);
      if (p.value * rest.value !== n.value) bad(`${n.value} is not ${p.value} × ${rest.value}`);
      if (rest.value < 2) bad(`${n.value} splits into ${p.value} and ${rest.value}`);
    }
    for (const n of mine) if (n.parent && nodes.get(n.parent)?.of !== s) bad(`node ${n.id} hangs from nothing in its tree`);
    const values = leaves[s].map((id) => nodes.get(id)!.value);
    if (product(values) !== scene.numbers[s]) bad(`the leaves of tree ${s} do not multiply back to ${scene.numbers[s]}`);
    if (!sameMultiset(values, factorise(scene.numbers[s]))) bad(`the leaves of tree ${s} are not the prime factors of ${scene.numbers[s]}`);
  }

  // ── Walk the frames: what is on the board when ──
  const grown = new Set<string>();
  const ringed = new Set<string>();
  const placed = new Set<string>();
  const notes = new Set<string>();
  const usedNotes = new Set<string>();
  let circles = false;
  let asks = 0;
  const chips = new Map(scene.chips.map((c) => [c.id, c]));
  if (chips.size !== scene.chips.length) bad('a chip id is used twice');
  const tokenOf = (l: number, id: string) => scene.lines[l]?.tokens?.find((t) => t.id === id);
  const shownSoFar = new Map<number, Set<string>>();

  /** A source that is really on the board now (for a token on line `l`). */
  const sourceOk = (s: string, l: number): boolean => {
    if (s.startsWith('n:')) return grown.has(s.slice(2));
    if (s.startsWith('c:')) return placed.has(s.slice(2));
    if (s.startsWith('note:')) return notes.has(s.slice(5));
    const at = lineSource(s);
    if (!at) return false;
    if (at.line > l) return false;
    return !!shownSoFar.get(at.line)?.has(at.id);
  };
  /** The number a source stands for. */
  const valueOf = (s: string): number => {
    if (s.startsWith('n:')) return nodes.get(s.slice(2))?.value ?? NaN;
    if (s.startsWith('c:')) return chips.get(s.slice(2))?.value ?? NaN;
    const at = lineSource(s);
    return at ? num(tokenOf(at.line, at.id)) : NaN;
  };

  scene.lines.forEach((line, l) => {
    const where = `line ${l} (${line.kind}${line.text ? ': ' + line.text : ''})`;
    if (line.frames.length === 0) bad(`${where}: no frames`);
    const ids = (line.tokens ?? []).map((t) => t.id);
    if (line.tokens) {
      if (line.text !== line.tokens.map((t) => t.text).join(' ')) bad(`${where}: text does not match its tokens`);
      if (new Set(ids).size !== ids.length) bad(`${where}: a token id is used twice`);
      shownSoFar.set(l, new Set());
    } else if (line.kind !== 'tree' && line.kind !== 'venn') bad(`${where}: a row with no tokens`);
    const shown: string[] = [];

    line.frames.forEach((frame, f) => {
      for (const said of [frame.say, frame.ask?.prompt, frame.ask?.ifNot, ...Object.values(frame.ask?.replies ?? {})]) {
        if (said === undefined) continue;
        if (FORBIDDEN.test(said)) bad(`${where}: a forbidden word in "${said}"`);
        if (SYMBOLS.test(said)) bad(`${where}: a symbol in a spoken line "${said}"`);
      }
      if (!frame.say.trim()) bad(`${where}: frame ${f} says nothing`);

      if ((frame.grow || frame.ring) && line.kind !== 'tree') bad(`${where}: tree moves outside a tree line`);
      for (const id of frame.grow ?? []) {
        const n = nodes.get(id);
        if (!n) { bad(`${where}: grows ${id}, which is not a node`); continue; }
        if (grown.has(id)) bad(`${where}: ${id} grows twice`);
        if (n.parent && !grown.has(n.parent)) bad(`${where}: ${id} grows before its parent`);
        if (n.parent ? n.of !== line.of : !(l === 0 && f === 0)) bad(`${where}: ${id} grows in the wrong place`);
      }
      const growing = (frame.grow ?? []).map((id) => nodes.get(id)).filter((n) => n && n.parent);
      if (growing.length > 0 && (growing.length !== 2 || growing[0]!.parent !== growing[1]!.parent)) bad(`${where}: a frame grows more or less than one split`);
      for (const id of frame.grow ?? []) grown.add(id);
      for (const id of frame.ring ?? []) {
        const n = nodes.get(id);
        if (!n || !n.prime) bad(`${where}: rings ${id}, which is not a prime`);
        if (!grown.has(id)) bad(`${where}: rings ${id} before it grows`);
        if (ringed.has(id)) bad(`${where}: rings ${id} twice`);
        ringed.add(id);
      }

      if (frame.circles) {
        if (line.kind !== 'venn') bad(`${where}: circles outside the Venn line`);
        circles = true;
      }
      for (const id of frame.place ?? []) {
        const c = chips.get(id);
        if (line.kind !== 'venn') bad(`${where}: places ${id} outside the Venn line`);
        if (!c) { bad(`${where}: places ${id}, which is not a chip`); continue; }
        if (!circles) bad(`${where}: places ${id} before the circles are drawn`);
        if (placed.has(id)) bad(`${where}: places ${id} twice`);
        for (const s of c.from) if (!sourceOk(s, l)) bad(`${where}: chip ${id} comes from nothing (${s})`);
        placed.add(id);
      }

      for (const note of frame.notes ?? []) {
        if (notes.has(note.id) || usedNotes.has(note.id)) bad(`${where}: note ${note.id} used twice`);
        if (!ids.includes(note.at)) bad(`${where}: note ${note.id} is not over a token of this line`);
        for (const s of note.from) if (!s.startsWith('c:') || !sourceOk(s, l)) bad(`${where}: note ${note.id} comes from nothing (${s})`);
        const values = note.from.map(valueOf);
        if (note.text !== values.join(' × ')) bad(`${where}: note "${note.text}" is not what it is built from`);
        if (num(tokenOf(l, note.at)) !== product(values)) bad(`${where}: note "${note.text}" is not ${tokenOf(l, note.at)?.text}`);
        notes.add(note.id);
      }

      for (const id of frame.show ?? []) {
        const t = tokenOf(l, id);
        if (!t) { bad(`${where}: shows ${id}, which is not on this line`); continue; }
        shown.push(id);
        const sources = frame.from?.[id] ?? [];
        if (t.role === 'num' && sources.length === 0) bad(`${where}: ${t.text} is written from nothing`);
        for (const s of sources) {
          if (!sourceOk(s, l)) bad(`${where}: ${id} comes from nothing (${s})`);
          if (s.startsWith('note:')) { notes.delete(s.slice(5)); usedNotes.add(s.slice(5)); }
        }
      }
      for (const id of frame.show ?? []) shownSoFar.get(l)?.add(id);
      for (const k of Object.keys(frame.from ?? {})) if (!(frame.show ?? []).includes(k)) bad(`${where}: a source for ${k}, which is not shown now`);
      if (frame.ringRow && line.kind !== 'result') bad(`${where}: rings a line that is not the answer`);
      if (frame.tick && line.kind !== 'check') bad(`${where}: ticks a line that is not a check`);

      for (const s of frame.lift ?? []) {
        const ok = /^region:(left|both|right)$/.test(s) || (s.startsWith('n:') && grown.has(s.slice(2))) || (s.startsWith('c:') && placed.has(s.slice(2))) || (!!lineSource(s) && sourceOk(s, l));
        if (!ok) bad(`${where}: lights up ${s}, which is not there`);
      }

      if (frame.ask) {
        asks++;
        const ask = frame.ask;
        if (l === 0 && f === 0) bad(`${where}: a turn before anything is on the board`);
        if (ask.answer < 0 || ask.answer >= ask.choices.length) bad(`${where}: ask answer out of range`);
        if (new Set(ask.choices).size !== ask.choices.length || ask.choices.length < 2) bad(`${where}: the choices are not different`);
        for (const c of Object.keys({ ...ask.replies, ...ask.shows }).map(Number)) {
          if (c === ask.answer || c >= ask.choices.length) bad(`${where}: a reply for the choice that works`);
        }
        for (const miss of Object.values(ask.shows ?? {})) {
          if (miss.kind === 'overlapExtra') {
            const mine = leaves[miss.circle].map((id) => nodes.get(id)!.value);
            const theirs = leaves[miss.circle === 0 ? 1 : 0].map((id) => nodes.get(id)!.value);
            const shared = common(mine, theirs);
            if (miss.makes !== scene.numbers[miss.circle] * miss.prime) bad(`${where}: the miss makes ${miss.makes}, not ${scene.numbers[miss.circle] * miss.prime}`);
            if (countOf(theirs, miss.prime) <= countOf(shared, miss.prime) || countOf(mine, miss.prime) !== countOf(shared, miss.prime)) bad(`${where}: the extra ${miss.prime} would not overfill the circle`);
          } else if (scene.goal !== 'lcm') bad(`${where}: "only the middle" belongs to an LCM`);
        }
        // A prediction: the right choice is what the next move writes.
        const v = tokenOf(l, 'v');
        if (line.kind === 'product' && (frame.show ?? []).includes('v') && ask.choices[ask.answer] !== v?.text) bad(`${where}: the prediction's right choice is not ${v?.text}`);
      }
    });

    if (line.tokens) {
      const a = [...shown].sort();
      const b = [...ids].sort();
      if (a.length !== b.length || a.some((v, k) => v !== b[k])) bad(`${where}: not every token is shown exactly once`);
    }
  });
  if (asks > 2) bad('more than two turns');
  for (const n of scene.nodes) {
    if (!grown.has(n.id)) bad(`node ${n.id} never grows`);
    if (n.prime && !ringed.has(n.id)) bad(`prime ${n.value} (${n.id}) is never ringed`);
  }
  for (const c of scene.chips) if (!placed.has(c.id)) bad(`chip ${c.id} never lands`);
  if (notes.size > 0) bad('a working note is never used');

  // ── Prime lines ──
  for (const s of [0, 1] as Side[]) {
    const l = s === 0 ? 1 : 3;
    const line = scene.lines[l];
    const where = `prime line ${s}`;
    if (!line?.tokens) continue;
    const t = line.tokens;
    if (num(t[0]) !== scene.numbers[s] || t[1]?.text !== '=') { bad(`${where}: does not start "${scene.numbers[s]} ="`); continue; }
    const from = line.frames.reduce<Record<string, string[]>>((acc, fr) => ({ ...acc, ...fr.from }), {});
    const root = scene.nodes.find((n) => n.of === s && !n.parent);
    if (from[t[0].id]?.join() !== 'n:' + root?.id) bad(`${where}: ${scene.numbers[s]} does not come from its tree`);
    const primes = t.slice(2).filter((k) => k.role === 'num');
    const ops = t.slice(2).filter((k) => k.role === 'op');
    if (ops.some((k) => k.text !== '×') || ops.length !== primes.length - 1) bad(`${where}: not a product of primes`);
    const labels = t.slice(2).filter((k) => k.role === 'label');
    if (labels.length > 0 && (primes.length !== 1 || labels.length !== 1 || labels[0].text !== '(prime)')) bad(`${where}: a stray word`);
    const sources = primes.map((k) => from[k.id] ?? []);
    if (sources.some((src, k) => src.length !== 1 || !src[0].startsWith('n:') || !leaves[s].includes(src[0].slice(2)) || valueOf(src[0]) !== num(primes[k]))) bad(`${where}: a prime does not come from a leaf of its tree`);
    const usedLeaves = sources.map((src) => src[0]);
    if (new Set(usedLeaves).size !== usedLeaves.length || usedLeaves.length !== leaves[s].length) bad(`${where}: the leaves are not each used once`);
    if (product(primes.map(num)) !== scene.numbers[s]) bad(`${where}: the primes do not multiply to ${scene.numbers[s]}`);
  }

  // ── The Venn ──
  const primeTokens = (s: Side) => (scene.lines[s === 0 ? 1 : 3]?.tokens ?? []).filter((t) => t.role === 'num' && t.id !== 'n');
  const lineOf = (s: Side) => (s === 0 ? 1 : 3);
  const usedTokens = new Set<string>();
  const byRegion = (r: Region) => scene.chips.filter((c) => c.region === r);
  for (const c of scene.chips) {
    const want = c.region === 'both' ? [0, 1] : c.region === 'left' ? [0] : [1];
    const got = c.from.map((s) => lineSource(s)?.line);
    if (got.length !== want.length || want.some((s, k) => got[k] !== lineOf(s as Side))) bad(`chip ${c.id} does not come from the right prime lines`);
    for (const s of c.from) {
      if (valueOf(s) !== c.value) bad(`chip ${c.id} (${c.value}) is a copy of ${valueOf(s)}`);
      if (usedTokens.has(s)) bad(`${s} lands in the Venn twice`);
      usedTokens.add(s);
    }
  }
  for (const s of [0, 1] as Side[]) {
    for (const t of primeTokens(s)) if (!usedTokens.has(`L${lineOf(s)}:${t.id}`)) bad(`the ${t.text} on prime line ${s} never lands in the Venn`);
  }
  const fa = factorise(x);
  const fb = factorise(y);
  const middle = common(fa, fb);
  if (!sameMultiset(byRegion('both').map((c) => c.value), middle)) bad('the middle does not hold exactly the shared primes');
  if (!sameMultiset(byRegion('left').map((c) => c.value), minus(fa, middle))) bad(`the left side does not hold the rest of ${x}`);
  if (!sameMultiset(byRegion('right').map((c) => c.value), minus(fb, middle))) bad(`the right side does not hold the rest of ${y}`);
  if (product(middle) !== hcf) bad('the middle does not multiply to the HCF');
  if (product([...fa, ...minus(fb, middle)]) !== big) bad('everything once does not multiply to the LCM');

  // ── The answer ──
  const makers = scene.goal === 'hcf' ? byRegion('both') : scene.chips;
  if (hasProduct) {
    const line = scene.lines[ORDER.length];
    const t = line.tokens ?? [];
    const from = line.frames.reduce<Record<string, string[]>>((acc, fr) => ({ ...acc, ...fr.from }), {});
    const factors = t.filter((k) => /^f\d+$/.test(k.id));
    const v = t.find((k) => k.id === 'v');
    if (t[t.length - 1] !== v || t[t.length - 2]?.text !== '=') bad('the answer line does not end "= value"');
    const chipsUsed = factors.map((k) => (from[k.id] ?? [])[0] ?? '');
    if (factors.some((k, n) => (from[k.id] ?? []).length !== 1 || !chipsUsed[n].startsWith('c:') || valueOf(chipsUsed[n]) !== num(k))) bad('a factor on the answer line is not a copy of one chip');
    if (new Set(chipsUsed).size !== chipsUsed.length || chipsUsed.length !== makers.length || makers.some((c) => !chipsUsed.includes('c:' + c.id))) bad(`the answer line does not multiply exactly ${scene.goal === 'hcf' ? 'the middle' : 'everything once'}`);
    if (product(factors.map(num)) !== num(v) || num(v) !== value) bad(`the answer line does not come to ${value}`);
    const vFrom = (from.v ?? []).map((s) => lineSource(s)?.id ?? '');
    if (vFrom.length !== factors.length || factors.some((k) => !vFrom.includes(k.id))) bad('the answer is not made from its factors');
  } else if (makers.length !== 1) bad('more than one prime makes the answer, but there is no answer line');

  const result = scene.lines[resultLine];
  if (result?.tokens) {
    const [lab, eq, v] = result.tokens;
    if (lab?.text !== (scene.goal === 'hcf' ? 'HCF' : 'LCM') || eq?.text !== '=' || num(v) !== value || result.tokens.length !== 3) bad(`the result is not "${scene.goal.toUpperCase()} = ${value}"`);
    const from = result.frames.reduce<Record<string, string[]>>((acc, fr) => ({ ...acc, ...fr.from }), {});
    const want = hasProduct ? [`L${ORDER.length}:v`] : ['c:' + makers[0]?.id];
    if ((from.v ?? []).join() !== want.join()) bad('the result does not come from the answer line');
    if (!result.frames.some((fr) => fr.ringRow)) bad('the result is not ringed');
  }

  // ── Checks ──
  const checks = scene.lines.filter((l) => l.kind === 'check');
  checks.forEach((line) => {
    const where = `check (${line.text})`;
    const s = line.of;
    if (s !== 0 && s !== 1) { bad(`${where}: which number it checks is missing`); return; }
    const t = line.tokens ?? [];
    const from = line.frames.reduce<Record<string, string[]>>((acc, fr) => ({ ...acc, ...fr.from }), {});
    const allNotes = line.frames.flatMap((fr) => fr.notes ?? []);
    if (t.length !== 5 || t[1].text !== '×' || t[3].text !== '=') { bad(`${where}: not "a × b = c"`); return; }
    if (num(t[0]) * num(t[2]) !== num(t[4])) bad(`${where}: not true`);
    const other: Side = s === 0 ? 1 : 0;
    const region: Region = scene.goal === 'hcf' ? (s === 0 ? 'left' : 'right') : (other === 0 ? 'left' : 'right');
    const part = byRegion(region);
    const qFrom = from[t[2].id] ?? [];
    const qChips = qFrom.length === 1 && qFrom[0].startsWith('note:')
      ? allNotes.find((n) => n.id === qFrom[0].slice(5))?.from ?? []
      : qFrom;
    if (qChips.length !== part.length || part.some((c) => !qChips.includes('c:' + c.id))) bad(`${where}: ${t[2].text} is not the primes of the right circle`);
    const resultFrom = `L${resultLine}:v`;
    const numberFrom = `L${lineOf(s)}:n`;
    if (scene.goal === 'hcf') {
      if (num(t[0]) !== value || (from[t[0].id] ?? []).join() !== resultFrom) bad(`${where}: does not start from the HCF`);
      if (num(t[4]) !== scene.numbers[s] || (from[t[4].id] ?? []).join() !== numberFrom) bad(`${where}: does not give back ${scene.numbers[s]}`);
    } else {
      if (num(t[0]) !== scene.numbers[s] || (from[t[0].id] ?? []).join() !== numberFrom) bad(`${where}: does not start from ${scene.numbers[s]}`);
      if (num(t[4]) !== value || (from[t[4].id] ?? []).join() !== resultFrom) bad(`${where}: does not end on the LCM`);
    }
    if (!line.frames.some((fr) => fr.tick)) bad(`${where}: not ticked`);
  });

  // The board can be worked out at every point.
  for (const c of cursorsOf(scene)) factorBoardAt(scene, c);
}
