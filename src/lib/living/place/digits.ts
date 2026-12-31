/**
 * Digit questions on the place-value board.
 *
 *   pick: "Which of these numbers has a digit sum of 20?" Every option sits in the chart,
 *         one row each, with a Sum column beside them. Option by option, in the lesson's
 *         order, its digits light up and fly into its digit sum; an option that misses is
 *         crossed out. The one that hits is ringed, and checked by adding its digits again
 *         from the ones up.
 *   zero: "What is the place value of the 0 in the thousands place?" The 0's column, what
 *         one in it is worth, and 0 times that is 0. Checked with the expanded form, which
 *         has no part for that column.
 *   arrange: "Form the smallest odd number from 3, 0, 4, 8, 7." The digits wait in a tray
 *         under the chart. The ones place is settled first (odd or even), then the front,
 *         then the rest in order; each digit flies from the tray into its column. Checked:
 *         it ends in the right kind of digit and uses every digit once (and the truth rules
 *         try every arrangement to be sure it is the greatest or smallest).
 *   extreme: "Write the smallest three-digit number." A 1 in front (a number does not
 *         start with 0), 0 in every other place. Checked: 1 less has only two digits.
 *   most: "Which is the greatest: 3.4, 3.9, 3.1 or 3.7?" The options lined up on the point;
 *         column by column from the left, the options beaten in that column are crossed
 *         out. Checked by taking the closest other option away: more than 0 is left.
 *
 * Deterministic and exact (./num.ts). The truth rules are in ./checks.ts ('pick',
 * 'recount', 'zero', and the tally and cross-out rules).
 *
 * Client-safe: no server imports.
 */

import { cellAt, columnWork, listOf, Maker, say, worthChoices, written } from './build';
import { cmp, decStr, digitsOf, fromInt, isWhole, norm, parseDec, placeName, shift, sub, worthText, type Dec } from './num';
import type { PlaceAsk, PlaceFrame, PlaceRow, PlaceScene } from './types';

/** At most this many options in the chart. */
export const MAX_OPTIONS = 4;

export function digitSum(d: Dec): number {
  return digitsOf(d).reduce((s, c) => s + c.digit, 0);
}

export interface PickJob {
  id: string;
  /** The options as the question lists them (whole numbers, no two the same). */
  options: Dec[];
  /** The digit sum asked for. */
  target: number;
  /** The order the lesson tries them in (indexes into `options`, each once). */
  order: number[];
}

/** A slip a child might make: leaving out the last digit (or, if that changes nothing, one more). */
function slip(n: Dec, total: number): number {
  const ds = digitsOf(n);
  const without = total - ds[ds.length - 1].digit;
  return without !== total && without > 0 ? without : total + 1;
}

