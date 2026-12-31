/**
 * The truth rules for sieve scenes (divTypes.ts), on top of the rules every strip and sieve
 * row keeps (divChecks.ts). Returns a list of problems; an empty list means the scene may be
 * shown. The unit tests run this over every bank question the sieve can teach, and the
 * registry runs it again before a child sees one. Nothing here is shared with sieveBuild.ts:
 * the cells, the crosses and the answer are all worked out again from the scene's source.
 *
 *   S1 cells: grid 0 holds exactly the numbers of the scene's source (a range in rows of ten
 *      by units digit, a list or the multiples in one row, the digits grid), each in its
 *      place; grid 1 (reversed) holds each ringed prime of grid 0 with its digits reversed;
 *   S2 crossing: each move crosses exactly the cells of the grid in play, still standing, that
 *      fail its rule (worked out here), and nothing else; a prime rule's p is prime; the clues
 *      are used in the order given, after the sieve for primes;
 *   S3 rings: a ring for primes comes only after 1 and the multiples of every prime up to the
 *      square root of the grid's largest number are crossed (for even primes, the 2s); it rings
 *      every cell still standing (the even ones, for even primes), and every ringed cell is
 *      prime; the ring after the clues is every cell still standing;
 *   S4 rows: a clue (other than one about 2s, which is odd or even at sight) or a divisor test
 *      writes one row for each cell still standing, before it crosses, and the remainder on
 *      that row decides the cross ("41 = 3 × 13 + 2" leaves 2, not 1); a row after a prime's
 *      cross is about a cell that move crossed, each at most once;
 *   S5 the answer: worked out again from the source alone by trial division (the primes, the
 *      digits reversed, each clue's remainder), equal to the scene's answer and to the ringed
 *      row; a turn on a crossing move answers with a number that move crosses, and its other
 *      choices are numbers of that grid left standing.
 *   S6 three factors (mixed-round3.md): the list is exactly the square numbers from 1 to the
 *      largest given number, in order; the one clue crosses exactly the ones without exactly
 *      three factors (counted here by trial division) and writes no rows; the answer is also
 *      the count over every whole number from 1 to the bound, squares or not.
 */

import { cursorsOf } from '../scene';
import { commonProblems, numOf, resultValue } from './divChecks';
import type { DivLine, SieveRule, SieveScene } from './divTypes';

export function sieveProblems(scene: SieveScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

/** Trial division: our own, not the generator's. */
function prime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d <= Math.sqrt(n); d++) if (n % d === 0) return false;
  return true;
}

/** Does the rule cross n out? (Its own wording, not ruleKeeps.) */
function crosses(rule: SieveRule, n: number): boolean {
  if (rule.kind === 'one') return n === 1;
  if (rule.kind === 'multiples') return n !== rule.p && n % rule.p === 0;
  if (rule.kind === 'remainder') return n % rule.d !== rule.r;
  if (rule.kind === 'three') return factorCount(n) !== 3;
  return rule.n % n !== 0;
}

/** How many whole numbers go into n exactly: our own count, not the generator's. */
function factorCount(n: number): number {
  let c = 0;
  for (let d = 1; d * d <= n; d++) if (n % d === 0) c += d * d === n ? 1 : 2;
  return c;
}

const reversed = (n: number) => Number(String(n).split('').reverse().join(''));

/** The numbers a source holds, each with its row and column. */
function expectedGrid0(scene: SieveScene): Array<{ value: number; row: number; col: number }> | null {
  const s = scene.source;
  const out: Array<{ value: number; row: number; col: number }> = [];
  if (s.kind === 'range') {
    const top = Math.floor((s.lo - 1) / 10);
    for (let n = s.lo; n <= s.hi; n++) out.push({ value: n, row: Math.floor((n - 1) / 10) - top, col: (n - 1) % 10 });
  } else if (s.kind === 'digits') {
    s.digits.forEach((t, row) => s.digits.forEach((u, col) => out.push({ value: t * 10 + u, row, col })));
  } else if (s.kind === 'list') {
    s.values.forEach((n, col) => out.push({ value: n, row: 0, col }));
  } else if (s.kind === 'multiples') {
    for (let n = s.step, col = 0; n < s.below; n += s.step, col++) out.push({ value: n, row: 0, col });
  } else return null;
  return out;
}

