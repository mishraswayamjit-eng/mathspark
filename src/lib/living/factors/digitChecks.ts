/**
 * The truth rules for digit-test scenes. Returns a list of problems; an empty list means
 * the scene may be shown. The unit tests run this over every bank question the scene can
 * teach, and the registry runs it again before a child sees a scene. Written apart from
 * the generator (digitBuild.ts): it works everything out again from the digits.
 *
 *   - every digit shown is the number's digit in that place, copied from its tile;
 *   - the tests are the right ones for the divisor, in order, stopping at the first that
 *     doesn't pass (2: even; 4: last two digits, or odd; 8: last three, or odd; 3 and 9:
 *     digit sum; 11: two totals of every other digit; 6, 12, 18: two tests);
 *   - every sum, product, remainder and difference written is exactly right;
 *   - each number's verdict follows from its rows and agrees with exact division; in a
 *     which scene exactly one number passes, and it is the scene's answer;
 *   - missing digit: digits are tried one after another from the end the question asks for
 *     (0 or 1 up for the smallest, 9 down for the largest), every tried digit's verdict is
 *     right by exact division, every earlier one doesn't work and the last one does; it is
 *     the smallest or largest of all the digits that work (checked over all ten); it fills
 *     every star; "✻ = d" is ringed;
 *   - nudge: the last digits are the numbers' last digits and their product is right; its
 *     last digit is the whole product's last digit (worked out in full); the count reaches
 *     the nearest ending the rule wants (0 or 5 for 5, 0 for 10) and no nearer one; adding or
 *     taking that away makes the whole product divide exactly, and nothing smaller does;
 *   - the scene ends on a ticked check, "N ÷ D = Q", with N × … exactly: Q × D = N;
 *   - every number comes from something really on the board; every row is written once;
 *   - at most two turns, each with one right choice; nothing said uses symbols or words a
 *     child must never hear from us.
 * The 'solve' and 'pairs' scenes get the same walk, then their own rules (digitSolveChecks.ts);
 * so does the Grade 4 'rule' scene (digitRuleChecks.ts).
 */

import { cursorsOf } from '../scene';
import type { RowToken } from './types';
import { digitBoardAt } from './digitState';
import { parseTileKey, parseTokenKey, STAR, type DigitFrame, type DigitRow, type DigitScene } from './digitTypes';
import { ruleChecks } from './digitRuleChecks';
import { pairsChecks, solveChecks } from './digitSolveChecks';

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;
/** Spoken lines use words: no maths symbols. */
const SYMBOLS = /[×÷=+−*/<>≠✓✻]/;
const DIVISORS = new Set([2, 3, 4, 6, 8, 9, 11, 12, 18]);