export function buildPickScene(job: PickJob): PlaceScene | null {
  const { options, target, order } = job;
  if (options.length < 2 || options.length > MAX_OPTIONS) return null;
  if (!options.every((o) => isWhole(o) && norm(o).n > BigInt(0))) return null;
  if (new Set(options.map(decStr)).size !== options.length) return null;
  if (order.length !== options.length || new Set(order).size !== order.length || order.some((i) => i < 0 || i >= options.length)) return null;
  const hits = options.map((o, i) => (digitSum(o) === target ? i : -1)).filter((i) => i >= 0);
  if (hits.length !== 1) return null;
  const hit = hits[0];
  const m = new Maker();
  m.line();
  const rows = options.map((o) => m.row('option', o, 0));
  m.frame({
    say: `Here are the ${options.length} numbers in the place value chart. We want the one whose digits add up to ${target}.`,
    show: rows.map((r) => r.id),
  });
  for (const i of order) {
    const row = rows[i];
    const total = digitSum(options[i]);
    const digits = row.cells.map((c) => String(c.digit));
    m.line();
    const frame: PlaceFrame = {
      say: `${written(options[i])}: ${listOf(digits)} make ${total}.`,
      light: { cells: row.cells.map((c) => c.id) },
      tally: { row: row.id, total: String(total) },
    };
    if (i === hit && m.canAsk()) {
      const other = slip(options[i], total);
      const choices = [total, other].sort((x, y) => x - y).map(String);
      const ask: PlaceAsk = {
        prompt: `Add the digits of ${written(options[i])}. What do they make?`,
        choices,
        answer: choices.indexOf(String(total)),
        ifNot: `Add every digit, one at a time: ${listOf(digits)} make ${total}.`,
        miss: { [choices.indexOf(String(other))]: { row: row.id, place: row.cells[row.cells.length - 1].place, text: other < total ? 'one digit is left out' : 'count again, one digit at a time' } },
      };
      frame.ask = m.ask(ask);
    }
    m.frame(frame);
    if (i === hit) {
      m.frame({ say: `That is ${target}, the digit sum we want.`, light: { cells: row.cells.map((c) => c.id) } });
    } else {
      m.frame({ say: `${total} is not ${target}, so we cross it out.`, out: [row.id] });
    }
  }
  const answer = rows[hit];
  m.line();
  m.frame({ say: `So ${say(options[hit])} is the number whose digits add up to ${target}.`, ring: answer.id });
  m.line();
  const back = answer.cells.slice().reverse().map((c) => String(c.digit));
  m.frame({
    say: `Check: add its digits again, from the ones: ${listOf(back)} make ${target}.`,
    light: { cells: answer.cells.slice().reverse().map((c) => c.id) },
  });
  m.frame({ say: `${target} again, so it is right.`, tick: answer.id });
  m.facts.push({ kind: 'pick', rows: rows.map((r) => r.id), target: String(target), answer: answer.id });
  m.facts.push({ kind: 'recount', row: answer.id, total: String(target) });
  const scene = m.scene(job.id, `Digit sum ${target}`, answer, 'answer');
  if (!scene) return null;
  scene.sumColumn = true;
  return scene;
}

export interface ZeroJob {
  id: string;
  /** A whole number of at most 9 digits. */
  number: Dec;
  /** The column of the 0 the question points at. */
  place: number;
}

/** The place value of a 0: 0 times what its column is worth. */
export function buildZeroScene(job: ZeroJob): PlaceScene | null {
  const { number, place } = job;
  if (!isWhole(number) || norm(number).n === BigInt(0)) return null;
  const digits = digitsOf(number);
  if (digits.length > 9) return null;
  const m = new Maker();
  m.line();
  const numRow = m.row('number', number, 0);
  const cell = cellAt(numRow, place);
  if (!cell || cell.digit !== 0) return null;
  const nonzero = numRow.cells.filter((c) => c.digit > 0);
  if (nonzero.length < 2) return null;
  m.frame({ say: `Here is ${say(number)} in the place value chart.`, show: [numRow.id] });
  m.line();
  const worth = say(shift(fromInt(1), place));
  m.frame({ say: `The 0 we want is in the ${placeName(place)} column.`, light: { places: [place], cells: [cell.id] } });
  const worthFrame: PlaceFrame = {
    say: `Each one in the ${placeName(place)} column is worth ${worth}.`,
    worth: [place],
    light: { places: [place], cells: [cell.id] },
  };
  if (m.canAsk()) {
    const wc = worthChoices(place);
    const miss: PlaceAsk['miss'] = {};
    wc.places.forEach((q, i) => {
      if (i !== wc.answer) miss[i] = { row: numRow.id, place, text: `${worthText(q)} is for the ${placeName(q)}` };
    });
    worthFrame.ask = m.ask({
      prompt: `What is each one in the ${placeName(place)} column worth?`,
      choices: wc.choices,
      answer: wc.answer,
      ifNot: `Each column is worth ten times the one on its right. The ${placeName(place)} column is worth ${worth}.`,
      miss,
    });
  }
  m.frame(worthFrame);
  const zero: PlaceRow = m.row('value', fromInt(0), 0);
  m.frame({
    say: `But there are 0 ${placeName(place)} here, and 0 times ${worth} is 0. A 0 is worth nothing, wherever it sits.`,
    show: [zero.id],
    from: { [zero.cells[0].id]: [cell.id] },
    light: { cells: [cell.id] },
  });
  m.facts.push({ kind: 'zero', cell: cell.id, row: zero.id });
  m.line();
  m.frame({ say: `So the place value of the 0 is 0.`, ring: zero.id });
  m.line();
  const parts = nonzero.map((c) => decStr(shift(fromInt(c.digit), c.place)));
  m.frame({
    say: `Check: break ${say(number)} into the values of its digits.`,
    expand: { row: numRow.id, parts, lead: `${written(number)} =` },
  });
  m.frame({
    say: `They add back to ${say(number)}, with no ${placeName(place)} part. The 0 only holds the place.`,
    tick: numRow.id,
  });
  return m.scene(job.id, written(number), zero, 'answer');
}


