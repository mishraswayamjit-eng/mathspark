/**
 * Truth rules for the 'solve' and 'pairs' digit-test scenes, written apart from their
 * generators (digitSolve.ts, digitPairs.ts): everything is worked out again from the digits
 * and from a plain search, never from what the generator says. digitChecks.ts walks the
 * frames first (what is on the board when, where every number comes from) and hands over
 * what it saw.
 *
 * solve
 *   - the hidden digits are the pattern's letters and stars; the rules are digit rules,
 *     co-prime, multiply to the divisor, and run end-of-number rules first, then the digit
 *     sum, then 11; a split row "6 = 2 × 3" is true and names exactly those rules;
 *   - every written sum, product and division is exactly true;
 *   - every digit written is the number's digit in that place (or the hidden digit's value
 *     in that case), copied from its tile or from the row that fixed it;
 *   - each "Q = 0 or 5" lists exactly the digits, of all ten, that pass that rule given the
 *     digits fixed before it, and that case really was allowed by an earlier row;
 *   - every rule is used in every case that survives; a digit shown in the tiles is the same
 *     in every case;
 *   - the numbers written as fitting are exactly the numbers a full search finds; one
 *     crossed off for NOT is exactly one that the NOT divisor divides, and it is divided;
 *   - the answer (a digit, a count, P + Q) is what the search gives, and it is ringed;
 *   - the scene ends with every number that fits divided exactly, each ticked.
 * pairs
 *   - the pairs are exactly the factor pairs, from 1 up, each true; every number tried in
 *     between that is not a factor is said to not divide exactly, and it doesn't; the pairs
 *     stop where they meet; a square number is refused unless the scene says it counts one
 *     (Grade 4, 'count' only), and then its count row is "k × 2 − 1 = S" and its list holds
 *     the number paired with itself once;
 *   - ways (Grade 4): the answer is the number of pairs, "k ways", ringed; the check is the
 *     list of every factor, from its pair; no count, pick or less rows;
 *   - "6 × 2 = 12" counts the pairs; the lists hold exactly the factors (or the even ones,
 *     or the ones in range, or the odd ones), each copied from its pair;
 *   - the answer is the count a plain search gives; it is ringed; the scene ends on a tick;
 *   - most (the most equal groups, more than k each): the answer is the greatest factor whose
 *     partner is more than k, by a plain search; the ringed row is "N ÷ s = g" with s that
 *     partner, both copied from their pair; the check divides N by the very next factor above
 *     the answer, copied from its pair, and gets k or less; no count or list rows.
 */

import type { RowToken } from './types';
import { parseTileKey, parseTokenKey, STAR, type DigitFrame, type DigitRow, type DigitScene } from './digitTypes';

/** What digitChecks.ts saw while walking the frames. */
export interface WalkSeen {
  rows: Map<string, DigitRow>;
  /** Row ids in the order they are written. */
  shownRows: string[];
  /** A row token's sources, as written. */
  src: (rid: string, token: string) => string[];
  /** The frame index (over all frames) each row is written in. */
  rowAt: Map<string, number>;
  frames: DigitFrame[];
  /** Hidden digits shown in their tiles: 'n0:P' → the digit and the frame index. */
  setAt: Map<string, { digit: number; at: number }>;
  tokenAt: (key: string) => RowToken | undefined;
}

type Bad = (msg: string) => void;

const RULES = new Set([2, 3, 4, 5, 8, 9, 10, 11]);
const tailOf = (r: number) => (r === 2 || r === 5 || r === 10 ? 1 : r === 4 ? 2 : r === 8 ? 3 : 0);
const stageOf = (r: number) => (tailOf(r) > 0 ? 0 : r === 11 ? 2 : 1);
const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

/** A number token's value: '12' or '12,' (in a list). NaN otherwise. */
export function numOf(t: RowToken | undefined): number {
  return t && /^\d+,?$/.test(t.text) ? Number(t.text.replace(',', '')) : NaN;
}

/**
 * Is a written row of numbers and + − × ÷ exactly true? Every side of every "=" must have
 * the same value, × and ÷ before + and −, and ÷ must leave nothing over. Null when the row
 * is not that shape.
 */
