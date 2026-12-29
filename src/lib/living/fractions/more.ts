/**
 * The fraction wall's further shapes (Dec 2026), for questions the first generator
 * (build.ts) refuses. Pure and deterministic, exact fractions, fixed sentence templates;
 * null for anything it cannot teach truthfully (the ordinary lesson then plays).
 *
 *   compare     two fractions whose common pieces are too thin to draw (fifty-sixths):
 *               the two bars are drawn and lined up, the renaming is written.
 *   equivalent  a missing top when the target pieces are too thin to draw (forty-eighths),
 *               or when the fraction must first go down to its lowest form (45/36 = ?/32).
 *   equalTo     "Which is equal to 36/54?": down to the lowest form, then up to the option.
 *   lowest      "Lowest form of 187/136".
 *   subtract    a fraction take away itself: nothing is left.
 *   whole       a whole found from a part ("4/9 of a number is 24", "the other 14 went to
 *               the playground"), as a bar of equal groups whose numbers show "?" until
 *               the known amount is shared out.
 *
 * A fraction is drawn only when its pieces fit the wall (MAX_PARTS); what cannot be drawn
 * is written, never rounded. The truth rules are in checks.ts.
 */

import { bar, choose, chooseNumbers, F, gcd, lcm, line, MAX_GROUPS, MAX_PARTS, N, O, parseKeyed, run, valueName } from './build';
import type { FracLine, FracQuestion, FractionsScene, Frac, GroupPicture, Run, SymToken } from './types';
import { cap, fracName, pieceName, piecesName } from './words';

type Q<S extends FracQuestion['shape']> = Extract<FracQuestion, { shape: S }>;

/** How Sparky says a fraction: its name from the table, else "14 over 56", as the lessons say it. */
export function said(n: number, d: number): string {
  return fracName(n, d) ?? `${n} over ${d}`;
}

/** A bar of this fraction can be drawn on the wall: pieces that fit, at most two wholes. */
function drawable(f: Frac): boolean {
  return f.d >= 1 && f.d <= MAX_PARTS && f.n >= 0 && f.n < 2 * f.d;
}

// ── Compare: the common pieces are too thin to draw ──────────────────────────