// ── Arrange: the greatest or smallest number from given digits ───────────────

export interface ArrangeJob {
  id: string;
  /** The digits, as the question gives them (2 to 7 of them). */
  digits: number[];
  goal: 'greatest' | 'smallest';
  parity?: 'odd' | 'even';
  /** 'handback': stop once the number is made (the lesson reads something off it). */
  ends: PlaceScene['ends'];
}

/** The best number from `rest` with `end` in the ones (null if it would start with 0). */
function bestWith(rest: number[], end: number | null, goal: ArrangeJob['goal']): number[] | null {
  const r = rest.slice().sort((a, b) => (goal === 'greatest' ? b - a : a - b));
  if (goal === 'smallest' && r.length > 0 && r[0] === 0) {
    const i = r.findIndex((d) => d > 0);
    if (i < 0) return end === null || r.length > 0 ? null : [end];
    r.unshift(r.splice(i, 1)[0]);
  }
  const out = end === null ? r : r.concat([end]);
  return out.length > 1 && out[0] === 0 ? null : out;
}

function toNumber(ds: number[]): number {
  return ds.reduce((n, d) => n * 10 + d, 0);
}

/** Every way the ones digit could go, with the best number for each. */
function endChoices(job: ArrangeJob): Array<{ end: number; digits: number[] }> {
  const ok = (d: number) => !job.parity || (job.parity === 'odd' ? d % 2 === 1 : d % 2 === 0);
  const ends = Array.from(new Set(job.digits.filter(ok))).sort((a, b) => a - b);
  const out: Array<{ end: number; digits: number[] }> = [];
  for (const e of ends) {
    const rest = job.digits.slice();
    rest.splice(rest.indexOf(e), 1);
    const best = bestWith(rest, e, job.goal);
    if (best) out.push({ end: e, digits: best });
  }
  return out;
}