export function rowTrue(tokens: RowToken[]): boolean | null {
  const sides: RowToken[][] = [[]];
  for (const t of tokens) {
    if (t.text === '=') sides.push([]);
    else sides[sides.length - 1].push(t);
  }
  if (sides.length < 2) return null;
  const values: number[] = [];
  for (const side of sides) {
    if (side.length === 0 || side.length % 2 === 0) return null;
    const nums: number[] = [];
    const ops: string[] = [];
    for (let i = 0; i < side.length; i++) {
      if (i % 2 === 0) {
        if (!/^\d+$/.test(side[i].text)) return null;
        nums.push(Number(side[i].text));
      } else {
        if (!['+', '−', '×', '÷'].includes(side[i].text)) return null;
        ops.push(side[i].text);
      }
    }
    // × and ÷ first.
    const terms: number[] = [nums[0]];
    const adds: string[] = [];
    for (let i = 0; i < ops.length; i++) {
      const x = nums[i + 1];
      if (ops[i] === '×') terms[terms.length - 1] *= x;
      else if (ops[i] === '÷') {
        if (x === 0 || terms[terms.length - 1] % x !== 0) return false;
        terms[terms.length - 1] /= x;
      } else {
        adds.push(ops[i]);
        terms.push(x);
      }
    }
    let total = terms[0];
    adds.forEach((op, i) => { total = op === '+' ? total + terms[i + 1] : total - terms[i + 1]; });
    values.push(total);
  }
  return values.every((x) => x === values[0]);
}

// ── solve ─────────────────────────────────────────────────────────────────────