export function digitProblems(scene: DigitScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

/** A token's value as a whole number, or NaN. */
function num(t: RowToken | undefined): number {
  return t && /^\d+$/.test(t.text) ? Number(t.text) : NaN;
}

interface Expect {
  kind: DigitRow['kind'];
  by: number;
  part?: 0 | 1;
}

/** The rows a number's test must write, worked out from its digits alone, and whether it passes. */
function expectedTests(D: number, digits: number[]): { rows: Expect[]; pass: boolean } {
  const rows: Expect[] = [];
  const last = digits[digits.length - 1];
  const sum = digits.reduce((t, d) => t + d, 0);
  const even = (): boolean => { rows.push({ kind: 'end', by: 2 }); return last % 2 === 0; };
  const lastOf = (k: number, m: number): boolean => {
    if (last % 2 === 1) { rows.push({ kind: 'end', by: 2 }); return false; }
    rows.push({ kind: 'last', by: k });
    return Number(digits.slice(-m).join('')) % k === 0;
  };
  const digitSum = (k: number): boolean => { rows.push({ kind: 'sum', by: k }, { kind: 'fact', by: k }); return sum % k === 0; };
  const eleven = (): boolean => {
    rows.push({ kind: 'alt', by: 11, part: 0 }, { kind: 'alt', by: 11, part: 1 }, { kind: 'diff', by: 11 });
    let odd = 0;
    let evn = 0;
    digits.forEach((d, j) => { if (j % 2 === 0) odd += d; else evn += d; });
    return (odd - evn) % 11 === 0;
  };
  let pass = false;
  switch (D) {
    case 2: pass = even(); break;
    case 3: pass = digitSum(3); break;
    case 4: pass = lastOf(4, 2); break;
    case 6: pass = even() && digitSum(3); break;
    case 8: pass = lastOf(8, 3); break;
    case 9: pass = digitSum(9); break;
    case 11: pass = eleven(); break;
    case 12: pass = lastOf(4, 2) && digitSum(3); break;
    case 18: pass = even() && digitSum(9); break;
  }
  return { rows, pass };
}

function check(scene: DigitScene, bad: (msg: string) => void): void {
  if (scene.board !== 'factors' || scene.goal !== 'digits') bad('not a digit-test scene');
  const D = scene.divisor;
  const own = scene.mode === 'solve' || scene.mode === 'pairs' || scene.mode === 'rule';
  if (!own && (scene.mode === 'nudge' ? D !== 5 && D !== 10 : !DIVISORS.has(D))) { bad(`no digit rule for ${D}`); return; }
  /** A hidden digit in a number: a star, or (solve) one of the scene's letters. */
  const hidden = (c: string) => c === STAR || (scene.mode === 'solve' && (scene.holes ?? []).some((h) => h.name === c));

  const numbers = new Map(scene.numbers.map((n) => [n.id, n]));
  if (numbers.size !== scene.numbers.length) bad('a number id is used twice');
  const rows = new Map(scene.rows.map((r) => [r.id, r]));
  if (rows.size !== scene.rows.length) bad('a row id is used twice');
  for (const r of scene.rows) {
    if (r.text !== r.tokens.map((t) => t.text).join(' ')) bad(`row ${r.id}: text does not match its tokens`);
    if (new Set(r.tokens.map((t) => t.id)).size !== r.tokens.length) bad(`row ${r.id}: a token id is used twice`);
    if (!numbers.has(r.of)) bad(`row ${r.id} works on a number that is not there`);
  }
  const tokenAt = (key: string): RowToken | undefined => {
    const k = parseTokenKey(key);
    return k ? rows.get(k.row)?.tokens.find((t) => t.id === k.token) : undefined;
  };

  // ── Walk the frames: what is on the board when, and where every number comes from ──
  const shownNumbers = new Set<string>();
  const shownRows: string[] = [];
  const filled = new Map<string, number>();
  /** solve: hidden digits shown in their tiles, 'n0:P' → the digit and the frame index. */
  const setAt = new Map<string, { digit: number; at: number }>();
  const rowAt = new Map<string, number>();
  let frameNo = -1;
  const verdictAt = new Map<string, { pass: boolean; frame: DigitFrame }>();
  /** Each row's sources, as written. */
  const sources = new Map<string, Record<string, string[]>>();
  /** The frame each row is written in. */
  const rowFrame = new Map<string, DigitFrame>();
  let asks = 0;
  let fills = 0;
  const frames = scene.lines.flatMap((l) => l.frames);
  scene.lines.forEach((line, l) => {
    if (line.frames.length === 0) bad(`line ${l}: no frames`);
    line.frames.forEach((frame, f) => {
      frameNo++;
      const where = `line ${l} frame ${f}`;
      for (const said of [frame.say, frame.ask?.prompt, frame.ask?.ifNot, ...Object.values(frame.ask?.replies ?? {})]) {
        if (said === undefined) continue;
        if (FORBIDDEN.test(said)) bad(`${where}: a forbidden word in "${said}"`);
        if (SYMBOLS.test(said)) bad(`${where}: a symbol in a spoken line "${said}"`);
      }
      if (!frame.say.trim()) bad(`${where}: says nothing`);

      for (const id of frame.numbers ?? []) {
        if (!numbers.has(id)) bad(`${where}: shows ${id}, which is not a number`);
        if (shownNumbers.has(id)) bad(`${where}: shows ${id} twice`);
        shownNumbers.add(id);
      }
      if (frame.places && !shownNumbers.has(frame.places)) bad(`${where}: colours ${frame.places} before it is shown`);
      if (frame.fill) {
        const n = numbers.get(frame.fill.of);
        if (!n || !n.digits.includes(STAR)) bad(`${where}: fills a number with no stars`);
        if (!Number.isInteger(frame.fill.digit) || frame.fill.digit < 0 || frame.fill.digit > 9) bad(`${where}: fills with ${frame.fill.digit}`);
        if (filled.has(frame.fill.of)) bad(`${where}: fills ${frame.fill.of} twice`);
        filled.set(frame.fill.of, frame.fill.digit);
        fills++;
      }
      /** Is place j of number n known now (a digit, a filled star, a hidden digit shown)? */
      const known = (nid: string, c: string) => !hidden(c) || filled.has(nid) || setAt.has(`${nid}:${c}`);

      /** A source really on the board now, for a token of row `rid`. */
      const sourceOk = (s: string, rid: string, inFrame: string[]): boolean => {
        if (s === 'given') return true;
        if (s.startsWith('try:')) return true;
        if (s.startsWith('n:')) {
          const n = numbers.get(s.slice(2));
          return !!n && shownNumbers.has(n.id) && n.digits.every((c) => known(n.id, c));
        }
        const t = parseTileKey(s);
        if (t) {
          const n = numbers.get(t.num);
          if (!n || !shownNumbers.has(n.id) || t.index >= n.digits.length) return false;
          return known(n.id, n.digits[t.index]);
        }
        const k = parseTokenKey(s);
        if (!k || !tokenAt(s)) return false;
        if (k.row === rid) return false;
        return shownRows.includes(k.row) || inFrame.slice(0, inFrame.indexOf(rid)).includes(k.row);
      };

      const writing = frame.rows ?? [];
      for (const rid of writing) {
        const r = rows.get(rid);
        if (!r) { bad(`${where}: writes ${rid}, which is not a row`); continue; }
        if (shownRows.includes(rid)) bad(`${where}: writes ${rid} twice`);
        if (!shownNumbers.has(r.of)) bad(`${where}: writes ${rid} before its number is shown`);
        const mine: Record<string, string[]> = {};
        for (const [key, srcs] of Object.entries(frame.from ?? {})) {
          const k = parseTokenKey(key);
          if (!k || k.row !== rid) continue;
          if (!r.tokens.some((t) => t.id === k.token)) bad(`${where}: a source for ${key}, which is not a token`);
          for (const s of srcs) if (!sourceOk(s, rid, writing)) bad(`${where}: ${key} comes from nothing (${s})`);
          mine[k.token] = srcs;
        }
        sources.set(rid, mine);
        rowFrame.set(rid, frame);
        rowAt.set(rid, frameNo);
      }
      for (const key of Object.keys(frame.from ?? {})) {
        const k = parseTokenKey(key);
        if (!k || !writing.includes(k.row)) bad(`${where}: a source for ${key}, which is not written now`);
      }
      shownRows.push(...writing.filter((rid) => rows.has(rid)));
      if (frame.set) {
        const n = numbers.get(frame.set.of);
        if (scene.mode !== 'solve' || !n || !n.digits.includes(frame.set.hole) || !hidden(frame.set.hole)) bad(`${where}: shows a hidden digit that is not there`);
        if (!Number.isInteger(frame.set.digit) || frame.set.digit < 0 || frame.set.digit > 9) bad(`${where}: shows ${frame.set.digit} as a digit`);
        if (n && n.digits[0] === frame.set.hole && frame.set.digit === 0) bad(`${where}: a leading zero`);
        const key = `${frame.set.of}:${frame.set.hole}`;
        if (setAt.has(key)) bad(`${where}: shows ${frame.set.hole} twice`);
        setAt.set(key, { digit: frame.set.digit, at: frameNo });
      }
      if (frame.strike) {
        const k = parseTokenKey(frame.strike);
        if (scene.mode !== 'solve' || !k || !tokenAt(frame.strike) || !shownRows.includes(k.row)) bad(`${where}: crosses off ${frame.strike}, which is not there`);
      }
      if (frame.misses && scene.mode !== 'pairs') bad(`${where}: misses outside a pairs scene`);

      for (const s of frame.lift ?? []) {
        const t = parseTileKey(s);
        const ok = t
          ? shownNumbers.has(t.num) && t.index < (numbers.get(t.num)?.digits.length ?? 0)
          : !!parseTokenKey(s) && !!tokenAt(s) && shownRows.includes(parseTokenKey(s)!.row);
        if (!ok) bad(`${where}: lights up ${s}, which is not there`);
      }
      if (frame.verdict) {
        if (!shownNumbers.has(frame.verdict.of)) bad(`${where}: a verdict on a number not shown`);
        if (verdictAt.has(frame.verdict.of)) bad(`${where}: a second verdict on ${frame.verdict.of}`);
        verdictAt.set(frame.verdict.of, { pass: frame.verdict.pass, frame });
      }
      if (frame.ringRow && !shownRows.includes(frame.ringRow)) bad(`${where}: rings a row not written`);
      if (frame.tick && !shownRows.includes(frame.tick)) bad(`${where}: ticks a row not written`);
      if (frame.ask) {
        asks++;
        const ask = frame.ask;
        if (l === 0 && f === 0) bad(`${where}: a turn before anything is on the board`);
        if (ask.answer < 0 || ask.answer >= ask.choices.length) bad(`${where}: ask answer out of range`);
        if (new Set(ask.choices).size !== ask.choices.length || ask.choices.length < 2) bad(`${where}: the choices are not different`);
        for (const c of Object.keys(ask.replies ?? {}).map(Number)) if (c === ask.answer || c >= ask.choices.length) bad(`${where}: a reply for the choice that works`);
      }
    });
  });
  if (asks > 2) bad('more than two turns');
  for (const r of scene.rows) if (!shownRows.includes(r.id)) bad(`row ${r.id} is never written`);
  for (const n of scene.numbers) if (!shownNumbers.has(n.id)) bad(`number ${n.id} is never shown`);
  // The board can be worked out at every point.
  for (const cur of cursorsOf(scene)) digitBoardAt(scene, cur);

  // ── Helpers for reading rows ──
  const src = (rid: string, token: string): string[] => sources.get(rid)?.[token] ?? [];
  const digitsOf = (id: string): string[] => numbers.get(id)?.digits ?? [];
  /** Row tokens "a + b + … = S": the addends and the total. */
  const sumParts = (r: DigitRow): { addends: RowToken[]; total: RowToken | undefined } | null => {
    const t = r.tokens;
    const eq = t.findIndex((k) => k.text === '=');
    if (eq < 1 || eq !== t.length - 2) return null;
    const left = t.slice(0, eq);
    const addends = left.filter((_, i) => i % 2 === 0);
    if (left.some((k, i) => (i % 2 === 1 ? k.text !== '+' : k.role !== 'num'))) return null;
    return { addends, total: t[t.length - 1] };
  };
  /** "S = k × q (+ r)": true and a proper remainder. Returns whether there is no remainder. */
  const factOk = (r: DigitRow, where: string, total: number, k: number): boolean => {
    const t = r.tokens;
    const [s, eq, kk, x, q, pl, rr] = t;
    if (eq?.text !== '=' || x?.text !== '×' || num(kk) !== k || !(t.length === 5 || (t.length === 7 && pl?.text === '+'))) { bad(`${where}: not "S = ${k} × q + r"`); return false; }
    const rem = t.length === 7 ? num(rr) : 0;
    if (num(s) !== total) bad(`${where}: starts from ${s?.text}, not ${total}`);
    if (num(kk) * num(q) + rem !== num(s)) bad(`${where}: not true`);
    if (!(rem >= 0 && rem < k) || (t.length === 7 && rem === 0)) bad(`${where}: ${rem} is not a remainder for ${k}`);
    if (!(num(q) >= 1)) bad(`${where}: no whole ${k} in ${total}`);
    return rem === 0;
  };
  const checkRow = (r: DigitRow, where: string, value: number, from: string) => {
    const [n, dv, d, eq, q] = r.tokens;
    if (r.tokens.length !== 5 || dv.text !== '÷' || eq.text !== '=') { bad(`${where}: not "N ÷ D = Q"`); return; }
    if (num(n) !== value || src(r.id, n.id).join() !== from) bad(`${where}: does not divide ${value} from the board`);
    if (num(d) !== D || src(r.id, d.id).join() !== 'given') bad(`${where}: does not divide by ${D}`);
    if (num(q) * D !== value) bad(`${where}: ${value} ÷ ${D} is not ${q.text}`);
    if (scene.lines[scene.lines.length - 1].kind !== 'check' || !scene.lines[scene.lines.length - 1].frames.some((fr) => fr.tick === r.id)) bad(`${where}: the scene does not end on this check, ticked`);
  };
  const lastFrame = frames[frames.length - 1];
  if (!lastFrame?.tick) bad('the scene does not end on a ticked check');
  if (own) {
    const seen = {
      rows,
      shownRows,
      src,
      rowAt,
      frames,
      setAt,
      tokenAt,
    };
    if (scene.mode === 'solve') solveChecks(scene, seen, bad);
    else if (scene.mode === 'rule') ruleChecks(scene, seen, bad);
    else pairsChecks(scene, seen, bad);
    return;
  }
  const checks = scene.rows.filter((r) => r.kind === 'check');
  if (checks.length !== 1) bad('not exactly one check');

  if (scene.mode === 'which') {
    // ── Which number passes ──
    const passers: number[] = [];
    const values = new Set<number>();
    scene.lines.forEach((line, l) => {
      if (l < scene.lines.length - 1 && line.kind !== 'number') bad(`line ${l} should test a number`);
    });
    for (const n of scene.numbers) {
      const where = `number ${n.id} (${n.digits.join('')})`;
      if (n.digits.length < 2 || n.digits.length > 6 || n.digits.some((c) => !/^\d$/.test(c)) || n.digits[0] === '0') { bad(`${where}: not a whole number`); continue; }
      const value = Number(n.digits.join(''));
      if (values.has(value)) bad(`${where}: listed twice`);
      values.add(value);
      const ds = n.digits.map(Number);
      const want = expectedTests(D, ds);
      const mine = shownRows.map((id) => rows.get(id)!).filter((r) => r.of === n.id && r.kind !== 'check');
      if (mine.length !== want.rows.length || want.rows.some((e, i) => mine[i].kind !== e.kind || mine[i].by !== e.by || (e.part !== undefined && mine[i].part !== e.part))) {
        bad(`${where}: the tests are not the rule for ${D} (${mine.map((r) => r.kind + r.by).join(', ')})`);
        continue;
      }
      let pass = true;
      const tile = (j: number) => `d:${n.id}:${j}`;
      const totals: Record<string, number> = {};
      for (const r of mine) {
        const rw = `${where} row ${r.id} (${r.text})`;
        const t = r.tokens;
        if (r.kind === 'end') {
          const last = ds[ds.length - 1];
          if (t.length !== 3 || t[0].text !== 'ends in' || num(t[1]) !== last || src(r.id, t[1].id).join() !== tile(ds.length - 1)) bad(`${rw}: not its last digit`);
          if (t[2]?.text !== (last % 2 === 0 ? 'even' : 'odd')) bad(`${rw}: ${last} is not ${t[2]?.text}`);
          pass = pass && last % 2 === 0;
        } else if (r.kind === 'last') {
          const m = r.by === 4 ? 2 : r.by === 8 ? 3 : 0;
          const tail = n.digits.slice(-m).join('');
          const want0 = Array.from({ length: m }, (_, j) => tile(ds.length - m + j)).join();
          if (!m || t[0]?.text !== tail || tail.startsWith('0') || src(r.id, t[0].id).join() !== want0) bad(`${rw}: not its last ${m} digits`);
          pass = factOk(r, rw, Number(tail), r.by) && pass;
        } else if (r.kind === 'sum' || r.kind === 'alt') {
          const parts = sumParts(r);
          const places = r.kind === 'sum' ? ds.map((_, j) => j) : ds.map((_, j) => j).filter((j) => j % 2 === r.part);
          if (!parts || parts.addends.length !== places.length) { bad(`${rw}: not a sum of the right digits`); continue; }
          parts.addends.forEach((a, i) => {
            if (num(a) !== ds[places[i]] || src(r.id, a.id).join() !== tile(places[i])) bad(`${rw}: ${a.text} is not the digit in place ${places[i] + 1}`);
          });
          const total = places.reduce((s, j) => s + ds[j], 0);
          if (num(parts.total) !== total) bad(`${rw}: the digits add up to ${total}`);
          totals[r.id] = total;
          if (parts.total) totals[`${r.id}:${parts.total.id}`] = total;
        } else if (r.kind === 'fact') {
          const sumRow = mine.find((x) => x.kind === 'sum');
          const sTok = sumRow?.tokens[sumRow.tokens.length - 1];
          if (!sumRow || !sTok || src(r.id, r.tokens[0]?.id ?? '').join() !== `r:${sumRow.id}:${sTok.id}`) bad(`${rw}: does not start from the digit sum`);
          pass = factOk(r, rw, sumRow ? totals[sumRow.id] ?? NaN : NaN, r.by) && pass;
        } else if (r.kind === 'diff') {
          const alts = mine.filter((x) => x.kind === 'alt');
          const [A, mi, B, eq, d] = t;
          if (t.length !== 5 || mi.text !== '−' || eq.text !== '=') { bad(`${rw}: not "A − B = d"`); continue; }
          const froms = [src(r.id, A.id), src(r.id, B.id)].map((s) => s.join());
          const totalKeys = alts.map((x) => `r:${x.id}:${x.tokens[x.tokens.length - 1].id}`);
          if (froms.slice().sort().join('|') !== totalKeys.slice().sort().join('|')) bad(`${rw}: does not compare the two totals`);
          const vals = alts.map((x) => totals[x.id]);
          if (num(A) !== Math.max(...vals) || num(B) !== Math.min(...vals) || num(A) - num(B) !== num(d)) bad(`${rw}: not true`);
          pass = pass && num(d) % 11 === 0;
        }
      }
      if (pass !== want.pass) bad(`${where}: the rows say ${pass ? 'it passes' : 'it does not'}, the rule says otherwise`);
      if (pass !== (value % D === 0)) bad(`${where}: the verdict does not agree with dividing by ${D}`);
      const verdict = verdictAt.get(n.id);
      if (!verdict) bad(`${where}: no verdict`);
      else {
        if (verdict.pass !== (value % D === 0)) bad(`${where}: the verdict is not what dividing by ${D} gives`);
        const lastRow = mine[mine.length - 1];
        if (lastRow && rowFrame.get(lastRow.id) !== verdict.frame) bad(`${where}: the verdict is not given with its last test`);
      }
      if (value % D === 0) passers.push(value);
    }
    if (passers.length !== 1) bad(`${passers.length} numbers pass, not exactly one`);
    else if (scene.answer !== passers[0]) bad(`the answer is ${passers[0]}, not ${scene.answer}`);
    const c = checks[0];
    if (c) {
      const passer = scene.numbers.find((n) => Number(n.digits.join('')) === passers[0]);
      if (!passer || c.of !== passer.id) bad('the check is not on the number that passes');
      else checkRow(c, 'check', passers[0], 'n:' + passer.id);
    }
    return;
  }

  if (scene.mode === 'nudge') {
    checkNudge(scene, bad, src, frames);
    return;
  }

  // ── Missing digit ──
  if (scene.numbers.length !== 1) { bad('a missing-digit scene has one number'); return; }
  if (D !== 3 && D !== 9) { bad(`digits are tried only for 3 and 9, not ${D}`); return; }
  if (scene.pick !== 'smallest' && scene.pick !== 'largest') { bad('which digit is asked for is missing'); return; }
  const n = scene.numbers[0];
  const chars = n.digits;
  if (chars.some((c) => c !== STAR && !/^\d$/.test(c)) || chars[0] === '0') { bad('not a pattern of digits and stars'); return; }
  const starAt = chars.map((c, j) => (c === STAR ? j : -1)).filter((j) => j >= 0);
  const seenAt = chars.map((c, j) => (c === STAR ? -1 : j)).filter((j) => j >= 0);
  if (starAt.length === 0 || seenAt.length === 0) { bad('no star, or nothing to see'); return; }
  const lowest = starAt.includes(0) ? 1 : 0;
  const kinds = scene.lines.map((l) => l.kind);
  const tryLines = kinds.slice(1, -2);
  if (kinds[0] !== 'number' || tryLines.length === 0 || tryLines.some((k) => k !== 'try') || kinds[kinds.length - 2] !== 'fill' || kinds[kinds.length - 1] !== 'check') bad('the lines are not: number, tries, fill, check');
  const value = (d: number) => Number(chars.map((c) => (c === STAR ? String(d) : c)).join(''));
  const working: number[] = [];
  for (let d = lowest; d <= 9; d++) if (value(d) % D === 0) working.push(d);
  if (working.length === 0) { bad('no digit works'); return; }
  const want = scene.pick === 'smallest' ? working[0] : working[working.length - 1];
  if (scene.answer !== want) bad(`the ${scene.pick} digit is ${want}, not ${scene.answer}`);

  // What the tries add to: the digits we can see (a known row when there are two or more).
  const K = seenAt.reduce((t, j) => t + Number(chars[j]), 0);
  const known = scene.rows.find((r) => r.kind === 'known');
  let baseFrom: string;
  if (seenAt.length >= 2) {
    if (!known) { bad('the digits we can see are not added'); return; }
    const parts = sumParts(known);
    if (!parts || parts.addends.length !== seenAt.length) bad('the known row does not add the digits we can see');
    else {
      parts.addends.forEach((a, i) => {
        if (num(a) !== Number(chars[seenAt[i]]) || src(known.id, a.id).join() !== `d:${n.id}:${seenAt[i]}`) bad(`the known row's ${a.text} is not the digit in place ${seenAt[i] + 1}`);
      });
      if (num(parts.total) !== K) bad(`the digits we can see add up to ${K}`);
    }
    baseFrom = `r:${known.id}:${known.tokens[known.tokens.length - 1].id}`;
  } else {
    if (known) bad('a known row with one digit');
    baseFrom = `d:${n.id}:${seenAt[0]}`;
  }

  const tries = shownRows.map((id) => rows.get(id)!).filter((r) => r.kind === 'try');
  const facts = shownRows.map((id) => rows.get(id)!).filter((r) => r.kind === 'fact');
  if (tries.length === 0 || facts.length !== tries.length) { bad('every try needs its times-table row'); return; }
  const start = scene.pick === 'smallest' ? lowest : 9;
  const step = scene.pick === 'smallest' ? 1 : -1;
  tries.forEach((r, i) => {
    const where = `try ${r.text}`;
    const d = start + i * step;
    if (r.digit !== d) bad(`${where}: should try ${d}, not ${r.digit}`);
    const parts = sumParts(r);
    if (!parts || parts.addends.length !== 1 + starAt.length) { bad(`${where}: not the digits we can see plus each star`); return; }
    const [b, ...gs] = parts.addends;
    if (num(b) !== K || src(r.id, b.id).join() !== baseFrom) bad(`${where}: does not start from the digits we can see`);
    gs.forEach((g) => { if (num(g) !== d || src(r.id, g.id).join() !== 'try:' + d) bad(`${where}: a star is not ${d}`); });
    const s = K + starAt.length * d;
    if (num(parts.total) !== s) bad(`${where}: adds up to ${s}`);
    const fact = facts[i];
    const fw = `times-table row ${fact.text}`;
    if (fact.digit !== d || fact.by !== D) bad(`${fw}: not for the try of ${d}`);
    if (src(fact.id, fact.tokens[0]?.id ?? '').join() !== `r:${r.id}:${parts.total?.id}`) bad(`${fw}: does not start from the try's total`);
    if (shownRows.indexOf(fact.id) < shownRows.indexOf(r.id)) bad(`${fw}: comes before its try`);
    const works = factOk(fact, fw, s, D);
    if (works !== (value(d) % D === 0)) bad(`${fw}: the verdict does not agree with dividing ${value(d)} by ${D}`);
    const lastTry = i === tries.length - 1;
    if (works !== lastTry) bad(`${where}: ${lastTry ? 'the last try should work' : 'an earlier try works, so we should stop there'}`);
  });
  const found = tries[tries.length - 1].digit;
  if (found !== want) bad(`the tries stop at ${found}, but the ${scene.pick} digit is ${want}`);

  const fillFrame = frames.find((fr) => fr.fill);
  if (fills !== 1 || !fillFrame || fillFrame.fill!.digit !== found) bad('the stars are not filled with the digit found');
  const lastFact = facts[facts.length - 1];
  if (fillFrame && lastFact && frames.indexOf(fillFrame) <= frames.indexOf(rowFrame.get(lastFact.id)!)) bad('the stars are filled before the digit is found');
  const res = scene.rows.filter((r) => r.kind === 'result');
  if (res.length !== 1) bad('not exactly one answer row');
  else {
    const [st, eq, v] = res[0].tokens;
    if (res[0].tokens.length !== 3 || st.text !== STAR || eq.text !== '=' || num(v) !== found || num(v) !== scene.answer) bad(`the answer row is not "${STAR} = ${found}"`);
    if (src(res[0].id, v?.id ?? '').join() !== `d:${n.id}:${starAt[0]}`) bad('the answer does not come from the filled star');
    if (!frames.some((fr) => fr.ringRow === res[0].id)) bad('the answer is not ringed');
  }
  const c = checks[0];
  if (c && found !== undefined) checkRow(c, 'check', value(found), 'n:' + n.id);
}

/** The least number to add to (or take from) a product so that 5 or 10 divides it. */
function checkNudge(scene: DigitScene, bad: (msg: string) => void, src: (rid: string, token: string) => string[], frames: DigitFrame[]): void {
  const D = scene.divisor;
  const add = scene.direction === 'add';
  if (scene.direction !== 'add' && scene.direction !== 'take') { bad('add or take away is missing'); return; }
  const [na, nb] = scene.numbers;
  if (scene.numbers.length !== 2 || !na || !nb) { bad('a nudge multiplies two numbers'); return; }
  for (const n of scene.numbers) if (n.digits.some((c) => !/^\d$/.test(c)) || n.digits[0] === '0') { bad(`${n.digits.join('')} is not a whole number`); return; }
  const a = Number(na.digits.join(''));
  const b = Number(nb.digits.join(''));
  const P = a * b;
  const endings = D === 5 ? [0, 5] : [0];
  const get = (kind: DigitRow['kind']) => scene.rows.filter((r) => r.kind === kind);
  const one = (kind: DigitRow['kind']): DigitRow | undefined => {
    const rs = get(kind);
    if (rs.length !== 1) bad(`not exactly one ${kind} row`);
    return rs[0];
  };
  const key = (r: DigitRow, id: string) => `r:${r.id}:${id}`;
  const five = (r: DigitRow | undefined, op: string): RowToken[] | null => {
    if (!r) return null;
    const t = r.tokens;
    if (t.length !== 5 || t[1].text !== op || t[3].text !== '=') { bad(`row ${r.text} is not "a ${op} b = c"`); return null; }
    return t;
  };
  const sign = add ? '+' : '−';

  // The last digits, multiplied.
  const unit = one('unit');
  const ut = five(unit, '×');
  const x = a % 10;
  const y = b % 10;
  if (unit && ut) {
    if (num(ut[0]) !== x || src(unit.id, ut[0].id).join() !== `d:${na.id}:${na.digits.length - 1}`) bad(`${unit.text}: ${ut[0].text} is not the last digit of ${a}`);
    if (num(ut[2]) !== y || src(unit.id, ut[2].id).join() !== `d:${nb.id}:${nb.digits.length - 1}`) bad(`${unit.text}: ${ut[2].text} is not the last digit of ${b}`);
    if (num(ut[4]) !== x * y) bad(`${unit.text}: not true`);
  }
  const u = (x * y) % 10;
  if (P % 10 !== u) bad(`${a} × ${b} does not end in ${u}`);

  // Counting to the nearest ending the rule wants.
  const count = one('count');
  const ct = five(count, sign);
  let k = NaN;
  if (count && ct && unit && ut) {
    if (num(ct[0]) !== u || src(count.id, ct[0].id).join() !== key(unit, ut[4].id)) bad(`${count.text}: does not start from the last digit of ${ut[4].text}`);
    k = num(ct[2]);
    const t = add ? u + k : u - k;
    if (num(ct[4]) !== t || t < 0) bad(`${count.text}: not true`);
    if (!endings.includes(t % 10)) bad(`${count.text}: ${t} does not end in ${endings.join(' or ')}`);
    for (let j = 0; j < k; j++) if (endings.includes((((add ? u + j : u - j) % 10) + 10) % 10)) bad(`${count.text}: ${j} would do already`);
    if (!(k >= 1 && k <= 9)) bad(`${count.text}: ${k} is not 1 to 9`);
  }
  // The whole product, worked out: the number found works, and nothing smaller does.
  if (Number.isInteger(k)) {
    if ((add ? P + k : P - k) % D !== 0) bad(`${P} ${sign} ${k} is not divisible by ${D}`);
    for (let j = 0; j < k; j++) if ((add ? P + j : P - j) % D === 0) bad(`${P} ${sign} ${j} is divisible by ${D} already`);
  }
  if (scene.answer !== k) bad(`the answer is ${k}, not ${scene.answer}`);

  const res = one('result');
  if (res && count && ct) {
    const [w, v] = res.tokens;
    if (res.tokens.length !== 2 || w.text !== (add ? 'add' : 'take away') || num(v) !== k || src(res.id, v.id).join() !== key(count, ct[2].id)) bad(`the answer row is not "${add ? 'add' : 'take away'} ${k}"`);
    if (!frames.some((f) => f.ringRow === res.id)) bad('the answer is not ringed');
  }
  const prod = one('prod');
  const pt = five(prod, '×');
  if (prod && pt) {
    if (num(pt[0]) !== a || src(prod.id, pt[0].id).join() !== 'n:' + na.id) bad(`${prod.text}: does not start from ${a}`);
    if (num(pt[2]) !== b || src(prod.id, pt[2].id).join() !== 'n:' + nb.id) bad(`${prod.text}: does not multiply by ${b}`);
    if (num(pt[4]) !== P) bad(`${prod.text}: ${a} × ${b} is ${P}`);
  }
  const adj = one('adj');
  const at = five(adj, sign);
  if (adj && at && prod && pt && res) {
    if (num(at[0]) !== P || src(adj.id, at[0].id).join() !== key(prod, pt[4].id)) bad(`${adj.text}: does not start from the product`);
    if (num(at[2]) !== k || src(adj.id, at[2].id).join() !== key(res, res.tokens[1]?.id ?? '')) bad(`${adj.text}: does not ${add ? 'add' : 'take away'} the answer`);
    if (num(at[4]) !== (add ? P + k : P - k)) bad(`${adj.text}: not true`);
  }
  const c = one('check');
  if (c && adj && at) {
    const [N, dv, d, eq, q] = c.tokens;
    if (c.tokens.length !== 5 || dv.text !== '÷' || eq.text !== '=') bad('the check is not "N ÷ D = Q"');
    else {
      if (num(N) !== num(at[4]) || src(c.id, N.id).join() !== key(adj, at[4].id)) bad('the check does not divide the new number');
      if (num(d) !== D || src(c.id, d.id).join() !== 'given') bad(`the check does not divide by ${D}`);
      if (num(q) * D !== num(N)) bad(`the check: ${N.text} ÷ ${D} is not ${q.text}`);
    }
    const lastLine = scene.lines[scene.lines.length - 1];
    if (lastLine.kind !== 'check' || !lastLine.frames.some((f) => f.tick === c.id)) bad('the scene does not end on the check, ticked');
  }
  const kinds = scene.lines.map((l) => l.kind).join();
  if (kinds !== 'number,count,result,check') bad('the lines are not: numbers, count, answer, check');
}
