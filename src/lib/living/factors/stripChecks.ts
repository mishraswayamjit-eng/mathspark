/**
 * The truth rules for multiples-strip scenes (divTypes.ts), on top of the rules every strip
 * and sieve row keeps (divChecks.ts). Returns a list of problems; an empty list means the
 * scene may be shown. The unit tests run this over every bank question the strip can teach,
 * and the registry runs it again before a child sees one.
 *
 *   T1 tracks: the step is the LCM of the numbers (worked out here by Euclid); with two or three
 *      numbers there is one track per number, in order, its dots exactly the multiples of that
 *      number up to the step; the meeting column lights up once, after every track is drawn, and
 *      no smaller number is on every track; a turn there has the meeting value as its answer;
 *   T2 the line: every multiple point is step × its place; the given marks are exactly the
 *      question's numbers (the bound, or the ends of the range, each strict when it is not
 *      allowed); every hop joins neighbouring multiples, from one already drawn; every point is
 *      drawn once; a point is marked outside exactly when it is outside what is asked, and the
 *      "but not" marks are exactly the multiples of that number in the range;
 *   T3 the answer: worked out again from the givens by a second route (top − top mod step;
 *      ⌊hi/k⌋ − ⌈lo/k⌉ + 1; LCM less the shortfall; the one multiple inside), equal to the
 *      scene's answer and to the ringed row;
 *   T4 checks: below or from, the gap from the found multiple to the given number is less than
 *      one step (no better multiple fits); between and short, every number to divide by has
 *      its own check row; every scene has a check.
 *   T5 remainder (mixed-round3.md): one number to divide by; the number divided is exactly the
 *      sum of the lesson's picked numbers, each of which leaves its given remainder (each less
 *      than the divisor); every multiple from 1 step to one past the number is drawn; a row
 *      "number = k × q + r" gives the number back with r what it leaves; the remainders are
 *      added on a row "r1 + r2 = R", the answer is R less one step, and it is the same r (more
 *      than 0, less than one step); a check row "k + answer = R" is ticked.
 */

import { cursorsOf } from '../scene';
import { commonProblems, numOf, resultValue, rowSums } from './divChecks';
import { divBoardAt } from './divState';
import type { StripScene } from './divTypes';