export function solveChecks(scene: DigitScene, seen: WalkSeen, bad: Bad): void {
  const { rows, src } = seen;
  if (scene.numbers.length !== 1) { bad('a solve scene has one number'); return; }
  const n = scene.numbers[0];
  const chars = n.digits;
  const len = chars.length;
  if (len < 3 || len > 6 || chars[0] === '0') { bad('not a pattern of three to six places'); return; }
  const names: string[] = [];
  for (const c of chars) {
    if (/^\d$/.test(c)) continue;
    if (c !== STAR && !/^[A-Z]$/.test(c)) { bad(`${c} is not a digit or a hidden digit`); return; }
    if (!names.includes(c)) names.push(c);
  }
  if (names.length < 1 || names.length > 2) { bad('one or two hidden digits'); return; }
  const at = (h: string) => chars.flatMap((c, j) => (c === h ? [j] : []));
  const holesOk = (scene.holes ?? []).length === names.length && names.every((h) => scene.holes!.some((x) => x.name === h && x.at.join() === at(h).join()));
  if (!holesOk) bad('the hidden digits do not match the pattern');
  const lowest = (h: string) => (at(h).includes(0) ? 1 : 0);
  const value = (c: Record<string, number>) => Number(chars.map((ch) => (/^\d$/.test(ch) ? ch : String(c[ch] ?? 0))).join(''));
  const placeValue = (j: number, c: Record<string, number>) => (/^\d$/.test(chars[j]) ? Number(chars[j]) : c[chars[j]]);
  const tile = (j: number) => `d:${n.id}:${j}`;

  const rules = scene.split ?? [];
  const D = scene.divisor;
  if (rules.length < 1 || rules.length > 2 || rules.some((r) => !RULES.has(r))) { bad('the rules are not one or two digit rules'); return; }
  if (rules.reduce((p, r) => p * r, 1) !== D) bad(`the rules do not multiply to ${D}`);
  if (rules.length === 2 && gcd(rules[0], rules[1]) !== 1) bad('the rules share a factor');
  if (rules.some((r, i) => i > 0 && stageOf(r) < stageOf(rules[i - 1]))) bad('a rule on the whole number comes before a rule on its end');
  const not = scene.not;
  if (not !== undefined && ((not !== 3 && not !== 9) || D % not === 0)) bad(`NOT by ${not} is not a digit-sum test that can cross off`);

  // ── A plain search: what really fits ──
  let all: Array<Record<string, number>> = [{}];
  for (const h of names) {
    const grown: Array<Record<string, number>> = [];
    for (const c of all) for (let d = lowest(h); d <= 9; d++) grown.push({ ...c, [h]: d });
    all = grown;
  }
  const passAll = all.filter((c) => value(c) % D === 0);
  const fits = passAll.filter((c) => not === undefined || value(c) % not !== 0);
  const sols = scene.solutions ?? [];
  const solVals = sols.map(value);
  if (sols.some((s) => names.some((h) => !Number.isInteger(s[h]) || s[h] < lowest(h) || s[h] > 9) || Object.keys(s).length !== names.length)) bad('a solution is not a digit for each hidden digit');
  if (solVals.slice().sort((a, b) => a - b).join() !== fits.map(value).sort((a, b) => a - b).join()) bad(`the numbers that fit are ${fits.map(value).join(', ')}, not ${solVals.join(', ')}`);
  if (fits.length === 0) { bad('nothing fits'); return; }

  // ── The answer ──
  const want = scene.want;
  if (want === 'digit') {
    if (names.length !== 1 || fits.length !== 1) bad('a digit is asked, but not one hidden digit with one way');
    else if (scene.answer !== fits[0][names[0]]) bad(`the digit is ${fits[0][names[0]]}, not ${scene.answer}`);
  } else if (want === 'count') {
    if (scene.answer !== fits.length) bad(`${fits.length} fit, not ${scene.answer}`);
  } else if (want === 'sum') {
    if (names.length !== 2 || fits.length !== 1) bad('a sum is asked, but not two hidden digits with one way');
    else if (scene.answer !== fits[0][names[0]] + fits[0][names[1]]) bad('the sum of the hidden digits is not the answer');
  } else bad('what is asked is missing');

  // A digit shown in the tiles is the same in every case.
  for (const [key, s] of Array.from(seen.setAt.entries())) {
    const h = key.split(':')[1];
    if (passAll.some((c) => c[h] !== s.digit)) bad(`${h} is shown as ${s.digit}, but another digit also fits`);
  }

  const shown = seen.shownRows.map((id) => rows.get(id)!).filter(Boolean);
  // Every written sum is true.
  for (const r of shown) {
    if (['split', 'last', 'known', 'try', 'alt', 'apart', 'out', 'check'].includes(r.kind) || (r.kind === 'result' && want === 'sum')) {
      if (rowTrue(r.tokens) !== true) bad(`row ${r.text} is not true`);
    }
  }

  /** Is this source, for a token of row `rid`, the digit in place j in case c? */
  const options = shown.filter((r) => r.kind === 'options');
  const listed = (o: DigitRow) => o.tokens.filter((t) => /^v\d+$/.test(t.id)).map(numOf);
  const holeSet = (h: string, rid: string): number | undefined => {
    const s = seen.setAt.get(`${n.id}:${h}`);
    return s && s.at < (seen.rowAt.get(rid) ?? -1) ? s.digit : undefined;
  };
  const digitFrom = (s: string, j: number, c: Record<string, number>, rid: string): boolean => {
    const ch = chars[j];
    if (/^\d$/.test(ch)) return s === tile(j);
    if (s === tile(j)) return holeSet(ch, rid) === c[ch];
    const k = parseTokenKey(s);
    const o = k ? rows.get(k.row) : undefined;
    return !!o && o.kind === 'options' && o.hole === ch && numOf(seen.tokenAt(s)) === c[ch];
  };
  const within = (g: Record<string, number>, c: Record<string, number>) => Object.entries(g).every(([h, d]) => c[h] === d);
  /** The case a row works in: its own given, plus the hole it works out. */
  const givenOf = (r: DigitRow) => r.given ?? {};

  // ── The split ──
  const splits = shown.filter((r) => r.kind === 'split');
  if (rules.length === 2) {
    if (splits.length !== 1) bad('two rules, but the split is not written once');
    else {
      const nums = splits[0].tokens.filter((t) => t.role === 'num').map(numOf);
      const [a, b] = rules;
      const okShape = (nums[0] === D && nums.slice(1).sort().join() === [a, b].sort().join()) || (nums[2] === D && nums.slice(0, 2).sort().join() === [a, b].sort().join());
      if (nums.length !== 3 || !okShape) bad(`the split does not name ${a} and ${b} for ${D}`);
      const firstCheck = shown.findIndex((r) => r.kind === 'check');
      if (firstCheck >= 0 && shown.indexOf(splits[0]) > firstCheck) bad('the split comes after the checks');
    }
  } else if (splits.length > 0) bad('a split for one rule');

  // ── Each "Q = 0 or 5" ──
  const order: number[] = [];
  for (const o of options) {
    const where = `options ${o.text}`;
    const H = o.hole ?? '';
    const r = o.by;
    const g = givenOf(o);
    if (!names.includes(H) || H in g) { bad(`${where}: not a hidden digit still to find`); continue; }
    if (!rules.includes(r)) { bad(`${where}: ${r} is not one of the rules`); continue; }
    order.push(rules.indexOf(r));
    if (o.tokens[0]?.text !== H || o.tokens[1]?.text !== '=') bad(`${where}: does not start "${H} ="`);
    // The case was allowed by an earlier row.
    for (const [h, d] of Object.entries(g)) {
      const earlier = options.slice(0, options.indexOf(o)).some((x) => x.hole === h && listed(x).includes(d) && within(givenOf(x), g));
      if (!earlier) bad(`${where}: ${h} = ${d} was never allowed`);
    }
    const w = tailOf(r);
    const window = w > 0 ? Array.from({ length: w }, (_, k) => len - w + k) : chars.map((_, j) => j);
    const others = names.filter((h) => h !== H && window.some((j) => chars[j] === h));
    if (others.some((h) => !(h in g))) { bad(`${where}: the rule for ${r} needs ${others.join(', ')} known`); continue; }
    const allowed: number[] = [];
    for (let d = lowest(H); d <= 9; d++) if (value({ ...g, [H]: d }) % r === 0) allowed.push(d);
    const mine = listed(o);
    if (mine.join() !== allowed.join()) bad(`${where}: the digits that pass ${r} are ${allowed.join(', ') || 'none'}`);
  }
  if (order.some((x, i) => i > 0 && x < order[i - 1])) bad('the rules are not used in order');

  // Every rule is used in every case that passes the rules.
  for (const r of rules) {
    for (const c of passAll) {
      const used = options.some((o) => o.by === r && within(givenOf(o), c) && listed(o).includes(c[o.hole ?? '']))
        || shown.some((x) => x.kind === 'end' && x.by === r && within(givenOf(x), c));
      if (!used) bad(`the rule for ${r} is not used for ${value(c)}`);
    }
  }

  // ── Rows that use digits ──
  const knownTotal = new Map<string, number>();
  const altTotal = new Map<string, { total: number; key: string }>();
  const caseKey = (g: Record<string, number>) => Object.keys(g).sort().map((h) => `${h}${g[h]}`).join();
  for (const r of shown) {
    const where = `row ${r.text}`;
    const g = givenOf(r);
    const t = r.tokens;
    if (r.kind === 'end') {
      const last = chars[len - 1];
      if (r.by !== 2 || !rules.includes(2) || !/^\d$/.test(last)) { bad(`${where}: an end row for a rule other than 2, or a hidden last digit`); continue; }
      if (t.length !== 3 || t[0].text !== 'ends in' || numOf(t[1]) !== Number(last) || src(r.id, t[1].id).join() !== tile(len - 1)) bad(`${where}: not its last digit`);
      if (t[2]?.text !== (Number(last) % 2 === 0 ? 'even' : 'odd') || Number(last) % 2 !== 0) bad(`${where}: not even`);
    } else if (r.kind === 'last') {
      const H = r.hole ?? '';
      const d = r.digit ?? NaN;
      const w = tailOf(r.by);
      if ((r.by !== 4 && r.by !== 8) || !rules.includes(r.by)) { bad(`${where}: not the test for 4 or 8`); continue; }
      const window = Array.from({ length: w }, (_, k) => len - w + k);
      const c = { ...g, [H]: d };
      const L = Number(window.map((j) => placeValue(j, c)).join(''));
      if (numOf(t[0]) !== L || t[2]?.text !== String(r.by)) bad(`${where}: not the last ${w} digits with ${H} = ${d}`);
      const sources = src(r.id, t[0]?.id ?? '');
      if (sources.length !== w || window.some((j, k) => (chars[j] === H ? sources[k] !== 'try:' + d : !digitFrom(sources[k], j, c, r.id)))) bad(`${where}: does not come from the last ${w} tiles`);
      const o = options.find((x) => x.hole === H && x.by === r.by && caseKey(givenOf(x)) === caseKey(g));
      if (!o || !listed(o).includes(d)) bad(`${where}: ${d} is not listed for ${H}`);
    } else if (r.kind === 'known') {
      const H = r.hole ?? '';
      if (r.by !== 3 && r.by !== 9) { bad(`${where}: a digit sum for ${r.by}`); continue; }
      const places = chars.map((_, j) => j).filter((j) => chars[j] !== H);
      const addends = t.filter((_, i) => i % 2 === 0 && i < t.length - 2);
      if (addends.length !== places.length || names.some((h) => h !== H && !(h in g))) { bad(`${where}: not every digit but ${H}`); continue; }
      addends.forEach((a, i) => {
        if (numOf(a) !== placeValue(places[i], g) || src(r.id, a.id).length !== 1 || !digitFrom(src(r.id, a.id)[0], places[i], g, r.id)) bad(`${where}: ${a.text} is not the digit in place ${places[i] + 1}`);
      });
      knownTotal.set(`${H}|${r.by}|${caseKey(g)}`, places.reduce((s, j) => s + placeValue(j, g), 0));
      const last = t[t.length - 1];
      if (last && knownTotal.get(`${H}|${r.by}|${caseKey(g)}`) !== numOf(last)) bad(`${where}: the digits add up to something else`);
    } else if (r.kind === 'alt') {
      const q = r.part;
      if (r.by !== 11 || (q !== 0 && q !== 1)) { bad(`${where}: not a total for 11`); continue; }
      const places = chars.map((_, j) => j).filter((j) => j % 2 === q);
      const addends = t.filter((_, i) => i % 2 === 0 && i < t.length - 2);
      if (addends.length !== places.length || places.some((j) => !/^\d$/.test(chars[j]) && !(chars[j] in g))) { bad(`${where}: not the digits in every other place`); continue; }
      addends.forEach((a, i) => {
        if (numOf(a) !== placeValue(places[i], g) || src(r.id, a.id).length !== 1 || !digitFrom(src(r.id, a.id)[0], places[i], g, r.id)) bad(`${where}: ${a.text} is not the digit in place ${places[i] + 1}`);
      });
      const total = places.reduce((s, j) => s + placeValue(j, g), 0);
      if (numOf(t[t.length - 1]) !== total) bad(`${where}: the digits add up to ${total}`);
      altTotal.set(caseKey(g), { total, key: `r:${r.id}:${t[t.length - 1].id}` });
    } else if (r.kind === 'expr') {
      const p = r.part;
      const H = r.hole ?? '';
      const places = chars.map((_, j) => j).filter((j) => j % 2 === p);
      const terms = t.filter((_, i) => i % 2 === 0);
      if (terms.length !== places.length || t.some((x, i) => i % 2 === 1 && x.text !== '+')) { bad(`${where}: not the other total`); continue; }
      terms.forEach((x, i) => {
        const j = places[i];
        if (chars[j] === H) { if (x.text !== H) bad(`${where}: place ${j + 1} should be ${H}`); }
        else if (numOf(x) !== placeValue(j, g) || !digitFrom(src(r.id, x.id)[0] ?? '', j, g, r.id)) bad(`${where}: ${x.text} is not the digit in place ${j + 1}`);
      });
    } else if (r.kind === 'apart') {
      const A = altTotal.get(caseKey(g));
      if (!A || numOf(t[0]) !== A.total || src(r.id, t[0].id).join() !== A.key || numOf(t[2]) !== 11) bad(`${where}: not 11 away from the total`);
    } else if (r.kind === 'try') {
      const H = r.hole ?? '';
      const d = r.digit ?? NaN;
      const c = { ...g, [H]: d };
      const o = options.find((x) => x.hole === H && x.by === r.by && caseKey(givenOf(x)) === caseKey(g));
      if (!o || !listed(o).includes(d)) bad(`${where}: ${d} is not listed for ${H}`);
      const terms = t.filter((_, i) => i % 2 === 0 && i < t.length - 2);
      const S = numOf(t[t.length - 1]);
      if (r.by === 3 || r.by === 9) {
        const K = knownTotal.get(`${H}|${r.by}|${caseKey(g)}`);
        const kRow = shown.find((x) => x.kind === 'known' && x.hole === H && x.by === r.by && caseKey(givenOf(x)) === caseKey(g));
        if (K === undefined || !kRow || numOf(terms[0]) !== K || src(r.id, terms[0].id).join() !== `r:${kRow.id}:${kRow.tokens[kRow.tokens.length - 1].id}`) bad(`${where}: does not start from the digits we know`);
        if (terms.length !== 1 + at(H).length || terms.slice(1).some((x) => numOf(x) !== d || src(r.id, x.id).join() !== 'try:' + d)) bad(`${where}: not ${d} for each ${H}`);
        if (S % r.by !== 0) bad(`${where}: ${S} is not in the ${r.by} times table`);
      } else if (r.by === 11) {
        const places = chars.map((_, j) => j).filter((j) => j % 2 === at(H)[0] % 2);
        if (terms.length !== places.length || (r.part !== undefined && r.part !== at(H)[0] % 2)) { bad(`${where}: not the total with ${H}`); continue; }
        terms.forEach((x, i) => {
          const j = places[i];
          const s0 = src(r.id, x.id)[0] ?? '';
          if (numOf(x) !== placeValue(j, c) || (chars[j] === H ? s0 !== 'try:' + d : !digitFrom(s0, j, c, r.id))) bad(`${where}: ${x.text} is not the digit in place ${j + 1}`);
        });
        const A = altTotal.get(caseKey(g));
        if (!A || ![0, 11, -11].includes(S - A.total)) bad(`${where}: not equal to the other total, or 11 away`);
        else if (S !== A.total && !shown.slice(0, shown.indexOf(r)).some((x) => x.kind === 'apart' && numOf(x.tokens[4]) === S && caseKey(givenOf(x)) === caseKey(g))) bad(`${where}: ${S} is never shown to be 11 away`);
      } else bad(`${where}: a try for ${r.by}`);
    }
  }

  // ── The numbers that fit, NOT, the answer, the checks ──
  const found = shown.filter((r) => r.kind === 'found');
  const foundTok = new Map<number, string>();
  for (const f of found) {
    for (const t of f.tokens) {
      const N = numOf(t);
      const c = passAll.find((x) => value(x) === N);
      if (!c) { bad(`${N} is written as fitting, but it doesn't`); continue; }
      if (foundTok.has(N)) bad(`${N} is written twice`);
      foundTok.set(N, `r:${f.id}:${t.id}`);
      const sources = src(f.id, t.id);
      const digitPlaces = chars.map((_, j) => j).filter((j) => /^\d$/.test(chars[j]));
      const covered = digitPlaces.every((j) => sources.includes(tile(j))) && names.every((h) => sources.some((s) => at(h).some((j) => digitFrom(s, j, c, f.id))));
      const extra = sources.some((s) => !chars.some((_, j) => digitFrom(s, j, c, f.id)));
      if (!covered || extra) bad(`${N} is not built from its digits on the board`);
    }
  }
  if (want === 'count' && Array.from(foundTok.keys()).sort((a, b) => a - b).join() !== passAll.map(value).sort((a, b) => a - b).join()) bad('the numbers written are not every number that passes the rules');
  const outs = shown.filter((r) => r.kind === 'out');
  const struck = seen.frames.map((f) => f.strike).filter((s): s is string => !!s);
  const shouldOut = not === undefined ? [] : passAll.filter((c) => value(c) % not === 0).map(value);
  if (outs.length !== shouldOut.length || struck.length !== shouldOut.length) bad('the numbers crossed off are not the ones NOT removes');
  for (const o of outs) {
    const N = numOf(o.tokens[0]);
    if (!shouldOut.includes(N) || numOf(o.tokens[2]) !== not || src(o.id, o.tokens[0].id).join() !== foundTok.get(N)) bad(`row ${o.text}: does not cross off a number NOT removes`);
    const fr = seen.frames[seen.rowAt.get(o.id) ?? -1];
    if (!fr || fr.strike !== foundTok.get(N)) bad(`row ${o.text}: the number is not crossed off`);
  }

  const rings = seen.frames.map((f) => f.ringRow).filter((s): s is string => !!s);
  if (rings.length !== 1) bad('not exactly one answer ringed');
  const ring = rows.get(rings[0] ?? '');
  if (want === 'digit') {
    const last = options.filter((o) => o.hole === names[0]).pop();
    if (!ring || ring !== last || listed(ring).join() !== String(scene.answer)) bad('the answer ringed is not the hidden digit');
  } else if (ring?.kind !== 'result') bad('the answer ringed is not the answer row');
  else if (want === 'count') {
    if (numOf(ring.tokens[0]) !== scene.answer || ring.tokens.length !== 2) bad('the count ringed is not the answer');
  } else if (want === 'sum' && fits.length === 1) {
    const [a, , b, , S] = ring.tokens;
    const s = fits[0];
    if (numOf(a) !== s[names[0]] || numOf(b) !== s[names[1]] || numOf(S) !== scene.answer) bad('the sum ringed is not the hidden digits added');
    if (!digitFrom(src(ring.id, a.id)[0] ?? '', at(names[0])[0], s, ring.id) || !digitFrom(src(ring.id, b.id)[0] ?? '', at(names[1])[0], s, ring.id)) bad('the sum does not use the digits found');
  }

  const checks = shown.filter((r) => r.kind === 'check');
  if (checks.length !== fits.length) bad('not one check for each number that fits');
  const lastLine = scene.lines[scene.lines.length - 1];
  checks.forEach((c, i) => {
    const N = numOf(c.tokens[0]);
    if (c.tokens.length !== 5 || c.tokens[1].text !== '÷' || numOf(c.tokens[2]) !== D || src(c.id, c.tokens[2].id).join() !== 'given') bad(`check ${c.text}: does not divide by ${D}`);
    if (N !== solVals[i]) bad(`check ${c.text}: not the number that fits`);
    const from = src(c.id, c.tokens[0]?.id ?? '').join();
    const allSet = names.every((h) => seen.setAt.has(`${n.id}:${h}`));
    if (from !== (foundTok.get(N) ?? (allSet ? `n:${n.id}` : '?'))) bad(`check ${c.text}: the number does not come from the board`);
    if (lastLine.kind !== 'check' || !lastLine.frames.some((f) => f.tick === c.id)) bad(`check ${c.text}: not ticked at the end`);
  });
}

