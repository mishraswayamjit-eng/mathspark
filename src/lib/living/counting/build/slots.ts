/**
 * Digit slots: how many n-digit numbers have a property, or how many numbers can be formed
 * from given digits, each used once. One box per place; the boxes with a rule are filled
 * first (fewest choices first, then left to right), then the free ones left to right. Under
 * each box drop the digits it may hold, and its number of choices is written in it; then the
 * counts are multiplied, in place order. For digits each used once the scene follows one
 * example path ("say 7 goes first"), and the product rule is checked on every path
 * (enumerate.ts productRuleHolds), so the example is honest.
 *
 * The check is the lesson's other route: the whole run of n-digit numbers halved, one group
 * listed, or every number listed when there are 12 or fewer. Every count is compared with a
 * walk over every number (enumerate.ts). Nothing here grades a child.
 */

import { numbersFor, productRuleHolds, type SlotRules } from '../enumerate';
import { PLACE_HEADS, PLACE_NAMES, tokenKey, type ChoiceList, type CountToken, type CountAsk, type CountFrame, type CountLine, type CountRow, type CountScene, type SlotDef, type SlotRule, type SlotsCheck, type SlotsDef } from '../types';
import { binary, cap, listOf, refuse, rotated, row, tok, word } from '../words';

export interface SlotsInput {
  id: string;
  shape: 'slots';
  length: number;
  /** Given digits, each used once. Absent: any digits, repeats allowed. */
  pool?: number[];
  parity?: 'odd' | 'even';
  below?: number;
  perPlace?: Record<number, 'odd' | 'even'>;
  /** The check the lesson's other route gives. */
  check: SlotsCheck['kind'];
  /** How the question is put, for the answer line: "how many 4-digit odd numbers", or "such numbers". */
  such?: boolean;
}

/** Most chips under one box; more must be a run ("0 to 9"). */
export const MAX_CHIPS = 5;
/** Most numbers in a listing. */
export const MAX_LIST = 12;

const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function choicesOf(digits: number[]): ChoiceList {
  const sorted = [...digits].sort((a, b) => a - b);
  const run = sorted.length >= 6 && sorted.every((d, i) => i === 0 || d === sorted[i - 1] + 1);
  if (run) return { kind: 'range', lo: sorted[0], hi: sorted[sorted.length - 1] };
  if (digits.length > MAX_CHIPS) refuse('too many choices to draw as chips');
  return { kind: 'digits', digits };
}

/** The slot id for a place: 'th', 'h', 't', 'o', 'tth'. */
export function slotId(place: number): string {
  return PLACE_HEADS[place].toLowerCase();
}

function placeName(place: number): string {
  return PLACE_NAMES[place];
}