export function buildArrangeScene(job: ArrangeJob): PlaceScene | null {
  const { digits, goal, parity } = job;
  if (digits.length < 2 || digits.length > 7 || digits.some((d) => !Number.isInteger(d) || d < 0 || d > 9)) return null;
  if (!parity) return arrangePlain(job);
  const choices = endChoices(job);
  if (choices.length === 0) return null;
  const better = (x: number, y: number) => (goal === 'greatest' ? x > y : x < y);
  const pick = choices.reduce((b, c) => (better(toNumber(c.digits), toNumber(b.digits)) ? c : b));
  const value = toNumber(pick.digits);
  const m = new Maker();
  m.line();
  const row = m.row('number', fromInt(value), 0);
  if (row.cells.length !== digits.length) return null;
  const used = new Set<number>();
  const slot = (d: number): string => {
    const i = digits.findIndex((x, k) => x === d && !used.has(k));
    used.add(i);
    return 'tray:' + i;
  };
  const kind = `${goal} ${parity} number`;
  m.frame({ say: `Here are the digits ${listOf(digits.map(String))}. We want the ${kind} that uses each of them once.` });
  // 1. The ones: odd or even.
  m.line();
  const ones = cellAt(row, 0);
  if (!ones) return null;
  const kinds = Array.from(new Set(digits.filter((d) => (parity === 'odd' ? d % 2 === 1 : d % 2 === 0)))).sort((a, b) => a - b);
  if (kinds.length === 0) return null;
  m.frame({
    say: kinds.length === 1
      ? `An ${parity === 'odd' ? 'odd' : 'even'} number ends in an ${parity} digit. Only ${kinds[0]} is ${parity}.`
      : `An ${parity === 'odd' ? 'odd' : 'even'} number ends in an ${parity} digit: ${listOf(kinds.map(String))}.`,
    light: { places: [0] },
  });
  const onesFrame: PlaceFrame = { say: `So ${pick.end} goes in the ones.`, show: [ones.id], from: { [ones.id]: [slot(pick.end)] }, light: { places: [0] } };
  if (choices.length > 1 && choices.length <= 4 && m.canAsk()) {
    const others = choices.filter((c) => c.end !== pick.end);
    const runner = others.reduce((b, c) => (better(toNumber(c.digits), toNumber(b.digits)) ? c : b));
    const labels = choices.map((c) => String(c.end));
    const miss: PlaceAsk['miss'] = {};
    choices.forEach((c, i) => {
      if (c.end !== pick.end) miss[i] = { row: row.id, place: 0, text: `then the best is ${written(fromInt(toNumber(c.digits)))}` };
    });
    onesFrame.ask = m.ask({
      prompt: `Which digit should go in the ones, to make the ${goal} number?`,
      choices: labels,
      answer: labels.indexOf(String(pick.end)),
      ifNot: `With ${runner.end} in the ones, the best we can make is ${written(fromInt(toNumber(runner.digits)))}. With ${pick.end} it is ${written(fromInt(value))}, which is ${goal === 'greatest' ? 'bigger' : 'smaller'}.`,
      miss,
    });
    onesFrame.say = `${pick.end} goes in the ones, so the ${goal === 'greatest' ? 'big' : 'small'} digits stay free for the front.`;
  }
  m.frame(onesFrame);
  // 2. The front and the rest.
  m.line();
  const rest = row.cells.filter((c) => c.place > 0);
  const restDigits = rest.map((c) => String(c.digit));
  const fly = (cells: typeof rest) => {
    const from: Record<string, string[]> = {};
    for (const c of cells) from[c.id] = [slot(c.digit)];
    return from;
  };
  if (goal === 'smallest' && rest.length > 1 && rest.slice(1).some((c) => c.digit === 0)) {
    const front = rest[0];
    m.frame({ say: `The front takes the smallest digit that is not 0: ${front.digit}. A number does not start with 0.`, show: [front.id], from: fly([front]), light: { places: [front.place] } });
    const after = rest.slice(1);
    m.frame({ say: `The rest go from smallest to biggest: ${listOf(after.map((c) => String(c.digit)))}.`, show: after.map((c) => c.id), from: fly(after) });
  } else if (rest.length > 0) {
    m.frame({
      say: `The rest go from ${goal === 'greatest' ? 'biggest to smallest' : 'smallest to biggest'}, from the front: ${listOf(restDigits)}.`,
      show: rest.map((c) => c.id),
      from: fly(rest),
    });
  }
  m.facts.push({ kind: 'arrange', row: row.id, goal, parity });
  if (job.ends === 'handback') {
    const scene = m.scene(job.id, `The ${kind}`, row, 'handback');
    if (scene) scene.tray = digits.slice();
    return scene;
  }
  m.line();
  m.frame({ say: `So the ${kind} is ${say(fromInt(value))}.`, ring: row.id });
  m.line();
  m.frame({
    say: `Check: it ends in ${pick.end}, so it is ${parity}, and every digit from the tray is used once.`,
    light: { cells: [ones.id] },
    tick: row.id,
  });
  const scene = m.scene(job.id, `The ${kind}`, row, 'answer');
  if (scene) scene.tray = digits.slice();
  return scene;
}

/**
 * Grade 4 (design/living-maths/G4-PLAN.md, Phase 2): the greatest or smallest number from the
 * digits, with no odd or even asked. The digits go in from the front, biggest first (or smallest
 * first, with the smallest digit that is not 0 in front). Same tray, facts and truth rule (11).
 */