// ── pairs ─────────────────────────────────────────────────────────────────────

export function pairsChecks(scene: DigitScene, seen: WalkSeen, bad: Bad): void {
  const { rows, src } = seen;
  if (scene.numbers.length !== 1) { bad('a pairs scene has one number'); return; }
  const n = scene.numbers[0];
  if (n.digits.some((c) => !/^\d$/.test(c)) || n.digits[0] === '0') { bad('not a whole number'); return; }
  const N = Number(n.digits.join(''));
  if (scene.divisor !== N) bad('the scene is not about its number');
  const divisors: number[] = [];
  for (let d = 1; d <= N; d++) if (N % d === 0) divisors.push(d);
  const small = divisors.filter((d) => d * d <= N);
  const lastA = small[small.length - 1];
  const lastB = N / lastA;
  const square = lastA === lastB;
  const ask = scene.factorAsk;
  if (square !== !!scene.square) { bad(square ? 'a square number' : 'said to be a square, but it is not'); return; }
  if (square && ask?.kind !== 'count') { bad('a square number is only counted'); return; }
  const odd = divisors.filter((d) => d % 2 === 1);
  const even = divisors.filter((d) => d % 2 === 0);
  let truth = NaN;
  let range: number[] = [];
  if (ask?.kind === 'count') truth = divisors.length;
  else if (ask?.kind === 'even') truth = even.length;
  else if (ask?.kind === 'between') { range = divisors.filter((d) => d > ask.above && d < ask.below); truth = range.length; }
  else if (ask?.kind === 'ways') truth = small.length;
  else if (ask?.kind === 'most') {
    if (!Number.isInteger(ask.more) || ask.more < 1) { bad('no whole number each must be more than'); return; }
    // The greatest number of groups whose share is still more than the rule.
    for (const g of divisors) if (N / g > ask.more) truth = g;
    if (!(truth > 1)) { bad(`no way to make two groups or more, each more than ${ask.more}`); return; }
  }
  else { bad('what is asked about the factors is missing'); return; }
  if (scene.answer !== truth) bad(`the answer is ${truth}, not ${scene.answer}`);

  const shown = seen.shownRows.map((id) => rows.get(id)!).filter(Boolean);
  for (const r of shown) if (['pair', 'double', 'less', 'check'].includes(r.kind) && rowTrue(r.tokens) !== true) bad(`row ${r.text} is not true`);

  // The pairs, from 1 up.
  const pairs = shown.filter((r) => r.kind === 'pair');
  if (pairs.map((r) => numOf(r.tokens[0])).join() !== small.join()) bad(`the pairs start ${small.join(', ')}`);
  const factorTok = new Map<number, string[]>();
  for (const r of pairs) {
    const [a, x, b, eq, NN] = r.tokens;
    if (r.tokens.length !== 5 || x.text !== '×' || eq.text !== '=' || numOf(NN) !== N || numOf(a) * numOf(b) !== N || src(r.id, NN.id).join() !== `n:${n.id}`) bad(`pair ${r.text}: not a pair for ${N} from the board`);
    for (const t of [a, b]) factorTok.set(numOf(t), [...(factorTok.get(numOf(t)) ?? []), `r:${r.id}:${t.id}`]);
  }
  const misses = seen.frames.flatMap((f) => f.misses ?? []);
  for (const m of misses) if (N % m === 0) bad(`${m} is said not to divide ${N}, but it does`);
  const tried = [...small, ...misses].sort((a, b) => a - b);
  // Up to the square's own root, or up to the last pair's partner (not included).
  const upTo = square ? lastA : lastB - 1;
  const want = Array.from({ length: upTo }, (_, i) => i + 1);
  if (tried.join() !== want.join()) bad(`the numbers tried are not every number from 1 to ${upTo}, once`);

  const listOf = (prefix: string): { values: number[]; rows: DigitRow[] } => {
    const rs = shown.filter((r) => r.kind === 'list' && r.id.startsWith(prefix));
    return { values: rs.flatMap((r) => r.tokens.map(numOf)), rows: rs };
  };
  const fromPair = (r: DigitRow) => r.tokens.every((t) => {
    const s = src(r.id, t.id);
    return s.length === 1 && (factorTok.get(numOf(t)) ?? []).includes(s[0]);
  });
  const dbl = shown.find((r) => r.kind === 'double');
  if (dbl && !square && (numOf(dbl.tokens[0]) !== pairs.length || numOf(dbl.tokens[2]) !== 2 || numOf(dbl.tokens[4]) !== divisors.length)) bad('the pairs are not counted, two factors in each');
  if (dbl && square) {
    const t = dbl.tokens;
    if (t.length !== 7 || numOf(t[0]) !== pairs.length || t[1].text !== '×' || numOf(t[2]) !== 2 || t[3].text !== '−' || numOf(t[4]) !== 1 || numOf(t[6]) !== divisors.length) bad('the pairs are not counted, two factors in each, less 1 for the pair that is one number twice');
  }
  const res = shown.filter((r) => r.kind === 'result');
  const rings = seen.frames.map((f) => f.ringRow).filter(Boolean);
  const shownValue = ask.kind === 'most' ? numOf(res[0]?.tokens[4]) : numOf(res[0]?.tokens[0]);
  if (res.length !== 1 || rings.length !== 1 || rings[0] !== res[0].id || shownValue !== truth) bad('the answer ringed is not the count');
  const lastFrame = seen.frames[seen.frames.length - 1];
  const lastLine = scene.lines[scene.lines.length - 1];
  if (lastLine?.kind !== 'check' || !lastFrame?.tick) bad('the scene does not end on a ticked check');

  if (ask.kind === 'count') {
    const L = listOf('L');
    if (!dbl) bad('the pairs are not counted');
    if (L.values.join() !== divisors.join() || L.rows.some((r) => !fromPair(r))) bad('the list is not every factor, from its pair');
    if (lastFrame?.tick !== L.rows[L.rows.length - 1]?.id) bad('the check is not the list of factors');
  } else if (ask.kind === 'ways') {
    const L = listOf('L');
    const r = res[0];
    if (!r || r.tokens.length !== 2 || r.tokens[1].text !== (truth === 1 ? 'way' : 'ways')) bad(`the answer row is not "${truth} ways"`);
    if (dbl || shown.some((x) => x.kind === 'pick' || x.kind === 'less' || x.kind === 'check')) bad('count, pick or less rows on a ways board');
    if (L.values.join() !== divisors.join() || L.rows.some((x) => !fromPair(x))) bad('the list is not every factor, from its pair');
    if (lastFrame?.tick !== L.rows[L.rows.length - 1]?.id) bad('the check is not the list of factors');
  } else if (ask.kind === 'most') {
    const fromPairTok = (r: DigitRow, t: RowToken | undefined) => {
      const s = t ? src(r.id, t.id) : [];
      return !!t && s.length === 1 && (factorTok.get(numOf(t)) ?? []).includes(s[0]);
    };
    const r = res[0];
    const share = N / truth;
    if (!r || r.tokens.length !== 5 || numOf(r.tokens[0]) !== N || r.tokens[1].text !== '÷' || numOf(r.tokens[2]) !== share || r.tokens[3].text !== '=' || rowTrue(r.tokens) !== true) bad(`the answer row is not ${N} ÷ ${share} = ${truth}`);
    else {
      if (src(r.id, r.tokens[0].id).join() !== `n:${n.id}`) bad('the answer row does not share out the number on the board');
      if (!fromPairTok(r, r.tokens[2]) || !fromPairTok(r, r.tokens[4])) bad('the share and the groups do not come from their pair');
      if (!(share > ask.more)) bad(`a share of ${share} is not more than ${ask.more}`);
    }
    const next = divisors.find((d) => d > truth);
    const c = shown.find((x) => x.kind === 'check');
    if (next === undefined || !c || c.tokens.length !== 5 || numOf(c.tokens[0]) !== N || c.tokens[1].text !== '÷' || numOf(c.tokens[2]) !== next || rowTrue(c.tokens) !== true || lastFrame?.tick !== c.id) bad('the check is not the next factor up, divided');
    else {
      if (src(c.id, c.tokens[0].id).join() !== `n:${n.id}` || !fromPairTok(c, c.tokens[2])) bad('the check does not divide the number by a factor from its pair');
      if (numOf(c.tokens[4]) > ask.more) bad(`the next factor up still gives more than ${ask.more} each`);
    }
    if (dbl || shown.some((x) => x.kind === 'pick' || x.kind === 'list' || x.kind === 'less')) bad('count or list rows on a most-groups board');
  } else if (ask.kind === 'even') {
    const E = listOf('E');
    const pick = shown.find((r) => r.kind === 'pick');
    const less = shown.find((r) => r.kind === 'less');
    if (!dbl) bad('the pairs are not counted');
    if (!pick || pick.tokens.map(numOf).join() !== odd.join() || !fromPair(pick)) bad('the odd factors are not picked out, from their pairs');
    if (!less || numOf(less.tokens[0]) !== divisors.length || numOf(less.tokens[2]) !== odd.length || numOf(less.tokens[4]) !== even.length) bad('the even factors are not all less the odd');
    if (E.values.join() !== even.join() || E.rows.some((r) => !fromPair(r))) bad('the check is not every even factor, from its pair');
    if (lastFrame?.tick !== E.rows[E.rows.length - 1]?.id) bad('the check is not the list of even factors');
  } else {
    const L = listOf('L');
    const pick = shown.find((r) => r.kind === 'pick');
    if (L.values.join() !== divisors.join() || L.rows.some((r) => !fromPair(r))) bad('the list is not every factor, from its pair');
    if (!pick || pick.tokens.map(numOf).join() !== range.join()) bad(`the factors between ${ask.above} and ${ask.below} are ${range.join(', ')}`);
    else if (pick.tokens.some((t) => {
      const s = src(pick.id, t.id)[0] ?? '';
      const k = parseTokenKey(s);
      return !k || !L.rows.some((r) => r.id === k.row) || numOf(seen.tokenAt(s)) !== numOf(t);
    })) bad('the factors picked do not come from the list');
    const c = shown.find((r) => r.kind === 'check');
    if (!c || numOf(c.tokens[0]) !== N || src(c.id, c.tokens[0].id).join() !== `n:${n.id}` || !range.includes(numOf(c.tokens[2])) || lastFrame?.tick !== c.id) bad('the check does not divide by a factor picked');
    else if (pick) {
      const s = src(c.id, c.tokens[2].id)[0] ?? '';
      if (parseTokenKey(s)?.row !== pick.id || numOf(seen.tokenAt(s)) !== numOf(c.tokens[2])) bad('the check does not divide by a factor picked');
    }
  }
  // Nothing on a pairs board is a hidden digit or a tile copy except the number itself.
  for (const r of shown) for (const t of r.tokens) for (const s of src(r.id, t.id)) if (parseTileKey(s)) bad(`row ${r.text}: copies a single digit`);
}