export function buildSlots(input: SlotsInput): CountScene {
  const L = input.length;
  if (!Number.isInteger(L) || L < 2 || L > 4) refuse('two to four boxes');
  const repeat = !input.pool;
  const rules: SlotRules = { length: L, repeat, pool: input.pool, parity: input.parity, below: input.below, perPlace: input.perPlace };
  if (input.pool) {
    if (input.pool.length < L || input.pool.length > 5) refuse('the pool must hold enough digits, at most five');
    if (new Set(input.pool).size !== input.pool.length) refuse('a pool digit is repeated');
    if (input.pool.some((d) => !Number.isInteger(d) || d < 0 || d > 9)) refuse('pool digits are 0 to 9');
  }
  for (const p of Object.keys(input.perPlace ?? {})) if (Number(p) < 0 || Number(p) >= L) refuse('a condition names a place the number does not have');
  const numbers = numbersFor(rules);
  if (!numbers || numbers.length === 0) refuse('no number fits, or too many to walk');
  const id = input.id;

  // ── The boxes, highest place first, and the order they are filled ──
  const slots: SlotDef[] = [];
  let example: Record<string, number> | undefined;
  if (repeat) {
    for (let p = L - 1; p >= 0; p--) {
      const lead = p === L - 1;
      const cond = input.perPlace?.[p];
      const par = p === 0 ? input.parity : undefined;
      if (cond && par) refuse('two rules on one box');
      const allowed = ALL.filter((d) => (!lead || d !== 0) && (!cond || (cond === 'odd') === (d % 2 === 1)) && (!par || (par === 'odd') === (d % 2 === 1)));
      if (allowed.length === 0) refuse('a box with no digit');
      const rule: SlotRule = cond ? 'condition' : par ? 'parity' : lead ? 'lead' : 'free';
      slots.push({ id: slotId(p), place: p, rule, choices: choicesOf(allowed), count: allowed.length, order: -1 });
    }
    const ruled = slots.filter((s) => s.rule !== 'free').sort((a, b) => a.count - b.count || b.place - a.place);
    const free = slots.filter((s) => s.rule === 'free').sort((a, b) => b.place - a.place);
    [...ruled, ...free].forEach((s, i) => { s.order = i; });
  } else {
    const pool = input.pool!;
    // A box has a rule of its own: the first box when 0 is in the pool or a limit is set; the units box of an odd or even number.
    const own = (p: number): SlotRule | null => {
      if (p === L - 1 && input.below !== undefined) return 'fixed';
      if (p === L - 1 && pool.includes(0)) return 'lead';
      if (p === 0 && input.parity) return 'parity';
      return null;
    };
    const valid = numbers.map((x) => String(x).split('').map(Number));
    /** Digits that can go in box `p` (place), given boxes already filled (place → digit). */
    const options = (p: number, filled: Map<number, number>): number[] => {
      const box = L - 1 - p;
      const out: number[] = [];
      for (const d of pool) {
        if (out.includes(d)) continue;
        if (valid.some((a) => a[box] === d && Array.from(filled).every(([q, e]) => a[L - 1 - q] === e))) out.push(d);
      }
      return out;
    };
    const places = Array.from({ length: L }, (_, i) => L - 1 - i);
    const ownOptions = new Map<number, number[]>();
    for (const p of places) if (own(p)) ownOptions.set(p, options(p, new Map()));
    const ruled = places.filter((p) => own(p)).sort((a, b) => ownOptions.get(a)!.length - ownOptions.get(b)!.length || b - a);
    const rest = places.filter((p) => !own(p));
    const order = [...ruled, ...rest];
    // Follow the example path: the first box takes its first choice in the pool's order.
    const filled = new Map<number, number>();
    const counts = new Map<number, number>();
    const lists = new Map<number, ChoiceList>();
    order.forEach((p, i) => {
      const opts = options(p, filled);
      if (opts.length === 0) refuse('the example path runs out of digits');
      counts.set(p, opts.length);
      lists.set(p, i < 2 ? choicesOf(opts) : { kind: 'left', n: opts.length });
      filled.set(p, opts[0]);
    });
    example = { [slotId(order[0])]: filled.get(order[0])! };
    for (const p of places) {
      slots.push({ id: slotId(p), place: p, rule: own(p) ?? 'left', choices: lists.get(p)!, count: counts.get(p)!, order: order.indexOf(p) });
    }
    // The product rule must hold on every path, in this order (else one box's count would be untrue for some paths).
    const byBox = slots.map((s) => s.count);
    if (!productRuleHolds(rules, order.map((p) => L - 1 - p), byBox)) refuse('the number of choices for a box depends on what went before');
  }
  const product = slots.reduce((t, s) => t * s.count, 1);
  if (product !== numbers.length) refuse('the product of the boxes does not match the walk');

  // ── The check ──
  let check: SlotsCheck;
  if (input.check === 'halve') {
    if (!repeat || input.perPlace) refuse('the whole run is for n-digit numbers with no condition on a place');
    const smallest = 10 ** (L - 1);
    const largest = 10 ** L - 1;
    const all = largest - smallest + 1;
    const half = !!input.parity;
    if ((half ? all / 2 : all) !== product) refuse('the whole run does not give the count');
    check = { kind: 'halve', smallest, largest, all, half };
  } else if (input.check === 'group') {
    const leadSlot = slots[0];
    const leadDigits = numbers.map((x) => Number(String(x)[0]));
    // The group of the example's first digit ("starting with 7"), else the smallest.
    const lead = example && example[leadSlot.id] !== undefined ? example[leadSlot.id] : leadDigits[0];
    const group = numbers.filter((x) => Number(String(x)[0]) === lead);
    const groups = new Set(leadDigits).size;
    if (group.length > MAX_LIST || group.length * groups !== product || leadSlot.count !== groups) refuse('the groups do not split the count evenly');
    check = { kind: 'group', lead, group, groups };
  } else {
    if (numbers.length > MAX_LIST) refuse('too many numbers to list');
    check = { kind: 'list', numbers };
  }

  const def: SlotsDef = { length: L, repeat, slots, product, check };
  if (input.pool) def.pool = [...input.pool];
  if (input.parity) def.parity = input.parity;
  if (input.below !== undefined) def.below = input.below;
  if (input.perPlace) def.perPlace = { ...input.perPlace };
  if (example) def.example = example;

  const rows: CountRow[] = [];
  const lines: CountLine[] = [];
  const add = (r: CountRow) => { rows.push(r); return r.id; };
  const byOrder = [...slots].sort((a, b) => a.order - b.order);
  const poolSaid = input.pool ? listOf(input.pool) : '';

  // ── Set up ──
  lines.push({
    kind: 'setup',
    frames: [{
      say: input.pool
        ? `${cap(word(L))} boxes, and the digits ${poolSaid}, each used once.`
        : `A ${L}-digit number has ${word(L)} boxes to fill.`,
      show: input.pool ? ['pool', 'boxes'] : ['boxes'],
    }],
  });

  // ── The boxes, in order ──
  const frames: CountFrame[] = [];
  const askOn = repeat
    ? (slots.find((s) => s.rule === 'parity' && input.parity === 'even') ?? slots[0]).id
    : byOrder[0].id;
  const digitsSaid = (c: ChoiceList): string => (c.kind === 'digits' ? listOf(c.digits) : c.kind === 'range' ? `${c.lo} to ${c.hi}` : '');
  const askFor = (s: SlotDef): CountAsk => {
    const right = String(s.count);
    if (repeat && s.rule === 'parity' && input.parity === 'even') {
      const r = rotated(id, 'box', right, ['4', '10'])!;
      return { prompt: 'How many digits can go in the units box?', choices: r.choices, answer: r.answer, ifNot: "The even digits are 0, 2, 4, 6 and 8. Don't forget 0: it is even too. That makes 5." };
    }
    if (repeat) {
      const r = rotated(id, 'box', right, [String(s.count + 1), String(s.count - 1)])!;
      const ask: CountAsk = {
        prompt: `How many digits can go in the ${placeName(s.place)} box?`,
        choices: r.choices,
        answer: r.answer,
        ifNot: s.rule === 'lead'
          ? `Zero can't go first: a number that starts with 0 really has fewer digits. So the first box takes 1 to 9: 9 choices.`
          : `The ${placeName(s.place)} digit must be ${input.perPlace?.[s.place] ?? input.parity}: ${digitsSaid(s.choices)}. That makes ${s.count}.`,
      };
      if (s.rule === 'lead') ask.lopsided = { [r.choices.indexOf(String(s.count + 1))]: { kind: 'zeroLeads', shown: '0' + '1234'.slice(0, L - 1) } };
      return ask;
    }
    const pool = input.pool!;
    const others = [String(pool.length), String(s.count === 1 ? 2 : 1)];
    if (others.includes(right)) others.splice(others.indexOf(right), 1, String(Math.min(9, pool.length + 1)));
    const r = rotated(id, 'box', right, others);
    if (!r) refuse('the first-box choices are not distinct');
    let ifNot: string;
    if (s.rule === 'fixed') ifNot = `0 can't lead a ${L}-digit number, and a bigger first digit makes the number ${input.below} or more. Only ${(s.choices as { digits: number[] }).digits[0]} works.`;
    else if (s.rule === 'lead') ifNot = `0 can't go first, because then the number would really have only ${L - 1} digits. So only ${digitsSaid(s.choices)} can lead: ${s.count} choices.`;
    else if (s.rule === 'parity') ifNot = `An ${input.parity} number ends in an ${input.parity} digit, and ${listOf((s.choices as { digits: number[] }).digits)} ${s.count === 1 ? 'is our only one' : 'are our only ones'}. So the units box has ${s.count} ${s.count === 1 ? 'choice' : 'choices'}.`;
    else ifNot = `Any of our digits can go first: ${digitsSaid(s.choices)}. That makes ${s.count} choices.`;
    const ask: CountAsk = { prompt: `How many of our digits can go in the ${placeName(s.place)} box?`, choices: r.choices, answer: r.answer, ifNot };
    if (s.rule === 'lead' && pool.includes(0)) {
      const shown = [0, ...pool.filter((d) => d !== 0)].slice(0, L).join('');
      ask.lopsided = { [r.choices.indexOf(String(pool.length))]: { kind: 'zeroLeads', shown } };
    }
    return ask;
  };

  if (repeat) {
    const free = byOrder.filter((s) => s.rule === 'free');
    for (const s of byOrder) {
      if (s.rule === 'free') continue;
      let say: string;
      if (s.rule === 'lead') say = `Any digit from 1 to 9 can go first. Zero can't lead: 9 choices.`;
      else if (s.rule === 'parity') say = input.parity === 'even'
        ? `The number must be even, so the units box needs an even digit: ${digitsSaid(s.choices)}. ${cap(word(s.count))} choices, and zero is one of them.`
        : `The number must be odd, so the units box needs an odd digit: ${digitsSaid(s.choices)}. That's ${s.count} choices.`;
      else say = `The ${placeName(s.place)} digit must be ${input.perPlace![s.place]}: ${digitsSaid(s.choices)}. ${s.count} choices.`;
      const f: CountFrame = { say, drop: [s.id], count: [s.id] };
      if (s.id === askOn) f.ask = askFor(s);
      frames.push(f);
    }
    if (free.length > 0) {
      frames.push({
        say: free.length === 1
          ? `The ${placeName(free[0].place)} box can hold any digit, 0 to 9: 10 choices.`
          : 'The other boxes can hold any digit, 0 to 9: 10 choices each.',
        drop: free.map((s) => s.id),
        count: free.map((s) => s.id),
      });
    }
  } else {
    const [a, b, ...rest] = byOrder;
    const aDigits = (a.choices as { digits: number[] }).digits;
    const pool = input.pool!;
    let sayA: string;
    if (a.rule === 'fixed') sayA = `0 can't go first, and a bigger first digit makes the number ${input.below} or more. Only ${aDigits[0]} keeps it below ${input.below}, so the first box has 1 choice.`;
    else if (a.rule === 'lead') sayA = `${listOf(aDigits)} can go first. Zero can't lead: ${a.count} choices.`;
    else if (a.rule === 'parity') sayA = `The number must be ${input.parity}, so the units box needs an ${input.parity} digit. Only ${listOf(aDigits)}: ${a.count} ${a.count === 1 ? 'choice' : 'choices'}.`;
    else sayA = `Any of our digits can go first: ${listOf(aDigits)}. ${a.count} choices.`;
    const fa: CountFrame = { say: sayA, drop: [a.id], count: [a.id] };
    if (a.id === askOn) fa.ask = askFor(a);
    frames.push(fa);
    const x = example![a.id];
    const bDigits = (b.choices as { digits: number[] }).digits;
    const zeroNow = pool.includes(0) && a.place === L - 1 && bDigits.includes(0);
    const goes = a.place === 0 ? `${x} goes last` : a.count === 1 ? `${x} goes first` : `Say ${x} goes first`;
    const sayB = b.place === L - 1
      ? `${goes}. That leaves ${listOf(bDigits)} for the first box: ${b.count} ${b.count === 1 ? 'choice' : 'choices'}.`
      : `${goes}. One digit is used up, so ${b.count} ${b.count === 1 ? 'is' : 'are'} left${zeroNow ? ', and zero is welcome now' : ''}.`;
    frames.push({ say: sayB, example: { slot: a.id, digit: x }, drop: [b.id], count: [b.id] });
    if (rest.length > 0) {
      const counts = rest.map((s) => s.count);
      const sayRest = rest.length === 1
        ? `Then ${counts[0]} ${counts[0] === 1 ? 'is' : 'are'} left for the ${placeName(rest[0].place)}.`
        : `Then ${counts[0]} ${counts[0] === 1 ? 'is' : 'are'} left for the ${placeName(rest[0].place)}, and ${listOf(counts.slice(1))} for the ${listOf(rest.slice(1).map((s) => placeName(s.place)))}.`;
      frames.push({ say: sayRest, drop: rest.map((s) => s.id), count: rest.map((s) => s.id) });
    }
  }
  lines.push({ kind: 'slot', frames });

  // ── Multiply ──
  const toks: CountToken[] = [];
  slots.forEach((s, i) => {
    if (i > 0) toks.push(tok('x' + i, '×', 'op'));
    toks.push(tok('c' + i, s.count, 'num'));
  });
  toks.push(tok('eq', '=', 'op'), tok('v', product, 'num'));
  const productRow = add(row('product', 'product', toks));
  const from: Record<string, string[]> = {};
  slots.forEach((s, i) => { from[tokenKey(productRow, 'c' + i)] = ['slot:' + s.id]; });
  const chain = slots.map((s) => s.count).join(' times ');
  const multiplyFrames: CountFrame[] = [];
  const mf: CountFrame = { say: 'Every choice in one box goes with every choice in the next, so we multiply.', light: slots.map((s) => 'slot:' + s.id) };
  if (!repeat) {
    const times = slots.map((s) => s.count).join(' × ');
    const plus = slots.map((s) => s.count).join(' + ');
    const sum = slots.reduce((t, s) => t + s.count, 0);
    const r = rotated(id, 'multiply', times, [plus]);
    if (r) {
      mf.ask = {
        prompt: 'So how do we get the total?',
        choices: r.choices,
        answer: r.answer,
        ifNot: 'Adding counts each choice once. But each first digit goes with every choice for the next box, so we multiply.',
        lopsided: { [r.choices.indexOf(plus)]: { kind: 'added', sum } },
      };
    }
  }
  multiplyFrames.push(mf);
  multiplyFrames.push({ say: `${chain} is ${product}.`, rows: [productRow], from, ringRow: productRow });
  lines.push({ kind: 'multiply', frames: multiplyFrames });

  // ── The answer ──
  const kind = input.parity ? `${input.parity} ` : '';
  lines.push({
    kind: 'answer',
    frames: [{
      say: input.pool
        ? `So ${product} numbers can be formed.`
        : input.such
        ? `So there are ${product} such numbers.`
        : `So there are ${product} ${L}-digit ${kind}numbers.`,
    }],
  });

  // ── The check ──
  const checkFrames: CountFrame[] = [];
  if (check.kind === 'halve') {
    const wholeRow = add(row('whole', 'whole', binary(check.largest, '−', check.smallest - 1, check.all)));
    const wholeFrom = { [tokenKey(wholeRow, 'a')]: ['run:hi'], [tokenKey(wholeRow, 'b')]: ['run:short'] };
    if (!check.half) {
      checkFrames.push({
        say: `Check another way. The ${L}-digit numbers run from ${check.smallest} to ${check.largest}. Take away the ${check.smallest - 1} shorter numbers: ${check.all} again.`,
        show: ['run'],
        rows: [wholeRow],
        from: wholeFrom,
        tick: wholeRow,
      });
    } else {
      const halfRow = add(row('half', 'half', binary(check.all, '÷', 2, product), true));
      checkFrames.push({
        say: `Check another way. The ${L}-digit numbers run from ${check.smallest} to ${check.largest}. Take away the ${check.smallest - 1} shorter numbers: ${check.all}.`,
        show: ['run'],
        rows: [wholeRow],
        from: wholeFrom,
      });
      const r = rotated(id, 'half', 'exactly half', ['all of them', 'one more than half'])!;
      checkFrames.push({
        say: `Half of ${check.all} is ${product}. ${product} again.`,
        rows: [halfRow],
        from: { [tokenKey(halfRow, 'a')]: [tokenKey(wholeRow, 'v')], [tokenKey(halfRow, 'b')]: ['turns'] },
        tick: halfRow,
        ask: {
          prompt: `Odd and even take turns. So how many of the ${check.all} are ${input.parity}?`,
          choices: r.choices,
          answer: r.answer,
          ifNot: `The list starts at ${check.smallest}, which is even, and ends at ${check.largest}, which is odd. So they pair up neatly, one even and one odd in every pair. Half are ${input.parity}.`,
        },
      });
    }
  } else if (check.kind === 'group') {
    const g = check.group.length;
    const leadSlot = slots[0];
    const groupsRow = add(row('groups', 'groups', binary(g, '×', check.groups, product)));
    const startWith = repeat ? `With ${check.lead} in the ${placeName(leadSlot.place)}` : `Starting with ${check.lead}`;
    checkFrames.push({
      say: `Check one group. ${startWith}: ${listOf(check.group)}. That's ${g}.`,
      show: ['list:group'],
      tally: check.group.map((x) => `chip:group:${x}`),
    });
    const leads = (leadSlot.choices.kind === 'digits' ? leadSlot.choices.digits : []).filter((d) => d !== check.lead);
    checkFrames.push({
      say: repeat || leads.length === 0
        ? `The same for each of the ${check.groups} ${placeName(leadSlot.place)} digits: ${g} times ${check.groups} is ${product}.`
        : `The same for ${listOf(leads)}. ${g} times ${check.groups} is ${product}.`,
      rows: [groupsRow],
      from: { [tokenKey(groupsRow, 'a')]: ['list:group'], [tokenKey(groupsRow, 'b')]: ['slot:' + leadSlot.id] },
      tick: groupsRow,
    });
  } else {
    checkFrames.push({
      say: `Let's list them to be sure: ${listOf(check.numbers)}. That's ${check.numbers.length}.`,
      show: ['list:all'],
      tally: check.numbers.map((x) => `chip:all:${x}`),
      tick: 'list:all',
    });
  }
  lines.push({ kind: 'check', frames: checkFrames });

  const title = input.pool
    ? `Numbers from ${listOf(input.pool)}, each used once`
    : input.perPlace
    ? `${L}-digit ${kind}numbers with a rule`
    : `How many ${L}-digit ${kind}numbers?`;
  return { board: 'counting', id, title, shape: 'slots', slots: def, rows, answer: product, lines };
}
