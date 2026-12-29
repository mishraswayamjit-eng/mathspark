/**
 * The greatest number from given digits, each used once (and odd or even when asked): the pool
 * and the boxes; for odd or even the units box first, with the smallest digit that works (so
 * the big digits keep the places worth more); then the biggest digit left to the biggest
 * place, and so on down. The number is ringed; the check is that the digits fall from left to
 * right, or the lesson's own rival ("87405 > 85407"). Then the lesson carries on from the
 * number (its successor, its middle digit): the scene hands back.
 *
 * The number is compared with every arrangement (enumerate.ts greatestOf). Nothing here grades
 * a child.
 */

import { arrangements, greatestOf, satisfies } from '../enumerate';
import { PLACE_NAMES, type CountFrame, type CountToken, type CountLine, type CountRow, type CountScene, type GreatestDef } from '../types';
import { cap, listOf, refuse, rotated, row, tok, word } from '../words';

export interface GreatestInput {
  id: string;
  shape: 'greatest';
  pool: number[];
  rule?: 'odd' | 'even';
  /** The lesson compares the number with a rival: show it as the check. */
  rival?: boolean;
}

export function buildGreatest(input: GreatestInput): CountScene {
  const pool = input.pool;
  const L = pool.length;
  if (L < 3 || L > 5 || new Set(pool).size !== L || pool.some((d) => !Number.isInteger(d) || d < 0 || d > 9)) refuse('three to five different digits');
  const rule = input.rule;
  const best = greatestOf(pool, rule);
  if (best === null) refuse('no arrangement fits');
  const desc = [...pool].sort((a, b) => b - a);
  let digits: number[];
  let fillOrder: number[];
  let units: number | undefined;
  if (rule) {
    const fitting = pool.filter((d) => (rule === 'odd' ? d % 2 === 1 : d % 2 === 0)).sort((a, b) => a - b);
    units = fitting[0];
    if (units === undefined) refuse('no digit can go last');
    digits = [...desc.filter((d) => d !== units), units];
    fillOrder = [L - 1, ...Array.from({ length: L - 1 }, (_, i) => i)];
  } else {
    digits = desc;
    fillOrder = Array.from({ length: L }, (_, i) => i);
  }
  if (digits[0] === 0) refuse('0 would lead');
  const number = Number(digits.join(''));
  if (number !== best) refuse('the number built is not the greatest');
  const def: GreatestDef = { pool: [...pool], digits, number, fillOrder };
  if (rule) def.rule = rule;
  let rival: number | undefined;
  let otherUnits: number | undefined;
  if (input.rival) {
    if (!rule) refuse('a rival is for odd or even');
    const fitting = pool.filter((d) => (rule === 'odd' ? d % 2 === 1 : d % 2 === 0)).sort((a, b) => a - b);
    otherUnits = fitting[1];
    if (otherUnits === undefined) refuse('no rival units digit');
    let r: number | null = null;
    for (const a of arrangements(pool, L)) {
      if (a[L - 1] !== otherUnits || !satisfies(a, { length: L, repeat: false, pool, parity: rule })) continue;
      const v = Number(a.join(''));
      if (r === null || v > r) r = v;
    }
    if (r === null || r >= number) refuse('the rival is not smaller');
    rival = r;
    def.rival = rival;
  }

  const id = input.id;
  const rows: CountRow[] = [];
  const lines: CountLine[] = [];
  const place = (box: number) => PLACE_NAMES[L - 1 - box];
  lines.push({
    kind: 'setup',
    frames: [{
      say: rule
        ? `${cap(word(L))} boxes, and the digits ${listOf(pool)}, each used once. The number must be ${rule}, and only the units digit decides that.`
        : `${cap(word(L))} boxes, and the digits ${listOf(pool)}, each used once.`,
      show: ['pool', 'boxes'],
    }],
  });

  const frames: CountFrame[] = [];
  if (rule && units !== undefined) {
    const fitting = pool.filter((d) => (rule === 'odd' ? d % 2 === 1 : d % 2 === 0)).sort((a, b) => a - b);
    const r = fitting.length >= 2 ? rotated(id, 'units', String(units), fitting.slice(1).map(String)) : null;
    const f: CountFrame = {
      say: `${units} goes in the units box. The bigger digits are kept for the places worth more.`,
      place: [{ box: L - 1, digit: units }],
    };
    if (r) {
      f.ask = {
        prompt: `We want the number as big as possible. Which ${rule} digit should go in the units box?`,
        choices: r.choices,
        answer: r.answer,
        ifNot: `The units place is worth the least. So it gets the smaller ${rule} digit, ${units}, and the bigger one is kept for a place worth more.`,
      };
    }
    frames.push(f);
  }
  const lead = digits[0];
  const leadChoices = desc.filter((d) => d !== units).slice(1, 3).map(String);
  const lr = rotated(id, 'lead', String(lead), leadChoices);
  const leadFrame: CountFrame = {
    say: `The biggest digit left, ${lead}, goes where it is worth the most: the ${place(0)} box.`,
    place: [{ box: 0, digit: lead }],
  };
  if (lr && leadChoices.length >= 1) {
    leadFrame.ask = {
      prompt: `Which digit goes in the ${place(0)} box?`,
      choices: lr.choices,
      answer: lr.answer,
      ifNot: `The ${place(0)} place is worth the most, so it gets the biggest digit we have left. That is ${lead}.`,
    };
  }
  frames.push(leadFrame);
  const middle = fillOrder.filter((b) => b !== 0 && !(rule && b === L - 1));
  frames.push({
    say: `Then the next biggest, and so on down: ${listOf(middle.map((b) => digits[b]))}.`,
    place: middle.map((b) => ({ box: b, digit: digits[b] })),
  });
  rows.push(row('number', 'number', [tok('v', number, 'num')]));
  frames.push({
    say: `That gives ${number}.`,
    rows: ['number'],
    from: { 'r:number:v': digits.map((_, b) => 'box:' + b) },
    ringRow: 'number',
  });
  lines.push({ kind: 'fill', frames });

  if (rival !== undefined) {
    rows.push(row('rival', 'rival', [tok('a', number, 'num'), tok('gt', '>', 'op'), tok('b', rival, 'num')]));
    lines.push({
      kind: 'check',
      frames: [{
        say: `Check: putting ${otherUnits} last instead gives ${rival}. That is smaller, so ${number} wins.`,
        rows: ['rival'],
        from: { 'r:rival:a': ['r:number:v'] },
        tick: 'rival',
      }],
    });
  } else {
    const toks: CountToken[] = [];
    digits.forEach((dg, i) => {
      if (i > 0) toks.push(tok('g' + i, '>', 'op'));
      toks.push(tok('d' + i, dg, 'num'));
    });
    rows.push(row('order', 'order', toks));
    const from: Record<string, string[]> = {};
    digits.forEach((_, i) => { from['r:order:d' + i] = ['box:' + i]; });
    lines.push({
      kind: 'check',
      frames: [{
        say: `Check: the digits fall from left to right, ${listOf(digits)}. Each place got the biggest digit left.`,
        rows: ['order'],
        from,
        tick: 'order',
      }],
    });
  }

  return {
    board: 'counting',
    id,
    title: `The greatest ${rule ? rule + ' ' : ''}number from ${listOf(pool)}`,
    shape: 'greatest',
    greatest: def,
    rows,
    answer: number,
    handBack: true,
    lines,
  };
}