/** A row "a = b × q" or "a = b × q + r": its numbers, or null when it is not that shape. */
function divisionRow(line: DivLine): { a: number; b: number; q: number; r: number } | null {
  const t = line.tokens ?? [];
  const shape = t.map((x) => (x.role === 'num' ? 'n' : x.text)).join(' ');
  if (shape === 'n = n × n') return { a: numOf(t[0]), b: numOf(t[2]), q: numOf(t[4]), r: 0 };
  if (shape === 'n = n × n + n') return { a: numOf(t[0]), b: numOf(t[2]), q: numOf(t[4]), r: numOf(t[6]) };
  return null;
}

/** The cells a row says it is about (its numbers' sources). */
function cellsOfRow(line: DivLine): string[] {
  const out: string[] = [];
  for (const f of line.frames) for (const list of Object.values(f.from ?? {})) for (const s of list) {
    const m = /^cell:(.+)$/.exec(s);
    if (m) out.push(m[1]);
  }
  return out;
}

function check(scene: SieveScene, bad: (msg: string) => void): void {
  if (scene.board !== 'factors' || scene.goal !== 'sieve') bad('not a sieve scene');

  // ── S1 ──
  const want0 = expectedGrid0(scene);
  const g0 = scene.cells.filter((c) => c.grid === 0);
  if (!want0 || want0.length !== g0.length || want0.some((w, i) => g0[i].value !== w.value || g0[i].row !== w.row || g0[i].col !== w.col)) {
    bad('the cells of grid 0 are not the numbers asked about, in place');
  }
  if (new Set(scene.cells.map((c) => c.id)).size !== scene.cells.length) bad('a cell id is used twice');
  const byId = new Map(scene.cells.map((c) => [c.id, c]));
  for (const c of scene.cells) {
    const gr = scene.grids[c.grid];
    if (!gr || c.row < 0 || c.row >= gr.rows || c.col < 0 || c.col >= gr.cols) bad(`cell ${c.id} is outside its grid`);
  }
  if (scene.grids.length !== (scene.shape === 'reverse' ? 2 : 1)) bad('the wrong number of grids');

  // ── S2 to S4: walk the moves ──
  const crossed = new Set<string>();
  const kept = new Set<string>();
  const spawned = new Set<string>();
  const drawn = new Set<number>();
  const applied = [new Set<number>(), new Set<number>()];
  const oneGone = [false, false];
  const primeRung = [false, false];
  let clueAt = 0;
  let clueRung = false;
  let grid = -1;
  /** The latest picture move that crossed or ringed, and the written rows since it. */
  let lastCross: { rule: SieveRule; cells: string[] } | undefined;
  let rows: DivLine[] = [];
  const evidenced = new Set<string>();
  const standing = (g: number) => scene.cells.filter((x) => x.grid === g && !crossed.has(x.id) && (g === 0 || spawned.has(x.id)));

  for (const c of cursorsOf(scene)) {
    const line = scene.lines[c.line];
    const f = line.frames[c.frame];
    const where = `line ${c.line}`;
    if (f.grid !== undefined) {
      if (f.grid !== drawn.size) bad(`${where}: grid ${f.grid} drawn out of turn`);
      drawn.add(f.grid);
      grid = f.grid;
    }
    if (f.spawn) {
      for (const id of f.spawn) spawned.add(id);
      const g1 = scene.cells.filter((x) => x.grid === 1);
      if (scene.shape !== 'reverse' || f.grid !== 1) bad(`${where}: cells brought in where nothing is reversed`);
      if (f.spawn.join() !== g1.map((x) => x.id).join()) bad(`${where}: does not bring in every reversed cell`);
      const primes0 = g0.filter((x) => kept.has(x.id));
      if (g1.length !== primes0.length || g1.some((x, i) => x.from !== primes0[i].id || x.value !== reversed(primes0[i].value) || x.col !== i || x.row !== 0)) {
        bad(`${where}: the reversed cells are not the ringed primes reversed`);
      }
    }

    if (line.kind !== 'pic') {
      if (c.frame !== 0) continue;
      rows.push(line);
      // S4: a row straight after a prime's cross is about a cell it crossed.
      if (line.group === 'ev' && lastCross?.rule.kind === 'multiples') {
        const p = lastCross.rule.p;
        const d = divisionRow(line);
        const cs = cellsOfRow(line);
        if (!d || d.r !== 0 || d.b !== p || cs.length !== 1 || !lastCross.cells.includes(cs[0]) || byId.get(cs[0])?.value !== d.a) {
          bad(`${where}: a row for ${p} that is not about a number it crossed`);
        } else if (evidenced.has(cs[0])) bad(`${where}: ${d.a} is shown twice`);
        else evidenced.add(cs[0]);
      }
      continue;
    }
    if (!f.cross && !f.keep) continue;

    if (f.cross) {
      const { rule, cells } = f.cross;
      if (grid < 0) bad(`${where}: crosses before a grid is drawn`);
      if (cells.some((id) => byId.get(id)?.grid !== grid)) bad(`${where}: crosses a cell that is not on the grid in play`);
      if (rule.kind === 'multiples' && !prime(rule.p)) bad(`${where}: ${rule.p} is not a prime`);
      const visible = standing(grid);
      const must = visible.filter((x) => crosses(rule, x.value)).map((x) => x.id).sort();
      const did = [...cells].sort();
      const vals = (ids: string[]) => ids.map((id) => byId.get(id)?.value).join(' ') || 'nothing';
      if (did.join() !== must.join()) bad(`${where}: crosses ${vals(did)}, not ${vals(must)}`);

      if (rule.kind === 'multiples' || rule.kind === 'one') {
        if (!scene.primes || clueAt > 0) bad(`${where}: a move for primes where the sieve does not run`);
        if (primeRung[grid]) bad(`${where}: a move for primes after the primes are ringed`);
        if (rule.kind === 'multiples') applied[grid]?.add(rule.p);
        else oneGone[grid] = true;
      } else {
        const clue = scene.clues[clueAt];
        if (!clue || JSON.stringify(clue) !== JSON.stringify(rule)) bad(`${where}: a clue that is not the next one given`);
        if (rule.kind === 'remainder' && !(Number.isInteger(rule.r) && rule.r >= 0 && rule.r < rule.d)) bad(`${where}: ${rule.r} left over in ${rule.d}s`);
        if (scene.primes && !primeRung[0]) bad(`${where}: a clue before the primes are ringed`);
        clueAt++;
        // ── S4 ──
        const tests = rows.filter((r) => r.group === 'ev');
        if ((rule.kind === 'remainder' && rule.d === 2) || rule.kind === 'three') {
          if (tests.length > 0) bad(`${where}: rows for a clue about 2s or three factors`);
          if (rule.kind === 'three' && scene.shape !== 'three') bad(`${where}: a three-factors clue outside a three-factors scene`);
        } else {
          if (tests.length !== visible.length) bad(`${where}: ${tests.length} rows test ${visible.length} numbers`);
          for (const x of visible) {
            const row = tests.find((r) => cellsOfRow(r).includes(x.id));
            if (!row) { bad(`${where}: no row tests ${x.value}`); continue; }
            const d = divisionRow(row);
            const ok = !!d && d.a === d.b * d.q + d.r && d.r < d.b && (rule.kind === 'remainder'
              ? d.a === x.value && d.b === rule.d
              : d.a === rule.n && d.b === x.value);
            if (!d || !ok) { bad(`${where}: the row for ${x.value} is not its division`); continue; }
            const out = rule.kind === 'remainder' ? d.r !== rule.r : d.r !== 0;
            if (out !== cells.includes(x.id)) bad(`${where}: the row for ${x.value} does not decide its cross`);
          }
        }
      }
      for (const id of cells) { crossed.add(id); kept.delete(id); }
    }

    if (f.keep) {
      const ids = [...f.keep].sort();
      if (f.keep.some((id) => byId.get(id)?.grid !== grid)) bad(`${where}: rings a cell that is not on the grid in play`);
      const left = standing(grid);
      if (scene.primes && clueAt === 0 && grid >= 0 && !primeRung[grid]) {
        // ── S3 ──
        primeRung[grid] = true;
        const mine = scene.cells.filter((x) => x.grid === grid);
        const max = Math.max(...mine.map((x) => x.value));
        const even = scene.shape === 'even';
        const need: number[] = [];
        for (let p = 2; p * p <= max; p++) if (prime(p)) need.push(p);
        for (const p of even ? [2] : need) if (!applied[grid].has(p)) bad(`${where}: rings before the multiples of ${p} are crossed`);
        if (!even && mine.some((x) => x.value === 1) && !oneGone[grid]) bad(`${where}: rings before 1 is crossed`);
        const want = left.filter((x) => !even || x.value % 2 === 0).map((x) => x.id).sort();
        if (ids.join() !== want.join()) bad(`${where}: does not ring exactly what is left`);
        for (const id of f.keep) if (!prime(byId.get(id)?.value ?? 0)) bad(`${where}: rings ${byId.get(id)?.value}, which is not prime`);
      } else if (scene.clues.length > 0 && clueAt === scene.clues.length && !clueRung) {
        clueRung = true;
        if (ids.join() !== left.map((x) => x.id).sort().join()) bad(`${where}: does not ring exactly what is left`);
      } else bad(`${where}: a ring out of turn`);
      for (const id of f.keep) kept.add(id);
    }
    lastCross = f.cross;
    rows = [];
  }
  if (clueAt !== scene.clues.length) bad('not every clue is used');
  if (scene.primes && !primeRung[0]) bad('the primes are never ringed');
  if (scene.shape === 'reverse' && !primeRung[1]) bad('the reversed numbers are never ringed');
  if (scene.clues.length > 0 && !clueRung) bad('what fits the clues is never ringed');
  if (!scene.primes && scene.clues.length === 0) bad('nothing is sieved');

  // ── S5 ──
  const values = (want0 ?? []).map((w) => w.value);
  let answer = NaN;
  switch (scene.shape) {
    case 'count':
    case 'digits': answer = values.filter(prime).length; break;
    case 'odd': answer = values.filter((n) => prime(n) && n % 2 === 1).length; break;
    case 'even': answer = values.filter((n) => prime(n) && n % 2 === 0).length; break;
    case 'reverse': answer = values.filter((n) => prime(n) && prime(reversed(n))).length; break;
    case 'outlier': {
      const not = values.filter((n) => !prime(n));
      if (not.length !== 1) bad(`${not.length} numbers are not prime, not one`);
      answer = not[0];
      break;
    }
    case 'clue': {
      let left = scene.primes ? values.filter(prime) : values;
      for (const rule of scene.clues) left = left.filter((n) => !crosses(rule, n));
      if (left.length !== 1) bad(`${left.length} numbers fit the clues, not one`);
      answer = left[0];
      break;
    }
    case 'three': {
      // ── S6 ──
      const top = Math.max(...scene.givens);
      const squares: number[] = [];
      for (let k = 1; k * k <= top; k++) squares.push(k * k);
      if (scene.source.kind !== 'list' || values.join() !== squares.join()) bad(`the list is not the square numbers up to ${top}`);
      if (scene.primes || scene.clues.length !== 1 || scene.clues[0].kind !== 'three') bad('three factors is one clue, with no prime sieve');
      answer = values.filter((n) => factorCount(n) === 3).length;
      let all = 0;
      for (let n = 1; n <= top; n++) if (factorCount(n) === 3) all++;
      if (all !== answer) bad(`${all} numbers up to ${top} have exactly three factors, but the squares give ${answer}`);
      break;
    }
    case 'divides':
    case 'cannot': {
      const rule = scene.clues[0];
      if (scene.clues.length !== 1 || rule.kind !== 'divides') { bad('a divisor test needs one divisor rule'); break; }
      if (scene.shape === 'divides') answer = values.filter((n) => rule.n % n === 0).length;
      else {
        const no = values.filter((n) => rule.n % n !== 0);
        if (no.length !== 1) bad(`${no.length} numbers do not go in, not one`);
        answer = no[0];
      }
      break;
    }
  }
  if (scene.answer !== answer) bad(`the answer is ${answer}, not ${scene.answer}`);
  if (resultValue(scene) !== answer) bad(`the result row does not show ${answer}`);

  commonProblems(scene, bad, (l, fr, state, before) => {
    const frame = scene.lines[l].frames[fr];
    if (!frame.cross || frame.cross.cells.length === 0) return 'a turn on a move that crosses nothing';
    const ask = frame.ask!;
    const g = byId.get(frame.cross.cells[0])?.grid;
    const crossedNow = new Set(frame.cross.cells.map((id) => String(byId.get(id)?.value)));
    if (!crossedNow.has(ask.choices[ask.answer])) return `the turn's right choice ${ask.choices[ask.answer]} is not crossed by this move`;
    const left = new Set(scene.cells
      .filter((x) => x.grid === g && !state.crossed.has(x.id) && !before.crossed.has(x.id) && (x.grid === 0 || state.spawned.has(x.id)))
      .map((x) => String(x.value)));
    for (let i = 0; i < ask.choices.length; i++) {
      if (i !== ask.answer && !left.has(ask.choices[i])) return `the turn's choice ${ask.choices[i]} is not left standing`;
    }
    return null;
  });
}