export function stripProblems(scene: StripScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

function euclid(a: number, b: number): number {
  return b === 0 ? a : euclid(b, a % b);
}

function check(scene: StripScene, bad: (msg: string) => void): void {
  if (scene.board !== 'factors' || scene.goal !== 'strip') bad('not a strip scene');
  const ds = scene.divisors;
  if (ds.length < 1 || ds.length > 3 || new Set(ds).size !== ds.length || !ds.every((d) => Number.isInteger(d) && d >= 2)) {
    bad('the numbers to divide by are not one to three different whole numbers');
    return;
  }
  // ── T1 ──
  const lcm = ds.reduce((a, b) => (a / euclid(a, b)) * b);
  if (scene.step !== lcm) bad(`the step is ${scene.step}, but the LCM of ${ds.join(', ')} is ${lcm}`);
  const k = lcm;
  if (ds.length === 1) {
    if (scene.tracks.length > 0) bad('tracks for one number');
  } else {
    if (scene.tracks.length !== ds.length) bad('not one track per number');
    scene.tracks.forEach((t, i) => {
      if (t.step !== ds[i]) bad(`track ${t.id} counts in ${t.step}s, not ${ds[i]}s`);
      if (t.step * t.count !== scene.step) bad(`track ${t.id} does not end where the counts meet`);
    });
    // Where the tracks are drawn to meet: no smaller number is on every one of them.
    const meet = Math.min(scene.step, 100000);
    for (let x = 1; x < meet; x++) if (ds.every((d) => x % d === 0)) { bad(`${x} is on every track before ${scene.step}`); break; }
  }
  const meetFrames: Array<{ line: number; frame: number }> = [];
  const dotsAt = new Map<string, number>();
  const cursors = cursorsOf(scene);
  cursors.forEach((c, i) => {
    const f = scene.lines[c.line].frames[c.frame];
    for (const id of f.dots ?? []) {
      if (!scene.tracks.some((t) => t.id === id)) bad(`dots for a track that is not there (${id})`);
      if (dotsAt.has(id)) bad(`track ${id} is drawn twice`);
      dotsAt.set(id, i);
    }
    if (f.meet) meetFrames.push(c);
  });
  if (scene.tracks.length > 0) {
    if (meetFrames.length !== 1) bad('the meeting column does not light up exactly once');
    const meetAt = meetFrames[0] ? cursors.findIndex((c) => c.line === meetFrames[0].line && c.frame === meetFrames[0].frame) : -1;
    for (const t of scene.tracks) {
      const at = dotsAt.get(t.id);
      if (at === undefined) bad(`track ${t.id} is never drawn`);
      else if (at > meetAt) bad(`the counts meet before track ${t.id} is drawn`);
    }
  } else if (meetFrames.length > 0) bad('a meeting column with no tracks');

  // ── T2 ──
  const top = scene.shape === 'below' && scene.bound !== undefined ? (scene.strict ? scene.bound - 1 : scene.bound) : NaN;
  const r = scene.range;
  const lo = r ? (r.loIn ? r.lo : r.lo + 1) : NaN;
  const hi = r ? (r.hiIn ? r.hi : r.hi - 1) : NaN;
  const wanted = (x: number): boolean => {
    switch (scene.shape) {
      case 'below': return x <= top;
      case 'from':
      case 'add': return x >= (scene.bound ?? Infinity);
      case 'between':
      case 'count': return x >= lo && x <= hi;
      case 'short': return true;
      case 'remainder': return x <= (scene.bound ?? -Infinity);
    }
  };
  const bounds = scene.points.filter((p) => p.kind === 'bound');
  if (scene.shape === 'below' || scene.shape === 'from' || scene.shape === 'add' || scene.shape === 'remainder') {
    if (scene.bound === undefined) bad('no given number');
    if (bounds.length !== 1 || bounds[0].value !== scene.bound || !!bounds[0].strict !== (scene.shape === 'below' && !!scene.strict)) bad('the given mark is not the given number');
  } else if (scene.shape === 'between' || scene.shape === 'count') {
    if (!r) bad('no range');
    else {
      const l = bounds.find((p) => p.id === 'lo');
      const h = bounds.find((p) => p.id === 'hi');
      if (bounds.length !== 2 || !l || !h || l.value !== r.lo || h.value !== r.hi || !!l.strict === r.loIn || !!h.strict === r.hiIn) bad('the range marks are not the ends of the range');
    }
  } else if (bounds.length > 0) bad('given marks on a one-short scene');
  for (const p of scene.points) {
    if (p.kind === 'mult' && (p.place === undefined || !Number.isInteger(p.place) || p.place < 1 || p.value !== k * p.place)) bad(`point ${p.id} (${p.value}) is not ${k} times its place`);
  }
  if (new Set(scene.points.map((p) => p.id)).size !== scene.points.length) bad('a point id is used twice');
  const drawn = new Map<string, number>();
  const outs = new Set<string>();
  const buts = new Set<string>();
  cursors.forEach((c, i) => {
    const f = scene.lines[c.line].frames[c.frame];
    for (const id of f.points ?? []) {
      if (!scene.points.some((p) => p.id === id)) bad(`a point that is not there (${id})`);
      if (drawn.has(id)) bad(`point ${id} is drawn twice`);
      drawn.set(id, i);
    }
    for (const id of f.out ?? []) {
      if (!drawn.has(id)) bad(`point ${id} is marked outside before it is drawn`);
      outs.add(id);
    }
    for (const id of f.but ?? []) buts.add(id);
    for (const id of f.hops ?? []) {
      const h = scene.hops.find((x) => x.id === id);
      const a = scene.points.find((p) => p.id === h?.from);
      const b = scene.points.find((p) => p.id === h?.to);
      if (!h || !a || !b || a.kind !== 'mult' || b.kind !== 'mult') { bad(`hop ${id} does not join two multiples`); continue; }
      if (Math.abs((a.place ?? 0) - (b.place ?? 0)) !== 1) bad(`hop ${id} is not one step`);
      const fromAt = drawn.get(a.id);
      if (fromAt === undefined || fromAt >= i) bad(`hop ${id} starts from a point not yet drawn`);
      if (drawn.get(b.id) !== i) bad(`hop ${id} does not land on the point drawn with it`);
    }
  });
  for (const p of scene.points) if (!drawn.has(p.id)) bad(`point ${p.id} is never drawn`);
  for (const h of scene.hops) if (!cursors.some((c) => (scene.lines[c.line].frames[c.frame].hops ?? []).includes(h.id))) bad(`hop ${h.id} is never drawn`);
  for (const p of scene.points) {
    if (p.kind !== 'mult') { if (outs.has(p.id)) bad(`a given mark ${p.id} is marked outside`); continue; }
    const want = wanted(p.value);
    if (want && outs.has(p.id)) bad(`${p.value} is marked outside, but it is in what is asked`);
    if (!want && !outs.has(p.id)) bad(`${p.value} is outside what is asked, but not marked`);
  }
  const wantBut = scene.but ? scene.points.filter((p) => p.kind === 'mult' && wanted(p.value) && p.value % scene.but! === 0).map((p) => p.id).sort() : [];
  if (Array.from(buts).sort().join() !== wantBut.join()) bad('the "but not" marks are not the multiples of the number left out');

  // ── T3 ──
  let answer = NaN;
  let found = NaN;
  if (scene.shape === 'below') {
    found = top - (top % k);
    if (scene.above !== undefined && found <= scene.above) bad(`${found} is not more than ${scene.above}`);
    answer = scene.digitSum ? String(found).split('').reduce((t, d) => t + Number(d), 0) : found;
  } else if (scene.shape === 'from' || scene.shape === 'add') {
    const B = scene.bound ?? NaN;
    found = B + ((k - (B % k)) % k);
    answer = scene.shape === 'add' ? found - B : scene.digitSum ? String(found).split('').reduce((t, d) => t + Number(d), 0) : found;
  } else if (scene.shape === 'between') {
    const ins: number[] = [];
    for (let x = k; x <= (r?.hi ?? 0) + k; x += k) if (x >= lo && x <= hi) ins.push(x);
    if (ins.length !== 1) bad(`${ins.length} multiples inside the range, not one`);
    answer = found = ins[0];
  } else if (scene.shape === 'short') {
    const rs = scene.remainders ?? [];
    const gaps = ds.map((d, i) => d - rs[i]);
    if (rs.length !== ds.length || new Set(gaps).size !== 1 || rs.some((x, i) => x < 0 || x >= ds[i])) bad('the remainders are not each the same amount short');
    answer = found = k - gaps[0];
  } else if (scene.shape === 'remainder') {
    // ── T5 ──
    const B = scene.bound ?? NaN;
    const rs = scene.remainders ?? [];
    const parts = scene.sumOf ?? [];
    if (ds.length !== 1 || scene.tracks.length > 0) bad('a remainder scene divides by one number, with no tracks');
    if (rs.length < 1 || parts.length !== rs.length) bad('not one picked number for each given remainder');
    if (rs.some((x) => !Number.isInteger(x) || x < 0 || x >= k) || rs.some((x) => !scene.givens.includes(x))) bad('a remainder is not a given one less than the divisor');
    if (!scene.givens.includes(k)) bad(`${k} is not a given number`);
    if (parts.some((a, i) => !Number.isInteger(a) || a < 1 || a % k !== rs[i])) bad('a picked number does not leave its remainder');
    let total = 0;
    for (const a of parts) total += a;
    if (total !== B) bad(`the picked numbers make ${total}, not ${B}`);
    found = B - (B % k);
    answer = B % k;
    if (!(answer > 0 && answer < k)) bad(`${answer} is not a remainder for ${k}`);
    const R = rs.reduce((t, x) => t + x, 0);
    if (rs.length !== 2 || R < k || R - k !== answer) bad(`the remainders make ${R}, which does not leave ${answer} after one ${k}`);
    const places = scene.points.filter((p) => p.kind === 'mult').map((p) => p.place ?? 0).sort((a, b) => a - b);
    const q = found / k;
    if (places.join() !== Array.from({ length: q + 1 }, (_, i) => i + 1).join()) bad(`the multiples drawn are not 1 to ${q + 1} steps`);
  } else {
    const n = (m: number) => Math.floor(hi / m) - Math.ceil(Math.max(lo, 1) / m) + 1;
    answer = n(k) - (scene.but ? n(scene.but) : 0);
    if (scene.but && scene.but % k !== 0) bad(`${scene.but} is not a multiple of ${k}`);
  }
  if (scene.answer !== answer) bad(`the answer is ${answer}, not ${scene.answer}`);
  if (resultValue(scene) !== answer) bad(`the result row does not show ${answer}`);

  // ── T4 ──
  const checks = scene.lines.filter((l) => l.kind === 'check');
  if (checks.length === 0) bad('no check');
  if (scene.shape === 'below' || scene.shape === 'from') {
    const B = scene.bound ?? NaN;
    const gapOk = checks.some((l) => {
      const t = l.tokens ?? [];
      if (rowSums(t) === null || t.length !== 5 || t[1].text !== '−') return false;
      const [a, b, g] = [numOf(t[0]), numOf(t[2]), numOf(t[4])];
      const pair = scene.shape === 'below' ? a === B && b === found : a === found && b === B;
      return pair && (scene.shape === 'below' && scene.strict ? g <= k : g < k);
    });
    if (!gapOk) bad(`no check that ${found} is within one ${k} of ${B}`);
  }
  if (scene.shape === 'remainder') {
    const shape = (l: { tokens?: Array<{ role: string; text: string }> }) => (l.tokens ?? []).map((x) => (x.role === 'num' ? 'n' : x.text)).join(' ');
    const R = (scene.remainders ?? []).reduce((t, x) => t + x, 0);
    const back = scene.lines.some((l) => {
      const t = l.tokens ?? [];
      return shape(l) === 'n = n × n + n' && numOf(t[0]) === scene.bound && numOf(t[2]) === k && numOf(t[2]) * numOf(t[4]) === found && numOf(t[6]) === answer;
    });
    if (!back) bad(`no row giving back ${scene.bound} as ${k} × ${found / k} + ${answer}`);
    const rs = scene.remainders ?? [];
    const adds = scene.lines.some((l) => {
      const t = l.tokens ?? [];
      return shape(l) === 'n + n = n' && numOf(t[0]) === rs[0] && numOf(t[2]) === rs[1] && numOf(t[4]) === R;
    });
    if (!adds) bad(`the remainders are not added to make ${R}`);
    const res = scene.lines.find((l) => l.kind === 'result');
    const rt = res?.tokens ?? [];
    if (!res || shape(res) !== 'n − n = n' || numOf(rt[0]) !== R || numOf(rt[2]) !== k) bad(`the answer row does not take one ${k} out of ${R}`);
    const tick = checks.some((l) => {
      const t = l.tokens ?? [];
      return shape(l) === 'n + n = n' && numOf(t[0]) === k && numOf(t[2]) === answer && numOf(t[4]) === R;
    });
    if (!tick) bad(`no check that ${k} and ${answer} make ${R}`);
  }
  if (scene.shape === 'between' || scene.shape === 'short') {
    for (let i = 0; i < ds.length; i++) {
      const d = ds[i];
      const has = checks.some((l) => {
        const t = l.tokens ?? [];
        if (scene.shape === 'between') return t.length === 5 && numOf(t[0]) === found && t[1].text === '÷' && numOf(t[2]) === d;
        return t.length === 7 && numOf(t[0]) === d && t[3].text === '+' && numOf(t[4]) === (scene.remainders ?? [])[i] && numOf(t[6]) === found;
      });
      if (!has) bad(`no check for ${d}`);
    }
  }

  // Every turn on a picture move: the meeting column's turn answers with the meeting value.
  commonProblems(scene, bad, (line, frame) => {
    const f = scene.lines[line].frames[frame];
    if (f.meet) return f.ask!.choices[f.ask!.answer] === String(k) ? null : `the meeting turn's right choice is not ${k}`;
    return 'a turn on a picture move that is not the meeting';
  });
  for (const c of cursors) divBoardAt(scene, c);
}