function compareWritten(id: string, q: Q<'compare'>, keyed: SymToken): FracLine[] | null {
  const { x, y } = q;
  if (x.d === y.d || x.n > x.d || y.n > y.d || !drawable(x) || !drawable(y)) return null;
  const L = lcm(x.d, y.d);
  // Pieces that fit are cut and drawn by the first generator.
  if (L <= MAX_PARTS) return null;
  const kx = L / x.d;
  const ky = L / y.d;
  const vx = x.n * kx;
  const vy = y.n * ky;
  if (vx === vy) return null;
  const xBig = vx > vy;
  const G = xBig ? x : y;
  const S = xBig ? y : x;
  if (keyed.kind !== 'frac' || keyed.n !== G.n || keyed.d !== G.d) return null;
  const nameX = fracName(x.n, x.d);
  const nameY = fracName(y.n, y.d);
  const oneX = pieceName(x.d);
  const oneY = pieceName(y.d);
  const px = piecesName(x.d);
  const py = piecesName(y.d);
  if (!nameX || !nameY || !oneX || !oneY || !px || !py) return null;
  const nameG = xBig ? nameX : nameY;
  const nameS = xBig ? nameY : nameX;

  const ask1 = choose(id + ':fair', 'No, the pieces are different sizes', [x.n === y.n ? 'Yes, the same number of pieces' : 'Yes, the bigger top always wins'], {
    prompt: x.n === y.n ? `Both have ${x.n} coloured. Is that the same amount?` : `Is it fair to compare the tops, ${x.n} and ${y.n}, straight away?`,
    ifNot: `${cap(px)} and ${py} are different sizes, so counting pieces is not fair yet. First we make the pieces the same size.`,
  }, true);
  const [gv, lv, gRow, lRow] = xBig ? [vx, vy, 0, 1] : [vy, vx, 1, 0];
  const ask2 = choose(id + ':which', `${gv}/${L}`, [`${lv}/${L}`, 'They are equal'], {
    prompt: `Now the pieces match. Which is greater, ${said(vx, L)} or ${said(vy, L)}?`,
    ifNot: `The pieces are the same size now, so just count them. ${gv} pieces is more than ${lv} pieces.`,
  });
  if (!ask1 || !ask2) return null;

  return [
    line('picture', [F(x.n, x.d)], [{ say: `${cap(nameX)}: a bar cut into ${x.d} equal pieces, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(y.n, y.d)], [{ say: `And ${nameY}: a bar just as long, cut into ${y.d}, with ${y.n} coloured.`, picture: bar(y.d, [run('b', y.n, 'b')]), move: { kind: 'draw' }, showSym: true }]),
    line('statement', [F(x.n, x.d), O('='), F(vx, L)], [
      { say: `To make the pieces the same size, cut every ${oneX} into ${kx} and every ${oneY} into ${ky}. Both bars then have ${L} pieces, too thin to draw, so we write them.`, ask: ask1 },
      { say: `${x.n} times ${kx} is ${vx}: ${nameX} is ${said(vx, L)}.`, showSym: true },
    ]),
    line('statement', [F(y.n, y.d), O('='), F(vy, L)], [
      { say: `${y.n} times ${ky} is ${vy}: ${nameY} is ${said(vy, L)}.`, showSym: true },
    ]),
    line('statement', [F(gv, L), O('>'), F(lv, L)], [{
      say: `${gv} pieces are more than ${lv}. Line the bars up: ${nameG} reaches further.`, ask: ask2, showSym: true, lineUp: { rows: [gRow, lRow], claim: 'greater' },
    }]),
    line('answer', [F(G.n, G.d), O('>'), F(S.n, S.d)], [{ say: `So ${nameG} is greater than ${nameS}.`, showSym: true, ring: true }], { ringAt: { token: 0 } }),
    line('check', [N(G.n), O('×'), N(S.d), O('>'), N(S.n), O('×'), N(G.d)], [{
      say: `Check: ${G.n} times ${S.d} is ${G.n * S.d}, more than ${S.n} times ${G.d}, which is ${S.n * G.d}. Those are the tops we compared.`, showSym: true, tick: true,
    }]),
  ];
}

// ── Renaming a fraction: down to its lowest form, then up to the pieces asked for ──

/** The turn "biggest number that goes into both", for gluing (or sharing) by g. */
function biggestAsk(seed: string, a: number, b: number, g: number) {
  const smaller: number[] = [];
  for (let k = 2; k < g; k++) if (a % k === 0 && b % k === 0) smaller.push(k);
  const onlyOne: number[] = [];
  for (let k = 2; k <= Math.min(Math.max(a, b), 60); k++) if ((a % k === 0) !== (b % k === 0) && k !== g) onlyOne.push(k);
  return chooseNumbers(seed + ':biggest', g, [...smaller.slice(-1), ...onlyOne.slice(0, 2), g + 1], {
    prompt: `What is the biggest number that goes into both ${a} and ${b}?`,
    ifNot: `${g} goes into ${a} and into ${b}, and no bigger number goes into both.`,
  });
}

interface Renamed {
  lines: FracLine[];
  /** The row whose picture is x itself (drawn first), or -1. */
  xRow: number;
  /** The row whose picture or written line is the target, or -1 when it is only written. */
  targetRow: number;
  /** The lowest form, and the row it is drawn on. */
  r: Frac;
  rRow: number;
  /** What the lowest form is multiplied by to reach the target (1: the target is the lowest form). */
  k: number;
  asks: number;
}

/**
 * The rows that take x to the target T (same value, T's bottom a multiple of x's lowest
 * bottom): x drawn and glued down when it fits the wall, else its lowest form drawn with a
 * note that shares x's top and bottom; then cut up (drawn) or multiplied (written).
 */
function renameRows(id: string, x: Frac, T: Frac, maxAsks: number): Renamed | null {
  const g = gcd(x.n, x.d);
  const r = { n: x.n / g, d: x.d / g };
  if (T.d % r.d !== 0 || r.n * (T.d / r.d) !== T.n || !drawable(r)) return null;
  const k = T.d / r.d;
  const nameR = fracName(r.n, r.d);
  if (!nameR) return null;
  const lines: FracLine[] = [];
  let asks = 0;
  let xRow = -1;
  let rRow: number;
  if (g === 1) {
    // Already in its lowest form: x is drawn as it is.
    lines.push(line('picture', [F(x.n, x.d)], [{ say: `${cap(nameR)}: a bar cut into ${x.d} equal pieces, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]));
    xRow = 0;
    rRow = 0;
  } else if (drawable(x)) {
    const ask = asks < maxAsks ? biggestAsk(id, x.n, x.d, g) : null;
    if (ask) asks++;
    const nameX = fracName(x.n, x.d);
    if (!nameX) return null;
    lines.push(line('picture', [F(x.n, x.d)], [{ say: `${cap(nameX)}: a bar cut into ${x.d} equal pieces, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]));
    lines.push(line('picture', [F(r.n, r.d)], [
      { say: `Bigger pieces make it simpler. Glue the pieces together in ${g}s.`, ...(ask ? { ask } : {}), picture: bar(r.d, [run('a', r.n, 'a')]), move: { kind: 'join', from: 0, by: g } },
      { say: `${x.n} shared by ${g} is ${r.n}, and ${x.d} shared by ${g} is ${r.d}: ${nameX} is ${nameR}.`, showSym: true, showNote: true },
    ], { note: { top: `${x.n} ÷ ${g}`, bottom: `${x.d} ÷ ${g}` } }));
    xRow = 0;
    rRow = 1;
  } else {
    // Too many pieces to draw: its lowest form is drawn, with the sharing written over it.
    const ask = asks < maxAsks ? biggestAsk(id, x.n, x.d, g) : null;
    if (ask) asks++;
    lines.push(line('picture', [F(r.n, r.d)], [
      { say: `${cap(said(x.n, x.d))} has too many pieces to draw. Let's find the same amount with bigger pieces.`, picture: bar(r.d, [run('a', r.n, 'a')]), move: { kind: 'draw' } },
      { say: `Share ${x.n} and ${x.d} by ${g}: ${x.n} shared by ${g} is ${r.n}, and ${x.d} shared by ${g} is ${r.d}. So it is ${nameR}.`, ...(ask ? { ask } : {}), showSym: true, showNote: true },
    ], { note: { top: `${x.n} ÷ ${g}`, bottom: `${x.d} ÷ ${g}` } }));
    rRow = 0;
  }
  if (k === 1) return { lines, xRow, targetRow: rRow, r, rRow, k, asks };

  const nameT = fracName(T.n, T.d);
  if (drawable(T) && nameT) {
    const one = pieceName(r.d);
    const many = piecesName(T.d);
    if (!one || !many) return null;
    const ask = asks < maxAsks ? chooseNumbers(id + ':times', k, [T.d - r.d, k + 1, T.d], {
      prompt: `We want ${many}. ${r.d} times what makes ${T.d}?`,
      ifNot: `${r.d} times ${k} is ${T.d}, so every piece is cut into ${k}.`,
    }) : null;
    if (ask) asks++;
    lines.push(line('picture', [F(T.n, T.d)], [
      { say: `Cut every ${one} into ${k} pieces.`, ...(ask ? { ask } : {}), picture: bar(T.d, [run('a', T.n, 'a')]), move: { kind: 'cut', from: rRow, by: k } },
      { say: `${r.n === 1 ? 'One piece' : r.n + ' pieces'} became ${T.n} pieces: ${nameT}.`, showSym: true, showNote: true },
    ], { note: { top: `${r.n} × ${k}`, bottom: `${r.d} × ${k}` } }));
    return { lines, xRow, targetRow: lines.length - 1, r, rRow, k, asks };
  }
  // The target's pieces are too thin to draw: the multiplying is written.
  const ask = asks < maxAsks ? chooseNumbers(id + ':times', k, [T.d - r.d, k + 1, T.d], {
    prompt: `${r.d} times what makes ${T.d}?`,
    ifNot: `${r.d} times ${k} is ${T.d}.`,
  }) : null;
  if (ask) asks++;
  lines.push(line('statement', [N(r.d), O('×'), N(k), O('='), N(T.d)], [
    { say: `${cap(piecesName(T.d) ?? 'pieces that small')} are too thin to draw, so we write them. Cut every piece into ${k}: ${r.d} times ${k} is ${T.d}.`, ...(ask ? { ask } : {}), showSym: true },
  ]));
  lines.push(line('statement', [N(r.n), O('×'), N(k), O('='), N(T.n)], [
    { say: `Every coloured piece becomes ${k} pieces too: ${r.n} times ${k} is ${T.n}.`, showSym: true },
  ]));
  return { lines, xRow, targetRow: -1, r, rRow, k, asks };
}

/** The check after renaming: lined up when both are drawn, else back down to the lowest form. */
function renameCheck(x: Frac, T: Frac, rn: Renamed): FracLine {
  if (rn.xRow >= 0 && rn.targetRow >= 0 && rn.targetRow !== rn.xRow) {
    return line('check', [F(T.n, T.d), O('='), F(x.n, x.d)], [{
      say: `Check: ${said(T.n, T.d)} reaches exactly as far as ${said(x.n, x.d)}.`, showSym: true, lineUp: { rows: [rn.xRow, rn.targetRow], claim: 'same' }, tick: true,
    }]);
  }
  if (rn.k > 1) {
    return line('check', [F(T.n, T.d), O('='), F(rn.r.n, rn.r.d)], [{
      say: `Check: share ${T.n} and ${T.d} by ${rn.k}, and we are back at ${said(rn.r.n, rn.r.d)}.`, showSym: true, tick: true,
    }]);
  }
  const g = x.n / rn.r.n;
  return line('check', [N(rn.r.n), O('×'), N(g), O('='), N(x.n)], [{
    say: `Check: ${rn.r.n} times ${g} is ${x.n}, and ${rn.r.d} times ${g} is ${x.d}. No number bigger than 1 goes into both ${rn.r.n} and ${rn.r.d}.`, showSym: true, tick: true,
  }]);
}

function equivalentMore(id: string, q: Q<'equivalent'>, keyed: SymToken): FracLine[] | null {
  const { x, d: D } = q;
  if (keyed.kind !== 'num' || x.n < 1) return null;
  const g = gcd(x.n, x.d);
  const r = { n: x.n / g, d: x.d / g };
  if (D % r.d !== 0) return null;
  const T = { n: r.n * (D / r.d), d: D };
  if (keyed.v !== T.n || T.d === x.d) return null;
  // A proper fraction cut straight into pieces that fit is the first generator's.
  if (g === 1 && x.n < x.d && D <= MAX_PARTS) return null;
  const rn = renameRows(id, x, T, 2);
  if (!rn) return null;
  const lines = [...rn.lines];
  lines.push(line('answer', [F(x.n, x.d), O('='), F(T.n, T.d)], [{
    say: `So ${said(x.n, x.d)} is the same as ${said(T.n, T.d)}. The missing number is ${T.n}.`, showSym: true, ring: true,
  }], { ringAt: { token: 2, top: true } }));
  lines.push(renameCheck(x, T, rn));
  return lines;
}

function equalToLines(id: string, q: Q<'equalTo'>, keyed: SymToken): FracLine[] | null {
  if (keyed.kind !== 'frac') return null;
  const T = { n: keyed.n, d: keyed.d };
  const rn = renameRows(id, q.x, T, 2);
  if (!rn) return null;
  const lines = [...rn.lines];
  lines.push(line('answer', [F(q.x.n, q.x.d), O('='), F(T.n, T.d)], [{
    say: `So ${said(T.n, T.d)} is equal to ${said(q.x.n, q.x.d)}.`, showSym: true, ring: true,
  }], { ringAt: { token: 2 } }));
  lines.push(renameCheck(q.x, T, rn));
  return lines;
}

function lowestLines(id: string, q: Q<'lowest'>, keyed: SymToken): FracLine[] | null {
  if (keyed.kind !== 'frac') return null;
  const g = gcd(q.x.n, q.x.d);
  if (g < 2 || keyed.n * g !== q.x.n || keyed.d * g !== q.x.d) return null;
  const rn = renameRows(id, q.x, { n: keyed.n, d: keyed.d }, 1);
  if (!rn) return null;
  const lines = [...rn.lines];
  lines.push(line('answer', [F(q.x.n, q.x.d), O('='), F(keyed.n, keyed.d)], [{
    say: `So the lowest form of ${said(q.x.n, q.x.d)} is ${said(keyed.n, keyed.d)}.`, showSym: true, ring: true,
  }], { ringAt: { token: 2 } }));
  lines.push(renameCheck(q.x, { n: keyed.n, d: keyed.d }, rn));
  return lines;
}

// ── A fraction take away itself ──────────────────────────────────────────────

function nothingLeft(id: string, q: Q<'add' | 'subtract'>, keyed: SymToken): FracLine[] | null {
  const { x, y } = q;
  if (q.shape !== 'subtract' || x.d !== y.d || x.n !== y.n || x.n < 1 || !drawable(x) || x.n > x.d) return null;
  if (keyed.kind !== 'num' || keyed.v !== 0) return null;
  const nameX = fracName(x.n, x.d);
  const keyName = valueName(keyed);
  if (!nameX || !keyName) return null;
  const ask = chooseNumbers(id + ':left', 0, [2 * x.n, 1, x.n], {
    prompt: `We take away all ${x.n} coloured pieces. How many will be left?`,
    ifNot: `We start with ${x.n} pieces and take ${x.n} away. ${x.n} take away ${x.n} is 0.`,
  });
  if (!ask) return null;
  return [
    line('picture', [F(x.n, x.d)], [{ say: `${cap(nameX)}: a bar cut into ${x.d} equal pieces, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(0, x.d)], [
      { say: `${cap(nameX)} comes straight down.`, ask, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'down', from: 0 } },
      { say: `Take away all ${x.n} pieces: ${nameX}.`, picture: bar(x.d, [run('t', x.n, 'taken')]), move: { kind: 'take', count: x.n }, glow: [[1, 't']] },
      { say: `Nothing is coloured now: 0 pieces out of ${x.d}.`, picture: bar(x.d, []), move: { kind: 'drop' }, showSym: true, showNote: true },
    ], { note: { top: `${x.n} − ${x.n}`, bottom: String(x.d) } }),
    line('answer', [F(x.n, x.d), O('−'), F(x.n, x.d), O('='), N(0)], [{ say: `So ${nameX} take away ${nameX} is ${keyName}.`, showSym: true, ring: true }], { ringAt: { token: 4 } }),
    line('check', [N(0), O('+'), F(x.n, x.d), O('='), F(x.n, x.d)], [{ say: `Check: put the ${x.n} pieces back, and we have ${nameX} again.`, showSym: true, tick: true }]),
  ];
}

// ── A whole found from a part ────────────────────────────────────────────────

/** "roses, sunflowers and marigolds". */
function listed(words: string[]): string {
  return words.length <= 1 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
}

/** What a whole-from-a-part question comes to, worked out exactly; null when it is not a whole number. */
export function wholeAnswer(q: Q<'whole'>): { per: number; whole: number; picked: number; answer: number } | null {
  const { d, shown, known, ask } = q;
  if (known.n < 1 || known.value % known.n !== 0) return null;
  const per = known.value / known.n;
  const whole = d * per;
  const partsOf = (of: number[]) => of.reduce((s, i) => s + (shown[i]?.n ?? NaN), 0);
  let picked = whole;
  let answer: number;
  switch (ask.kind) {
    case 'whole':
      answer = whole;
      break;
    case 'divide':
      answer = whole / ask.by;
      break;
    case 'of':
      answer = (whole * ask.f.n) / ask.f.d;
      break;
    case 'parts':
      answer = partsOf(ask.of) * per;
      break;
    case 'ofParts':
      picked = partsOf(ask.of) * per;
      answer = (picked * ask.f.n) / ask.f.d;
      break;
  }
  return Number.isInteger(answer) && Number.isInteger(picked) ? { per, whole, picked, answer } : null;
}

function wholeLines(id: string, q: Q<'whole'>, keyed: SymToken, brace?: string): FracLine[] | null {
  const { d, shown, known, ask } = q;
  if (d < 2 || d > MAX_GROUPS) return null;
  const sum = shown.reduce((s, p) => s + p.n, 0);
  if (known.rest ? sum + known.n !== d || shown.length === 0 : shown.length > 0 || known.n >= d) return null;
  const w = wholeAnswer(q);
  if (!w || keyed.kind !== 'num' || keyed.v !== w.answer) return null;
  const { per, whole } = w;
  const knownName = fracName(known.n, d);
  if (!knownName) return null;

  const runs: Run[] = [...shown.map((p, i) => run('p' + i, p.n, 'a')), run('k', known.n, 'b')];
  const pic = (counts: GroupPicture['counts'], hide: boolean): GroupPicture => ({
    kind: 'groups', total: whole, groups: d, runs, show: 'numbers', counts, ...(brace ? { brace } : {}), ...(hide ? { hide: true as const } : {}),
  });
  const lines: FracLine[] = [];
  const isWater = shown.length === 1 && shown[0].label === 'full';
  const partsWord = (n: number) => (n === 1 ? '1 part' : `${n} parts`);
  const named = isWater
    ? `${partsWord(shown[0].n)} full of water`
    : listed(shown.map((p) => `${partsWord(p.n)} for ${p.label.toLowerCase()}`));
  const namedWho = isWater ? 'the water' : listed(shown.map((p) => p.label.toLowerCase()));
  lines.push(line('picture', [N(known.value)], [{
    say: known.rest
      ? `The whole is ${d} equal parts: ${named}. The other ${known.n === 1 ? 'part is' : known.n + ' parts are'} ${known.value}.`
      : `The whole is ${d} equal parts, and ${known.n} of them make ${known.value}.`,
    picture: pic('b', true), move: { kind: 'draw' }, showSym: true,
  }]));
  let asks = 0;
  if (known.rest) {
    const ask1 = chooseNumbers(id + ':rest', known.n, [sum, known.value, d], {
      prompt: `${cap(namedWho)} ${isWater ? 'fills' : 'use'} ${sum} of the ${d} parts. How many parts are left?`,
      ifNot: shown.length > 1
        ? `${cap(namedWho)} use ${shown.map((p) => p.n).join(' + ')}, which is ${sum} parts. Out of ${d} parts, that leaves ${known.n}.`
        : `${cap(namedWho)} ${isWater ? 'fills' : 'use'} ${sum} parts. Out of ${d} parts, that leaves ${known.n}.`,
    });
    if (!ask1) return null;
    asks++;
    lines.push(line('statement', [F(d, d), ...shown.flatMap((p) => [O('−'), F(p.n, d)]), O('='), F(known.n, d)], [{
      say: `The whole is ${said(d, d)}. Take away ${namedWho}, and ${knownName} is left: that is the ${known.value}.`, ask: ask1, showSym: true,
    }]));
  }
  const firstRow = 0;
  if (known.n === 1) {
    // One part is the known amount itself: nothing to share.
    lines.push(line('picture', [N(per)], [
      { say: `That one part is ${known.value}, and the parts are equal: every part is ${per}.`, picture: pic('group', false), move: { kind: 'count', from: firstRow }, glow: [[lines.length, 'k']], showSym: true },
    ]));
  } else {
    const ask2 = chooseNumbers(id + ':one', per, [known.value * known.n, known.value - known.n, known.value + known.n], {
      prompt: `${known.n} parts make ${known.value}. How much is one part?`,
      ifNot: `${known.n} equal parts add up to ${known.value}. Share ${known.value} into ${known.n}: ${known.value} divided by ${known.n} is ${per}.`,
    });
    if (!ask2) return null;
    asks++;
    lines.push(line('picture', [N(per)], [
      { say: `Share the ${known.value} out over its ${known.n} parts.`, ask: ask2, picture: pic('group', false), move: { kind: 'count', from: firstRow }, glow: [[lines.length, 'k']] },
      { say: `${known.value} divided by ${known.n} is ${per}. Every part is ${per}.`, showSym: true, showNote: true },
    ], { note: { top: `${known.value} ÷ ${known.n}` } }));
  }
  const perRow = lines.length - 1;

  const glowOf = (of: number[]): Array<[number, string]> => of.map((i) => [perRow, 'p' + i]);
  const labelsOf = (of: number[]) => listed(of.map((i) => shown[i].label.toLowerCase()));
  const allRow = (): FracLine => line('picture', [N(whole)], [
    { say: `The whole is all ${d} parts.`, picture: pic('all', false), move: { kind: 'count', from: perRow } },
    { say: `${d} parts of ${per} make ${whole}.`, showSym: true, showNote: true },
  ], { note: { top: `${d} × ${per}` } });

  switch (ask.kind) {
    case 'whole':
      lines.push(line('answer', [N(d), O('×'), N(per), O('='), N(whole)], [{ say: `The whole is ${d} parts of ${per}: ${whole}.`, showSym: true, ring: true }], { ringAt: { token: 4 } }));
      break;
    case 'divide': {
      lines.push(allRow());
      const half = ask.by === 2 ? `Half of ${whole}` : `${whole} shared by ${ask.by}`;
      lines.push(line('answer', [N(whole), O('÷'), N(ask.by), O('='), N(w.answer)], [{ say: `${half} is ${w.answer}.`, showSym: true, ring: true }], { ringAt: { token: 4 } }));
      break;
    }
    case 'of': {
      const fName = fracName(ask.f.n, ask.f.d);
      if (!fName || whole % ask.f.d !== 0) return null;
      lines.push(allRow());
      const third = whole / ask.f.d;
      lines.push(line('statement', [N(whole), O('÷'), N(ask.f.d), O('='), N(third)], [{ say: `Now ${fName} of ${whole}. ${whole} divided by ${ask.f.d} is ${third}.`, showSym: true }]));
      lines.push(line('answer', [F(ask.f.n, ask.f.d), O('of'), N(whole), O('='), N(w.answer)], [{ say: `${ask.f.n} lots of ${third} make ${w.answer}. So ${fName} of ${whole} is ${w.answer}.`, showSym: true, ring: true }], { ringAt: { token: 4 } }));
      break;
    }
    case 'parts': {
      const m = ask.of.reduce((s, i) => s + shown[i].n, 0);
      if (ask.of.length > 1) {
        lines.push(line('statement', [...ask.of.flatMap((i, j) => (j === 0 ? [F(shown[i].n, d)] : [O('+'), F(shown[i].n, d)])), O('='), F(m, d)], [{
          say: `${cap(labelsOf(ask.of))} together are ${said(m, d)}: ${m} parts.`, showSym: true, glow: glowOf(ask.of),
        }]));
      }
      lines.push(line('answer', [N(m), O('×'), N(per), O('='), N(w.answer)], [{ say: `${m} ${m === 1 ? 'part' : 'parts'} of ${per} make ${w.answer}.`, showSym: true, ring: true, glow: glowOf(ask.of) }], { ringAt: { token: 4 } }));
      break;
    }
    case 'ofParts': {
      // The picked parts are every named part, all in one colour, so they are counted together.
      const fName = fracName(ask.f.n, ask.f.d);
      if (!fName || ask.of.length !== shown.length || w.picked % ask.f.d !== 0) return null;
      const m = sum;
      lines.push(line('picture', [N(w.picked)], [
        { say: `The ${labelsOf(ask.of)} are ${m} parts.`, picture: pic('a', false), move: { kind: 'count', from: perRow }, glow: glowOf(ask.of) },
        { say: `${m} parts of ${per} make ${w.picked}.`, showSym: true, showNote: true },
      ], { note: { top: `${m} × ${per}` } }));
      const one = w.picked / ask.f.d;
      lines.push(line('statement', [N(w.picked), O('÷'), N(ask.f.d), O('='), N(one)], [{ say: `Now ${fName} of ${w.picked}. ${w.picked} divided by ${ask.f.d} is ${one}.`, showSym: true }]));
      lines.push(line('answer', [F(ask.f.n, ask.f.d), O('of'), N(w.picked), O('='), N(w.answer)], [{ say: `${ask.f.n} lots of ${one} make ${w.answer}. So ${fName} of ${w.picked} is ${w.answer}.`, showSym: true, ring: true }], { ringAt: { token: 4 } }));
      break;
    }
  }
  if (asks > 2) return null;
  lines.push(line('check', [F(known.n, d), O('of'), N(whole), O('='), N(known.value)], [{
    say: `Check: the whole is ${whole}, and ${knownName} of ${whole} is ${known.value}, as the question says.`, showSym: true, tick: true,
  }]));
  return lines;
}

// ── Missing numbers: a bottom the tops fill, a top that makes the mixed number ──

const NAME = (name: string): SymToken => ({ kind: 'name', name });

/** Runs for tops in turn, the colours taking turns so each top shows. */
function topRuns(tops: number[]): Run[] {
  return tops.map((t, i) => run('t' + i, t, i % 2 === 0 ? 'a' : 'b'));
}

function missingBottomLines(id: string, q: Q<'missingBottom'>, keyed: SymToken): FracLine[] | null {
  const S = q.tops.reduce((s, t) => s + t, 0);
  if (q.total < 1 || q.total > 2 || S % q.total !== 0 || q.tops.some((t) => t < 1)) return null;
  const n = S / q.total;
  if (keyed.kind !== 'num' || keyed.v !== n || !drawable({ n: S, d: n }) && S !== 2 * n) return null;
  if (n > MAX_PARTS || n < 2) return null;
  const pn = piecesName(n);
  if (!pn) return null;
  const wholes = q.total === 1 ? 'one whole' : `${q.total} wholes`;
  const lines: FracLine[] = [];
  lines.push(line('statement', [...q.tops.flatMap((t, i) => (i === 0 ? [N(t)] : [O('+'), N(t)])), O('='), N(S)], [{
    say: `Every fraction has the same bottom, so all the pieces are the same size. Add the tops: ${q.tops.join(' plus ')} is ${S} pieces.`, showSym: true,
  }]));
  const howMany = chooseNumbers(id + ':bottom', n, [S, q.tops[0], n + 1], {
    prompt: q.total === 1 ? `${S} pieces make one whole. How many pieces is the whole cut into?` : `${S} pieces make ${wholes}. How many pieces are in one whole?`,
    ifNot: q.total === 1 ? `When ${S} equal pieces fill one whole exactly, the whole is cut into ${S} pieces.` : `${S} pieces fill ${q.total} wholes, so each whole has ${S} divided by ${q.total}, which is ${n}.`,
  });
  if (!howMany) return null;
  if (q.total > 1) {
    lines.push(line('statement', [N(S), O('÷'), N(q.total), O('='), N(n)], [{
      say: `${S} pieces fill ${wholes}, so one whole is ${S} divided by ${q.total}: ${n} pieces.`, ask: howMany, showSym: true,
    }]));
  }
  lines.push(line('picture', [F(S, n)], [
    { say: `Here are the pieces: ${pn}, ${q.tops.join(' and ')} of them.`, ...(q.total === 1 ? { ask: howMany } : {}), picture: bar(n, topRuns(q.tops)), move: { kind: 'draw' } },
    { say: `They fill ${wholes} exactly: ${said(S, n)}.`, showSym: true },
  ]));
  lines.push(line('answer', [NAME('n'), O('='), N(n)], [{ say: `So the missing number is ${n}.`, showSym: true, ring: true }], { ringAt: { token: 2 } }));
  lines.push(line('check', [...q.tops.flatMap((t, i) => (i === 0 ? [F(t, n)] : [O('+'), F(t, n)])), O('='), N(q.total)], [{
    say: `Check: ${q.tops.map((t) => said(t, n)).join(' and ')} make ${wholes}.`, showSym: true, tick: true,
  }]));
  return lines;
}

function missingTopLines(id: string, q: Q<'missingTop'>, keyed: SymToken): FracLine[] | null {
  const { whole, d, to } = q;
  const k = to.whole - whole;
  // One whole left over, then a fraction of one: it fits two wholes on the wall.
  if (k !== 1 || to.n < 1 || to.n >= d || d > MAX_PARTS || d < 2) return null;
  const n = k * d + to.n;
  if (keyed.kind !== 'num' || keyed.v !== n) return null;
  const nameD = said(d, d);
  const nameR = fracName(to.n, d);
  const pn = piecesName(d);
  if (!nameR || !pn) return null;
  const ask = chooseNumbers(id + ':top', n, [to.n, d, n + 1], {
    prompt: `How many ${pn} is that altogether?`,
    ifNot: `One whole is ${d} pieces, and ${to.n} more make ${n}.`,
  });
  if (!ask) return null;
  return [
    line('statement', [N(to.whole), O('−'), N(whole), O('='), N(k)], [{
      say: `${whole} is already there. ${to.whole} take away ${whole} is ${k}, so the box must make 1 whole and ${nameR}.`, showSym: true,
    }]),
    line('picture', [F(d, d)], [{ say: `One whole, cut into ${pn}: ${nameD}.`, picture: bar(d, [run('a', d, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(to.n, d)], [{ say: `And ${nameR}.`, picture: bar(d, [run('b', to.n, 'b')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(n, d)], [
      { say: 'Put them together.', ask, picture: bar(d, [run('a', d, 'a'), run('b', to.n, 'b')]), move: { kind: 'gather', from: [{ line: 1, run: 'a' }, { line: 2, run: 'b' }] }, glow: [[1, 'a'], [2, 'b']] },
      { say: `${d} pieces and ${to.n} more make ${n}: ${said(n, d)}.`, showSym: true, showNote: true },
    ], { note: { top: `${d} + ${to.n}`, bottom: String(d) } }),
    line('answer', [NAME('n'), O('='), N(n)], [{ say: `So the missing number is ${n}.`, showSym: true, ring: true }], { ringAt: { token: 2 } }),
    line('check', [N(whole), O('+'), F(n, d), O('='), N(to.whole), O('+'), F(to.n, d)], [{
      say: `Check: ${whole} and ${said(n, d)} make ${to.whole} and ${nameR}.`, showSym: true, tick: true,
    }]),
  ];
}

// ── Lots of one fraction, then renamed ───────────────────────────────────────

function repeatLines(id: string, q: Q<'repeat'>, keyed: SymToken): FracLine[] | null {
  const { x, times, d } = q;
  if (times < 2 || times > 3 || !drawable(x) || x.n < 1) return null;
  const S = x.n * times;
  if (d % x.d !== 0) return null;
  const k = d / x.d;
  const top = S * k;
  if (keyed.kind !== 'num' || keyed.v !== top || k < 2) return null;
  const nameX = fracName(x.n, x.d);
  const nameS = fracName(S, x.d);
  const one = pieceName(x.d);
  if (!nameX || !one) return null;
  const lots = times === 2 ? 'Two lots' : 'Three lots';
  const lines: FracLine[] = [];
  const sum: SymToken[] = [...Array.from({ length: times }, (_, i) => (i === 0 ? [F(x.n, x.d)] : [O('+'), F(x.n, x.d)])).flat(), O('='), F(S, x.d)];
  if (drawable({ n: S, d: x.d }) && d <= MAX_PARTS) {
    const runs = Array.from({ length: times }, (_, i) => run('r' + i, x.n, i % 2 === 0 ? 'a' : 'b'));
    runs.forEach((r, i) => lines.push(line('picture', [F(x.n, x.d)], [{
      say: i === 0 ? `${lots} of ${nameX}. Here is the first.` : i === times - 1 ? 'And the last.' : 'And another.',
      picture: bar(x.d, [r]), move: { kind: 'draw' }, showSym: true,
    }])));
    const count = chooseNumbers(id + ':count', S, [x.n, S + 1, times], {
      prompt: `How many ${piecesName(x.d)} are there altogether?`,
      ifNot: `${times} lots of ${x.n} ${x.n === 1 ? 'piece' : 'pieces'} make ${S}.`,
    });
    const cutAsk = chooseNumbers(id + ':times', k, [d - x.d, k + 1, d], {
      prompt: `We want ${piecesName(d)}. ${x.d} times what makes ${d}?`,
      ifNot: `${x.d} times ${k} is ${d}, so every piece is cut into ${k}.`,
    });
    if (!count || !cutAsk || !nameS) return null;
    const sumRow = times;
    lines.push(line('picture', [F(S, x.d)], [
      { say: 'They all come down onto one bar.', ask: count, picture: bar(x.d, runs), move: { kind: 'gather', from: runs.map((r, i) => ({ line: i, run: r.id })) } },
      { say: `${S} ${x.n * times === 1 ? 'piece' : 'pieces'}: ${nameS}.`, showSym: true },
    ]));
    const T = F(top, d);
    lines.push(line('picture', [T], [
      { say: `Cut every ${one} into ${k} pieces.`, ask: cutAsk, picture: bar(d, runs.map((r) => ({ ...r, count: r.count * k }))), move: { kind: 'cut', from: sumRow, by: k } },
      { say: `${S} pieces became ${top} pieces: ${said(top, d)}.`, showSym: true, showNote: true },
    ], { note: { top: `${S} × ${k}`, bottom: `${x.d} × ${k}` } }));
    lines.push(line('answer', [F(S, x.d), O('='), T], [{ say: `So ${nameS} is ${said(top, d)}. The missing number is ${top}.`, showSym: true, ring: true }], { ringAt: { token: 2, top: true } }));
    lines.push(line('check', [T, O('='), F(S, x.d)], [{ say: `Check: ${said(top, d)} reaches exactly as far as ${nameS}.`, showSym: true, lineUp: { rows: [sumRow, sumRow + 1], claim: 'same' }, tick: true }]));
    return lines;
  }
  // The sum is too long to draw: one lot is drawn, the rest is written.
  const ask = chooseNumbers(id + ':times', k, [d - x.d, k + 1, d], {
    prompt: `${x.d} times what makes ${d}?`,
    ifNot: `${x.d} times ${k} is ${d}.`,
  });
  if (!ask) return null;
  lines.push(line('picture', [F(x.n, x.d)], [{ say: `One lot of ${nameX}: a bar cut into ${x.d}, with ${x.n} coloured.`, picture: bar(x.d, [run('a', x.n, 'a')]), move: { kind: 'draw' }, showSym: true }]));
  lines.push(line('statement', sum, [{ say: `${lots} of it: ${Array(times).fill(x.n).join(' plus ')} is ${S} ${piecesName(x.d)}. That is too long to draw, so we write it.`, showSym: true }]));
  lines.push(line('statement', [N(x.d), O('×'), N(k), O('='), N(d)], [{ say: `We want ${piecesName(d) ?? 'smaller pieces'}: cut every ${one} into ${k}. ${x.d} times ${k} is ${d}.`, ask, showSym: true }]));
  lines.push(line('statement', [N(S), O('×'), N(k), O('='), N(top)], [{ say: `Every coloured piece becomes ${k} pieces too: ${S} times ${k} is ${top}.`, showSym: true }]));
  lines.push(line('answer', [F(S, x.d), O('='), F(top, d)], [{ say: `So ${said(S, x.d)} is ${said(top, d)}. The missing number is ${top}.`, showSym: true, ring: true }], { ringAt: { token: 2, top: true } }));
  lines.push(line('check', [F(top, d), O('='), F(S, x.d)], [{ say: `Check: share ${top} and ${d} by ${k}, and we are back at ${said(S, x.d)}.`, showSym: true, tick: true }]));
  return lines;
}

// ── Between two fractions, and halfway ───────────────────────────────────────

function betweenLines(id: string, q: Q<'between'>, keyed: SymToken): FracLine[] | null {
  const { lo, hi } = q;
  if (keyed.kind !== 'frac') return null;
  const K = { n: keyed.n, d: keyed.d };
  const v = (f: Frac) => f.n / f.d;
  // The key is the one option strictly between (worked out again in the checks, exactly).
  const inside = q.options.filter((o) => o.n * lo.d > lo.n * o.d && o.n * hi.d < hi.n * o.d);
  if (inside.length !== 1 || inside[0].n !== K.n || inside[0].d !== K.d) return null;
  if (!drawable(lo) || !drawable(hi) || !drawable(K) || lo.n > lo.d || hi.n > hi.d || v(lo) >= v(hi)) return null;
  const L = K.d;
  if (L % lo.d !== 0 || L % hi.d !== 0) return null;
  const kl = L / lo.d;
  const kh = L / hi.d;
  if (kl < 2 || kh < 2) return null;
  const nl = lo.n * kl;
  const nh = hi.n * kh;
  const nameLo = fracName(lo.n, lo.d);
  const nameHi = fracName(hi.n, hi.d);
  const nameK = fracName(K.n, K.d);
  const many = piecesName(L);
  if (!nameLo || !nameHi || !nameK || !many) return null;
  const ask1 = chooseNumbers(id + ':cut', kl, [L - lo.d, kl + 1, L], {
    prompt: `To line them up with ${many}, ${lo.d} times what makes ${L}?`,
    ifNot: `${lo.d} times ${kl} is ${L}, so every ${pieceName(lo.d)} is cut into ${kl}.`,
  });
  const ask2 = choose(id + ':between', 'Yes, it is between them', [K.n < nl ? 'No, it is too small' : 'No, it is too big'], {
    prompt: `${nl}, ${K.n} and ${nh} ${many}. Is ${nameK} between the other two?`,
    ifNot: `${K.n} is more than ${nl} and less than ${nh}, so ${nameK} sits between them.`,
  }, true);
  if (!ask1 || !ask2) return null;
  return [
    line('picture', [F(lo.n, lo.d)], [{ say: `${cap(nameLo)}: a bar cut into ${lo.d}, with ${lo.n} coloured.`, picture: bar(lo.d, [run('a', lo.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(hi.n, hi.d)], [{ say: `${cap(nameHi)}: a bar just as long, cut into ${hi.d}.`, picture: bar(hi.d, [run('a', hi.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(K.n, K.d)], [{ say: `And the choice to test, ${nameK}.`, picture: bar(K.d, [run('b', K.n, 'b')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(nl, L)], [
      { say: `Make all the pieces ${many}. Cut every ${pieceName(lo.d)} into ${kl}.`, ask: ask1, picture: bar(L, [run('a', nl, 'a')]), move: { kind: 'cut', from: 0, by: kl } },
      { say: `${cap(nameLo)} is ${said(nl, L)}.`, showSym: true, showNote: true },
    ], { note: { top: `${lo.n} × ${kl}`, bottom: `${lo.d} × ${kl}` } }),
    line('picture', [F(nh, L)], [
      { say: `Cut every ${pieceName(hi.d)} into ${kh}.`, picture: bar(L, [run('a', nh, 'a')]), move: { kind: 'cut', from: 1, by: kh } },
      { say: `${cap(nameHi)} is ${said(nh, L)}.`, showSym: true, showNote: true },
    ], { note: { top: `${hi.n} × ${kh}`, bottom: `${hi.d} × ${kh}` } }),
    line('statement', [F(nl, L), O('<'), F(K.n, L), O('<'), F(nh, L)], [
      { say: `${cap(nameK)} reaches past ${said(nl, L)}.`, ask: ask2, lineUp: { rows: [2, 3], claim: 'greater' } },
      { say: `And it stops before ${said(nh, L)}.`, showSym: true, lineUp: { rows: [4, 2], claim: 'greater' } },
    ]),
    line('answer', [F(lo.n, lo.d), O('<'), F(K.n, K.d), O('<'), F(hi.n, hi.d)], [{ say: `So ${nameK} is greater than ${nameLo} and less than ${nameHi}.`, showSym: true, ring: true }], { ringAt: { token: 2 } }),
    line('check', [F(lo.n, lo.d), O('='), F(nl, L)], [{ say: `Check: ${nameLo} reaches exactly as far as ${said(nl, L)}.`, showSym: true, lineUp: { rows: [0, 3], claim: 'same' }, tick: true }]),
  ];
}

function midpointLines(id: string, q: Q<'midpoint'>, keyed: SymToken): FracLine[] | null {
  const { a, b, name } = q;
  if (keyed.kind !== 'frac' || !drawable(a) || !drawable(b) || a.n > a.d || b.n > b.d || a.n * b.d >= b.n * a.d) return null;
  let L = lcm(a.d, b.d);
  if (((a.n * L) / a.d + (b.n * L) / b.d) % 2 !== 0) L *= 2;
  if (L > MAX_PARTS || keyed.d !== L) return null;
  const ka = L / a.d;
  const kb = L / b.d;
  const na = a.n * ka;
  const nb = b.n * kb;
  const m = (na + nb) / 2;
  if (keyed.n !== m || ka < 2 || kb < 2) return null;
  const nameA = fracName(a.n, a.d);
  const nameB = fracName(b.n, b.d);
  const many = piecesName(L);
  if (!nameA || !nameB || !many) return null;
  const ask1 = chooseNumbers(id + ':cut', ka, [L - a.d, ka + 1, L], {
    prompt: `To count in ${many}, ${a.d} times what makes ${L}?`,
    ifNot: `${a.d} times ${ka} is ${L}, so every ${pieceName(a.d)} is cut into ${ka}.`,
  });
  const ask2 = chooseNumbers(id + ':half', m, [m + 1, nb + 1, na - 1 > 0 ? na - 1 : nb + 2], {
    prompt: `Halfway between ${na} and ${nb} ${many} is how many ${many}?`,
    ifNot: `${na} and ${nb} are ${nb - na} apart. Half of that is ${(nb - na) / 2}, and ${na} + ${(nb - na) / 2} is ${m}.`,
  });
  if (!ask1 || !ask2) return null;
  return [
    line('picture', [F(a.n, a.d)], [{ say: `${cap(nameA)}: a bar cut into ${a.d}, with ${a.n} coloured.`, picture: bar(a.d, [run('a', a.n, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(b.n, b.d)], [{ say: `And ${nameB}: a bar just as long, cut into ${b.d}.`, picture: bar(b.d, [run('b', b.n, 'b')]), move: { kind: 'draw' }, showSym: true }]),
    line('picture', [F(na, L)], [
      { say: `To find the middle, count in ${many}. Cut every ${pieceName(a.d)} into ${ka}.`, ask: ask1, picture: bar(L, [run('a', na, 'a')]), move: { kind: 'cut', from: 0, by: ka } },
      { say: `${cap(nameA)} is ${said(na, L)}.`, showSym: true, showNote: true },
    ], { note: { top: `${a.n} × ${ka}`, bottom: `${a.d} × ${ka}` } }),
    line('picture', [F(nb, L)], [
      { say: `Cut every ${pieceName(b.d)} into ${kb}.`, picture: bar(L, [run('b', nb, 'b')]), move: { kind: 'cut', from: 1, by: kb } },
      { say: `${cap(nameB)} is ${said(nb, L)}.`, showSym: true, showNote: true },
    ], { note: { top: `${b.n} × ${kb}`, bottom: `${b.d} × ${kb}` } }),
    line('statement', [F(na, L), O('<'), F(m, L), O('<'), F(nb, L)], [{
      say: `${na} and ${nb} are ${nb - na} apart, so the middle is ${m}: ${said(m, L)}.`, ask: ask2, showSym: true, lineUp: { rows: [3, 2], claim: 'greater' },
    }]),
    line('answer', [NAME(name), O('='), F(m, L)], [{ say: `So ${name} is ${said(m, L)}.`, showSym: true, ring: true }], { ringAt: { token: 2 } }),
    line('check', [F(m, L), O('−'), F(na, L), O('='), F(nb, L), O('−'), F(m, L)], [{
      say: `Check: ${name} is ${said((nb - na) / 2, L)} past ${said(na, L)}, and ${said((nb - na) / 2, L)} before ${said(nb, L)}. Exactly halfway.`, showSym: true, tick: true,
    }]),
  ];
}

// ── The scene ────────────────────────────────────────────────────────────────

export interface MoreSceneInput {
  id: string;
  title: string;
  question: FracQuestion;
  keyed: string;
  /** The label over the lesson's own bar model ("whole class"), for a whole found from a part. */
  brace?: string;
}

/** A scene for a question the first generator refused, or null. */
export function buildMoreScene(input: MoreSceneInput): FractionsScene | null {
  const keyed = parseKeyed(input.keyed);
  if (!keyed) return null;
  const q = input.question;
  let lines: FracLine[] | null = null;
  try {
    switch (q.shape) {
      case 'compare':
        lines = compareWritten(input.id, q, keyed);
        break;
      case 'equivalent':
        lines = equivalentMore(input.id, q, keyed);
        break;
      case 'subtract':
        lines = nothingLeft(input.id, q, keyed);
        break;
      case 'equalTo':
        lines = equalToLines(input.id, q, keyed);
        break;
      case 'lowest':
        lines = lowestLines(input.id, q, keyed);
        break;
      case 'whole':
        lines = wholeLines(input.id, q, keyed, input.brace);
        break;
      case 'missingBottom':
        lines = missingBottomLines(input.id, q, keyed);
        break;
      case 'missingTop':
        lines = missingTopLines(input.id, q, keyed);
        break;
      case 'repeat':
        lines = repeatLines(input.id, q, keyed);
        break;
      case 'between':
        lines = betweenLines(input.id, q, keyed);
        break;
      case 'midpoint':
        lines = midpointLines(input.id, q, keyed);
        break;
      default:
        lines = null;
    }
  } catch {
    // Exact arithmetic refuses numbers too large to be safe: no scene.
    return null;
  }
  if (!lines) return null;
  const value = keyed.kind === 'frac' ? { n: keyed.n, d: keyed.d } : keyed.kind === 'num' ? { n: keyed.v, d: 1 } : null;
  if (!value) return null;
  return {
    board: 'fractions',
    id: 'fractions-' + input.id,
    title: input.title,
    question: q,
    answer: { keyed: input.keyed.replace(/\s+/g, ' ').trim(), value },
    lines,
  };
}