function arrangePlain(job: ArrangeJob): PlaceScene | null {
  const { digits, goal } = job;
  const best = bestWith(digits.slice(), null, goal);
  if (!best) return null;
  const value = toNumber(best);
  const m = new Maker();
  m.line();
  const row = m.row('number', fromInt(value), 0);
  if (row.cells.length !== digits.length) return null;
  const used = new Set<number>();
  const slot = (d: number): string => {
    const i = digits.findIndex((x, k) => x === d && !used.has(k));
    used.add(i);
    return 'tray:' + i;
  };
  const fly = (cells: PlaceRow['cells']) => {
    const from: Record<string, string[]> = {};
    for (const c of cells) from[c.id] = [slot(c.digit)];
    return from;
  };
  const kind = `${goal} number`;
  m.frame({ say: `Here are the digits ${listOf(digits.map(String))}. We want the ${kind} that uses each of them once.` });
  m.line();
  const cells = row.cells.slice();
  const front = cells[0];
  if (goal === 'greatest') {
    m.frame({ say: `The front place is worth the most, so the biggest digit, ${front.digit}, goes there.`, show: [front.id], from: fly([front]), light: { places: [front.place] } });
  } else if (digits.includes(0) && digits.length > 1) {
    m.frame({ say: `The front takes the smallest digit that is not 0: ${front.digit}. A number does not start with 0.`, show: [front.id], from: fly([front]), light: { places: [front.place] } });
  } else {
    m.frame({ say: `The front place is worth the most, so the smallest digit, ${front.digit}, goes there.`, show: [front.id], from: fly([front]), light: { places: [front.place] } });
  }
  const after = cells.slice(1);
  if (after.length > 0) {
    m.frame({
      say: `The rest go from ${goal === 'greatest' ? 'biggest to smallest' : 'smallest to biggest'}: ${listOf(after.map((c) => String(c.digit)))}.`,
      show: after.map((c) => c.id),
      from: fly(after),
    });
  }
  m.facts.push({ kind: 'arrange', row: row.id, goal });
  if (job.ends === 'handback') {
    const scene = m.scene(job.id, `The ${kind}`, row, 'handback');
    if (scene) scene.tray = digits.slice();
    return scene;
  }
  m.line();
  m.frame({ say: `So the ${kind} is ${say(fromInt(value))}.`, ring: row.id });
  m.line();
  m.frame({
    say: goal === 'greatest'
      ? `Check: every digit from the tray is used once, from the biggest to the smallest.`
      : `Check: every digit from the tray is used once, and the number does not start with 0.`,
    light: { cells: [front.id] },
    tick: row.id,
  });
  const scene = m.scene(job.id, `The ${kind}`, row, 'answer');
  if (scene) scene.tray = digits.slice();
  return scene;
}

// ── Extreme: the smallest or greatest number with so many digits ─────────────

export interface ExtremeJob {
  id: string;
  goal: 'greatest' | 'smallest';
  /** How many digits: 2 to 7. */
  digits: number;
}

export function buildExtremeScene(job: ExtremeJob): PlaceScene | null {
  const { goal, digits: n } = job;
  if (!Number.isInteger(n) || n < 2 || n > 7) return null;
  const text = goal === 'smallest' ? '1' + '0'.repeat(n - 1) : '9'.repeat(n);
  const value = parseDec(text) as Dec;
  const m = new Maker();
  m.line();
  const row = m.row('number', value, 0);
  const front = row.cells[0];
  const rest = row.cells.slice(1);
  m.frame({
    say: `${n} digits: ${n} places to fill, from the ${placeName(front.place)} to the ones.`,
    light: { places: row.cells.map((c) => c.place) },
  });
  m.line();
  if (goal === 'smallest') {
    m.frame({ say: `The front takes the smallest digit a number can start with: 1. A number does not start with 0.`, show: [front.id], light: { places: [front.place] } });
    m.frame({ say: `Every other place takes the smallest digit of all, 0.`, show: rest.map((c) => c.id) });
  } else {
    m.frame({ say: `Every place takes the biggest digit, 9.`, show: row.cells.map((c) => c.id) });
  }
  m.facts.push({ kind: 'extreme', row: row.id, goal, digits: n });
  m.line();
  m.frame({ say: `So the ${goal} ${n}-digit number is ${say(value)}.`, ring: row.id });
  m.line();
  const work = columnWork(m, goal === 'smallest' ? '−' : '+', [value, fromInt(1)], 1, {
    intro: goal === 'smallest'
      ? `Check: take 1 away from ${say(value)}.`
      : `Check: add 1 to ${say(value)}.`,
    copyFrom: [row],
  });
  if (!work) return null;
  const edge = work.result;
  const count = edge.cells.length;
  m.line();
  m.frame({
    say: goal === 'smallest'
      ? `${say(parseDec(edge.value) as Dec)} has only ${count} digits, so nothing smaller has ${n}.`
      : `${say(parseDec(edge.value) as Dec)} has ${count} digits, so nothing bigger has ${n}.`,
    tick: edge.id,
  });
  m.facts.push({ kind: 'edge', row: edge.id, of: row.id });
  return m.scene(job.id, `The ${goal} ${n}-digit number`, row, 'answer');
}

// ── Most: the greatest or smallest of the options ───────────────────────────

export interface MostJob {
  id: string;
  options: Dec[];
  goal: 'greatest' | 'smallest';
}

export function buildMostScene(job: MostJob): PlaceScene | null {
  const { options, goal } = job;
  if (options.length < 2 || options.length > MAX_OPTIONS) return null;
  if (new Set(options.map(decStr)).size !== options.length) return null;
  const order = options.map((_, i) => i).sort((x, y) => cmp(options[x], options[y]) * (goal === 'greatest' ? -1 : 1));
  const win = order[0];
  const runner = order[1];
  const low = Math.min(...options.map((o) => -norm(o).s));
  const m = new Maker();
  m.line();
  const rows = options.map((o) => m.row('option', o, 0, { low }));
  m.frame({
    say: `Here are the ${options.length} numbers in the place value chart, lined up on the point. Which is the ${goal}?`,
    show: rows.map((r) => r.id),
  });
  const high = Math.max(...rows.flatMap((r) => r.cells.map((c) => c.place)));
  const digit = (i: number, p: number) => cellAt(rows[i], p)?.digit ?? 0;
  let left = options.map((_, i) => i);
  for (let p = high; p >= low && left.length > 1; p--) {
    const ds = left.map((i) => digit(i, p));
    const name = placeName(p);
    m.line();
    if (new Set(ds).size === 1) {
      m.frame({ say: `${name.charAt(0).toUpperCase() + name.slice(1)}: they all have ${ds[0]}, so the ${name} cannot decide.`, light: { places: [p] } });
      continue;
    }
    const best = goal === 'greatest' ? Math.max(...ds) : Math.min(...ds);
    const beaten = left.filter((i) => digit(i, p) !== best);
    left = left.filter((i) => digit(i, p) === best);
    m.frame({
      say: `${name.charAt(0).toUpperCase() + name.slice(1)}: ${listOf(ds.map(String))}. ${best} is the ${goal === 'greatest' ? 'most' : 'fewest'}, so we cross out the others.`,
      light: { places: [p] },
      out: beaten.map((i) => rows[i].id),
    });
  }
  if (left.length !== 1 || left[0] !== win) return null;
  m.line();
  m.frame({ say: `So ${say(options[win])} is the ${goal}.`, ring: rows[win].id });
  m.facts.push({ kind: 'most', rows: rows.map((r) => r.id), goal, answer: rows[win].id });
  // Check: the closest other option, taken away the right way round, leaves more than 0.
  const [more, less] = goal === 'greatest' ? [options[win], options[runner]] : [options[runner], options[win]];
  if (!sub(more, less)) return null;
  m.line();
  const work = columnWork(m, '−', [more, less], 1, {
    intro: `Check: take ${say(less)} away from ${say(more)}.`,
    copyFrom: rows,
  });
  if (!work) return null;
  m.line();
  m.frame({
    say: `${say(parseDec(work.result.value) as Dec)} is left, more than 0, so ${say(more)} is bigger than ${say(less)}.`,
    tick: work.result.id,
  });
  m.facts.push({ kind: 'ahead', more: work.operands[0].id, less: work.operands[1].id, diff: work.result.id });
  return m.scene(job.id, `The ${goal}`, rows[win], 'answer');
}
