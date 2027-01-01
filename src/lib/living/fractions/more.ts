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

import { bar, choose, chooseNumbers, F, gcd, lcm, line, MAX_GROUPS, MAX_PARTS, N, O, parseKeyedOrMixed, run, valueName } from './build';
import type { FracLine, FracQuestion, FractionsScene, Frac, GroupPicture, Move, Run, SymToken } from './types';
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
  // Grade 4: "Read 2/7 of the book": the part named is the pages read.
  const isRead = shown.length === 1 && shown[0].label === 'read';
  const partsWord = (n: number) => (n === 1 ? '1 part' : `${n} parts`);
  const named = isWater
    ? `${partsWord(shown[0].n)} full of water`
    : isRead ? `${partsWord(shown[0].n)} read`
    : listed(shown.map((p) => `${partsWord(p.n)} for ${p.label.toLowerCase()}`));
  const namedWho = isWater ? 'the water' : isRead ? 'the pages read' : listed(shown.map((p) => p.label.toLowerCase()));
  const fills = isWater || isRead ? 'fill' + (isWater ? 's' : '') : 'use';
  lines.push(line('picture', [N(known.value)], [{
    say: known.rest
      ? `The whole is ${d} equal parts: ${named}. The other ${known.n === 1 ? 'part is' : known.n + ' parts are'} ${known.value}.`
      : `The whole is ${d} equal parts, and ${known.n} of them make ${known.value}.`,
    picture: pic('b', true), move: { kind: 'draw' }, showSym: true,
  }]));
  let asks = 0;
  if (known.rest) {
    const ask1 = chooseNumbers(id + ':rest', known.n, [sum, known.value, d], {
      prompt: `${cap(namedWho)} ${fills} ${sum} of the ${d} parts. How many parts are left?`,
      ifNot: shown.length > 1
        ? `${cap(namedWho)} use ${shown.map((p) => p.n).join(' + ')}, which is ${sum} parts. Out of ${d} parts, that leaves ${known.n}.`
        : `${cap(namedWho)} ${fills} ${sum} parts. Out of ${d} parts, that leaves ${known.n}.`,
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
  // One whole left over, then a fraction of one, fits two wholes on the wall; more wholes are written.
  if (k < 1 || k > 9 || to.n < 1 || to.n >= d || d > MAX_PARTS || d < 2) return null;
  const n = k * d + to.n;
  if (keyed.kind !== 'num' || keyed.v !== n) return null;
  const nameD = said(d, d);
  const nameR = fracName(to.n, d);
  const pn = piecesName(d);
  if (!nameR || !pn) return null;
  if (k > 1) {
    const wholes = chooseNumbers(id + ':wholes', k * d, [k + d, d, k * d + 1], {
      prompt: `${k} wholes, each ${d} ${pn}. How many ${pn} is that?`,
      ifNot: `${k} times ${d} is ${k * d}.`,
    });
    if (!wholes) return null;
    return [
      line('statement', [N(to.whole), O('−'), N(whole), O('='), N(k)], [{
        say: `${whole} is already there. ${to.whole} take away ${whole} is ${k}, so the box must make ${k} wholes and ${nameR}.`, showSym: true,
      }]),
      line('picture', [F(d, d)], [{ say: `One whole, cut into ${pn}: ${nameD}.`, picture: bar(d, [run('a', d, 'a')]), move: { kind: 'draw' }, showSym: true }]),
      line('statement', [N(k), O('×'), N(d), O('='), N(k * d)], [{ say: `Every whole is ${d} ${pn}, so ${k} wholes are ${k * d} ${pn}.`, ask: wholes, showSym: true }]),
      line('statement', [N(k * d), O('+'), N(to.n), O('='), N(n)], [{ say: `And ${nameR} more: ${k * d} and ${to.n} make ${n} ${pn}.`, showSym: true }]),
      line('answer', [NAME('n'), O('='), N(n)], [{ say: `So the missing number is ${n}.`, showSym: true, ring: true }], { ringAt: { token: 2 } }),
      line('check', [N(whole), O('+'), F(n, d), O('='), N(to.whole), O('+'), F(to.n, d)], [{
        say: `Check: ${whole} and ${said(n, d)} make ${to.whole} and ${nameR}.`, showSym: true, tick: true,
      }]),
    ];
  }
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

// ── A top and a bottom found from their total ────────────────────────────────

function partsTotalLines(id: string, q: Q<'partsTotal'>, keyed: SymToken): FracLine[] | null {
  const { x, total, ask } = q;
  const s = x.n + x.d;
  if (x.n < 1 || x.d < 2 || gcd(x.n, x.d) !== 1 || s > MAX_GROUPS || total % s !== 0) return null;
  const per = total / s;
  const top = x.n * per;
  const bottom = x.d * per;
  const want = ask === 'top' ? top : bottom;
  if (per < 2 || keyed.kind !== 'num' || keyed.v !== want) return null;
  const nameX = fracName(x.n, x.d);
  if (!nameX) return null;
  const runs: Run[] = [run('t', x.n, 'a'), run('b', x.d, 'b')];
  const pic = (counts: GroupPicture['counts'], hide: boolean): GroupPicture => ({
    kind: 'groups', total, groups: s, runs, show: 'numbers', counts, ...(hide ? { hide: true as const } : {}),
  });
  const share = chooseNumbers(id + ':one', per, [total - s, s, per + 1], {
    prompt: `${s} equal parts make ${total}. How much is one part?`,
    ifNot: `Share ${total} into ${s}: ${total} divided by ${s} is ${per}.`,
  });
  if (!share) return null;
  return [
    line('statement', [N(x.n), O('+'), N(x.d), O('='), N(s)], [{
      say: `Every fraction equal to ${nameX} has a top of ${x.n} equal parts and a bottom of ${x.d} parts the same size. That is ${s} parts in all.`, showSym: true,
    }]),
    line('picture', [N(total)], [{
      say: `Together the top and the bottom are ${total}: ${s} equal parts, ${x.n} for the top and ${x.d} for the bottom.`,
      picture: pic('all', true), move: { kind: 'draw' }, showSym: true,
    }]),
    line('picture', [N(per)], [
      { say: `Share the ${total} out over the ${s} parts.`, ask: share, picture: pic('group', false), move: { kind: 'count', from: 1 } },
      { say: `${total} divided by ${s} is ${per}. Every part is ${per}.`, showSym: true, showNote: true },
    ], { note: { top: `${total} ÷ ${s}` } }),
    line('statement', [N(x.n), O('×'), N(per), O('='), N(top)], [{ say: `The top is ${x.n} parts: ${x.n} times ${per} is ${top}.`, showSym: true, glow: [[2, 't']] }]),
    line('statement', [N(x.d), O('×'), N(per), O('='), N(bottom)], [{ say: `The bottom is ${x.d} parts: ${x.d} times ${per} is ${bottom}.`, showSym: true, glow: [[2, 'b']] }]),
    line('answer', [F(x.n, x.d), O('='), F(top, bottom)], [{
      say: `So the fraction is ${top} over ${bottom}, and its ${ask === 'top' ? 'top' : 'bottom'} number is ${want}.`, showSym: true, ring: true,
    }], { ringAt: { token: 2, ...(ask === 'top' ? { top: true } : { bottom: true }) } }),
    line('check', [N(top), O('+'), N(bottom), O('='), N(total)], [{ say: `Check: ${top} and ${bottom} make ${total}.`, showSym: true, tick: true }]),
  ];
}

// ── The greatest or the smallest of several, by landmarks ────────────────────

/** Where a fraction sits against the landmarks: 0 below one half, 2 between one half and 1, 4 above 1 (1 and 3 exactly on them). */
function landmarkClass(f: Frac): number {
  return 2 * f.n < f.d ? 0 : 2 * f.n === f.d ? 1 : f.n < f.d ? 2 : f.n === f.d ? 3 : 4;
}

function extremeLines(id: string, q: Q<'extreme'>, keyed: SymToken, lessonAnswer?: string): FracLine[] | null {
  return extremeByLikeParts(id, q, keyed) ?? extremeByLandmarks(id, q, keyed, lessonAnswer);
}

/**
 * The greatest or smallest when every choice has the same bottom (count the pieces) or the
 * same top (the bigger the bottom, the smaller the pieces), as Grade 4 lessons teach it.
 * Tried before the landmarks: when it applies it is the simpler way to see it.
 */
function extremeByLikeParts(id: string, q: Q<'extreme'>, keyed: SymToken): FracLine[] | null {
  const { pick, options } = q;
  const big = pick === 'greatest';
  if (options.length < 2 || options.length > 4 || options.some((o) => !drawable(o) || o.n < 1 || o.d < 2)) return null;
  const sameBottom = options.every((o) => o.d === options[0].d);
  const sameTop = options.every((o) => o.n === options[0].n);
  if (sameBottom === sameTop) return null;
  const vals = options.map((o) => (sameBottom ? o.n : -o.d));
  if (new Set(vals).size !== vals.length) return null;
  const cmp = (a: Frac, b: Frac) => a.n * b.d - b.n * a.d;
  const up = [...options].sort(cmp);
  const W = big ? up[up.length - 1] : up[0];
  const R = big ? up[up.length - 2] : up[1];
  if (keyed.kind !== 'frac' || keyed.n !== W.n || keyed.d !== W.d) return null;
  const nameOf = (f: Frac) => said(f.n, f.d);
  const lines: FracLine[] = [];
  options.forEach((o, i) => lines.push(line('picture', [F(o.n, o.d)], [{
    say: i === 0 ? `${cap(nameOf(o))}: a bar cut into ${o.d}, with ${o.n} coloured.` : `${cap(nameOf(o))}: a bar just as long, cut into ${o.d}.`,
    picture: bar(o.d, [run('a', o.n, 'a')]), move: { kind: 'draw' }, showSym: true,
  }])));
  const chain: SymToken[] = up.flatMap((o, i) => (i === 0 ? [F(o.n, o.d)] : [O('<'), F(o.n, o.d)]));
  let ask: ReturnType<typeof choose>;
  let say: string;
  if (sameBottom) {
    const pn = piecesName(options[0].d);
    if (!pn) return null;
    ask = choose(id + ':count', `${W.n}/${W.d}`, options.filter((o) => o !== W).map((o) => `${o.n}/${o.d}`), {
      prompt: `The pieces are all the same size. Which has the ${big ? 'most' : 'fewest'} pieces?`,
      ifNot: `Every fraction is in ${pn}, so just count the pieces. ${W.n} is the ${big ? 'most' : 'fewest'}.`,
    });
    say = `Every fraction is in ${pn}, so the pieces are the same size. Just count them: ${up.map((o) => o.n).join(', ')}.`;
  } else {
    const names = up.map((o) => piecesName(o.d));
    if (names.some((n) => !n)) return null;
    ask = choose(id + ':size', `${W.n}/${W.d}`, options.filter((o) => o !== W).map((o) => `${o.n}/${o.d}`), {
      prompt: `Every fraction has ${W.n} coloured ${W.n === 1 ? 'piece' : 'pieces'}. Which has the ${big ? 'biggest' : 'smallest'} pieces?`,
      ifNot: `The bigger the bottom, the more pieces the whole is cut into, and the smaller each piece. ${cap(piecesName(W.d) as string)} are the ${big ? 'biggest' : 'smallest'}.`,
    });
    say = `Every fraction has ${W.n} coloured ${W.n === 1 ? 'piece' : 'pieces'}. The bigger the bottom, the smaller the pieces: ${names.join(', ')}, from smallest to biggest.`;
  }
  if (!ask) return null;
  lines.push(line('statement', chain, [{ say, ask, showSym: true }]));
  lines.push(line('answer', [F(W.n, W.d), O(big ? '>' : '<'), F(R.n, R.d)], [{ say: `So ${nameOf(W)} is the ${pick}.`, showSym: true, ring: true }], { ringAt: { token: 0 } }));
  const [G, S] = big ? [W, R] : [R, W];
  lines.push(line('check', [F(G.n, G.d), O('>'), F(S.n, S.d)], [{
    say: `Check: line up ${nameOf(G)} and ${nameOf(S)}. ${cap(nameOf(G))} reaches further.`, showSym: true,
    lineUp: { rows: [options.indexOf(G), options.indexOf(S)], claim: 'greater' }, tick: true,
  }]));
  return lines;
}

function extremeByLandmarks(id: string, q: Q<'extreme'>, keyed: SymToken, lessonAnswer?: string): FracLine[] | null {
  const { pick, options } = q;
  const big = pick === 'greatest';
  if (options.length < 2 || options.length > 4 || options.some((o) => !drawable(o) || o.n < 1 || o.d < 2)) return null;
  const cmp = (a: Frac, b: Frac) => a.n * b.d - b.n * a.d;
  const sorted = [...options].sort((a, b) => (big ? cmp(b, a) : cmp(a, b)));
  const [W, R] = sorted;
  if (cmp(W, R) === 0 || keyed.kind !== 'frac' || keyed.n !== W.n || keyed.d !== W.d) return null;
  if (options.some((o) => landmarkClass(o) % 2 === 1)) return null;
  const wc = landmarkClass(W);
  const survivors = options.filter((o) => landmarkClass(o) === wc);
  const others = options.filter((o) => landmarkClass(o) !== wc);
  // One landmark parts the winner's class from all the others.
  const L: 'half' | 'one' = wc === 4 ? 'one' : wc === 0 ? 'half' : big ? 'half' : 'one';
  const LT = L === 'one' ? N(1) : F(1, 2);
  const Lw = L === 'one' ? '1 whole' : 'one half';
  const names = options.map((o) => said(o.n, o.d));
  const nameOf = (f: Frac) => said(f.n, f.d);
  const halfOf = (d: number) => (d % 2 === 0 ? String(d / 2) : `${(d - 1) / 2} and a half`);
  const rel = (o: Frac) => (L === 'one' ? (o.n < o.d ? '<' : '>') : 2 * o.n < o.d ? '<' : '>');
  const why = (o: Frac) => (L === 'one'
    ? `The top, ${o.n}, is ${o.n < o.d ? 'less' : 'more'} than the bottom, ${o.d}, so ${nameOf(o)} is ${o.n < o.d ? 'less' : 'more'} than 1 whole.`
    : `Half of ${o.d} is ${halfOf(o.d)}, and ${o.n} is ${2 * o.n < o.d ? 'less' : 'more'}, so ${nameOf(o)} is ${2 * o.n < o.d ? 'less' : 'more'} than one half.`);
  const lines: FracLine[] = [];
  options.forEach((o, i) => lines.push(line('picture', [F(o.n, o.d)], [{
    say: i === 0 ? `${cap(names[i])}: a bar cut into ${o.d}, with ${o.n} coloured.` : `${cap(names[i])}: a bar just as long, cut into ${o.d}.`,
    picture: bar(o.d, [run('a', o.n, 'a')]), move: { kind: 'draw' }, showSym: true,
  }])));
  const rowOf = (f: Frac) => options.indexOf(f);
  let asks = 0;
  others.forEach((o, i) => {
    const r = rel(o);
    const right = `${r === '<' ? 'Less' : 'More'} than ${Lw}`;
    const ask = i === 0 ? choose(id + ':landmark', right, [`${r === '<' ? 'More' : 'Less'} than ${Lw}`], {
      prompt: `Is ${nameOf(o)} more or less than ${Lw}?`,
      ifNot: why(o),
    }) : null;
    if (ask) asks++;
    lines.push(line('statement', [F(o.n, o.d), O(r), LT], [{
      say: `${why(o)} It cannot be the ${pick}.`, ...(ask ? { ask } : {}), showSym: true,
    }]));
  });
  if (survivors.length === 1) {
    lines.push(line('statement', [F(W.n, W.d), O(rel(W)), LT], [{ say: `${why(W)} It is the only one.`, showSym: true }]));
  } else {
    // Each is the same number of pieces short of a whole: compare the gaps.
    const g = W.d - W.n;
    if (wc !== 2 || survivors.some((s) => s.d - s.n !== g)) return null;
    survivors.forEach((s) => lines.push(line('statement', [F(s.n, s.d), O('='), N(1), O('−'), F(g, s.d)], [{
      say: `${cap(nameOf(s))} is ${said(g, s.d)} short of a whole.`, showSym: true,
    }])));
    // The winner's gap first: the smallest gap for the greatest, the biggest for the smallest.
    const gaps = [...survivors].sort((a, b) => (big ? a.d - b.d : b.d - a.d)).reverse();
    const chain: SymToken[] = gaps.flatMap((s, i) => (i === 0 ? [F(g, s.d)] : [O(big ? '<' : '>'), F(g, s.d)]));
    const gapW = `${g}/${W.d}`;
    const ask = choose(id + ':gap', gapW, gaps.filter((s) => s !== W).map((s) => `${g}/${s.d}`), {
      prompt: `Which gap is the ${big ? 'smallest' : 'biggest'}?`,
      ifNot: `The tops are the same, so the bigger the bottom, the smaller the pieces. ${cap(said(g, W.d))} is the ${big ? 'smallest' : 'biggest'} gap.`,
    });
    if (!ask) return null;
    asks++;
    lines.push(line('statement', chain, [{
      say: `The same number of pieces, so the bigger the bottom, the smaller the gap. ${cap(said(g, W.d))} is the ${big ? 'smallest' : 'biggest'}, so ${nameOf(W)} is the ${big ? 'closest to' : 'furthest from'} a whole.`,
      ask, showSym: true,
    }]));
  }
  if (asks > 2) return null;
  // The answer as the lesson writes it: every choice in order, the winner against the next best, or against the landmark.
  const sign = O(big ? '>' : '<');
  const forms: SymToken[][] = [
    sorted.flatMap((o, i) => (i === 0 ? [F(o.n, o.d)] : [sign, F(o.n, o.d)])),
    [F(W.n, W.d), sign, F(R.n, R.d)],
    ...(survivors.length === 1 ? [[F(W.n, W.d), sign, LT]] : []),
  ];
  const tidyText = (t: string) => t.replace(/[−-]/g, '−').replace(/\s+/g, ' ').trim();
  const form = forms.find((f) => lessonAnswer !== undefined && tidyText(line('answer', f, []).text) === tidyText(lessonAnswer)) ?? forms[1];
  lines.push(line('answer', form, [{ say: `So ${nameOf(W)} is the ${pick}.`, showSym: true, ring: true }], { ringAt: { token: 0 } }));
  const [G, S] = big ? [W, R] : [R, W];
  lines.push(line('check', [F(G.n, G.d), O('>'), F(S.n, S.d)], [{
    say: `Check: line up ${nameOf(G)} and ${nameOf(S)}. ${cap(nameOf(G))} reaches further.`, showSym: true, lineUp: { rows: [rowOf(G), rowOf(S)], claim: 'greater' }, tick: true,
  }]));
  return lines;
}

// ── The greatest take away the smallest ──────────────────────────────────────

function spreadLines(id: string, q: Q<'spread'>, keyed: SymToken): FracLine[] | null {
  const { options } = q;
  if (options.length < 2 || options.length > 4 || options.some((o) => !drawable(o) || o.n < 1 || o.n >= o.d || 2 * o.n <= o.d)) return null;
  // Each the same number of pieces short of a whole, so the gaps put them in order.
  const g = options[0].d - options[0].n;
  if (options.some((o) => o.d - o.n !== g) || new Set(options.map((o) => o.d)).size !== options.length) return null;
  const byGap = [...options].sort((a, b) => a.d - b.d); // biggest gap (smallest fraction) first
  const S = byGap[0];
  const G = byGap[byGap.length - 1];
  const L = lcm(G.d, S.d);
  const kG = L / G.d;
  const kS = L / S.d;
  if (L > MAX_PARTS || kG < 2 || kS < 2) return null;
  const a = G.n * kG;
  const b = S.n * kS;
  if (keyed.kind !== 'frac' || keyed.d !== L || keyed.n !== a - b) return null;
  const nameOf = (f: Frac) => said(f.n, f.d);
  const many = piecesName(L);
  if (!many) return null;
  const lines: FracLine[] = [];
  options.forEach((o, i) => lines.push(line('picture', [F(o.n, o.d)], [{
    say: i === 0 ? `${cap(nameOf(o))}: a bar cut into ${o.d}, with ${o.n} coloured.` : `${cap(nameOf(o))}: a bar just as long, cut into ${o.d}.`,
    picture: bar(o.d, [run('a', o.n, 'a')]), move: { kind: 'draw' }, showSym: true,
  }])));
  options.forEach((o) => lines.push(line('statement', [F(o.n, o.d), O('='), N(1), O('−'), F(g, o.d)], [{
    say: `${cap(nameOf(o))} is ${said(g, o.d)} short of a whole.`, showSym: true,
  }])));
  const ask1 = choose(id + ':gap', `${g}/${G.d}`, byGap.filter((o) => o !== G).map((o) => `${g}/${o.d}`), {
    prompt: 'Which gap is the smallest?',
    ifNot: `The tops are the same, so the bigger the bottom, the smaller the pieces. ${cap(said(g, G.d))} is the smallest gap.`,
  });
  const ask2 = chooseNumbers(id + ':cut', kG, [L - G.d, kG + 1, L], {
    prompt: `To count in ${many}, ${G.d} times what makes ${L}?`,
    ifNot: `${G.d} times ${kG} is ${L}, so every ${pieceName(G.d)} is cut into ${kG}.`,
  });
  if (!ask1 || !ask2) return null;
  lines.push(line('statement', byGap.flatMap((o, i) => (i === 0 ? [F(g, o.d)] : [O('>'), F(g, o.d)])), [{
    say: `The same number of pieces, so the bigger the bottom, the smaller the gap. ${cap(nameOf(S))} has the biggest gap, so it is the smallest. ${cap(nameOf(G))} has the smallest gap, so it is the greatest.`,
    ask: ask1, showSym: true,
  }]));
  const rowG = options.indexOf(G);
  const rowS = options.indexOf(S);
  lines.push(line('picture', [F(a, L)], [
    { say: `Now take ${nameOf(S)} from ${nameOf(G)}. First make the pieces the same size: cut every ${pieceName(G.d)} into ${kG}.`, ask: ask2, picture: bar(L, [run('a', a, 'a')]), move: { kind: 'cut', from: rowG, by: kG } },
    { say: `${cap(nameOf(G))} is ${said(a, L)}.`, showSym: true, showNote: true },
  ], { note: { top: `${G.n} × ${kG}`, bottom: `${G.d} × ${kG}` } }));
  lines.push(line('picture', [F(b, L)], [
    { say: `Cut every ${pieceName(S.d)} into ${kS}.`, picture: bar(L, [run('a', b, 'a')]), move: { kind: 'cut', from: rowS, by: kS } },
    { say: `${cap(nameOf(S))} is ${said(b, L)}.`, showSym: true, showNote: true },
  ], { note: { top: `${S.n} × ${kS}`, bottom: `${S.d} × ${kS}` } }));
  lines.push(line('statement', [F(a, L), O('−'), F(b, L), O('='), F(a - b, L)], [{
    say: `${a} ${many} take away ${b} ${many} leaves ${said(a - b, L)}.`, showSym: true,
  }]));
  lines.push(line('answer', [F(G.n, G.d), O('−'), F(S.n, S.d), O('='), keyed], [{
    say: `So the greatest take away the smallest is ${said(a - b, L)}.`, showSym: true, ring: true,
  }], { ringAt: { token: 4 } }));
  lines.push(line('check', [F(S.n, S.d), O('+'), keyed, O('='), F(G.n, G.d)], [{
    say: `Check: ${nameOf(S)} and ${said(a - b, L)} make ${nameOf(G)}.`, showSym: true, tick: true,
  }]));
  return lines;
}

// ── Two unknown tops in a chain of equal fractions ───────────────────────────

function chainPairLines(id: string, q: Q<'chainPair'>, keyed: SymToken): FracLine[] | null {
  const { x, slots, ask } = q;
  if (slots.length !== 2) return null;
  const [s1, s2] = slots;
  const g = x.d / s1.d;
  const k = s2.d / s1.d;
  if (!Number.isInteger(g) || g < 2 || x.n % g !== 0 || !Number.isInteger(k) || k < 2 || s2.d > MAX_PARTS) return null;
  const t1 = x.n / g;
  const t2 = t1 * k;
  const value: Record<string, number> = { [s1.name]: t1, [s2.name]: t2 };
  const [a, b] = ask.minus;
  if (value[a] === undefined || value[b] === undefined || a === b) return null;
  const result = value[a] - value[b];
  if (result < 0 || keyed.kind !== 'num' || keyed.v !== result) return null;
  const one = pieceName(s1.d);
  if (!one || !drawable({ n: t1, d: s1.d }) || !drawable({ n: t2, d: s2.d })) return null;
  const ask1 = chooseNumbers(id + ':down', t1, [x.n - g, t1 + 1, g], {
    prompt: `The top is divided by ${g} as well. What is ${x.n} divided by ${g}?`,
    ifNot: `${x.n} divided by ${g} is ${t1}.`,
  });
  const ask2 = chooseNumbers(id + ':up', k, [s2.d - s1.d, k + 1, s2.d], {
    prompt: `${s1.d} times what makes ${s2.d}?`,
    ifNot: `${s1.d} times ${k} is ${s2.d}.`,
  });
  if (!ask1 || !ask2) return null;
  const NAME = (name: string): SymToken => ({ kind: 'name', name });
  return [
    line('statement', [N(x.d), O('÷'), N(g), O('='), N(s1.d)], [{ say: `Start with ${s1.name}. From ${x.d} down to ${s1.d}, the bottom is divided by ${g}.`, showSym: true }]),
    line('statement', [N(x.n), O('÷'), N(g), O('='), N(t1)], [{ say: `So the top is divided by ${g} as well: ${x.n} divided by ${g} is ${t1}.`, ask: ask1, showSym: true }]),
    line('picture', [F(t1, s1.d)], [{
      say: `${cap(said(x.n, x.d))} is the same as ${said(t1, s1.d)}: a bar cut into ${s1.d}, with ${t1} coloured.`,
      picture: bar(s1.d, [run('a', t1, 'a')]), move: { kind: 'draw' }, showSym: true, showNote: true,
    }], { note: { top: `${x.n} ÷ ${g}`, bottom: `${x.d} ÷ ${g}` } }),
    line('statement', [NAME(s1.name), O('='), N(t1)], [{ say: `So ${s1.name} is ${t1}.`, showSym: true }]),
    line('picture', [F(t2, s2.d)], [
      { say: `Now ${s2.name}. From ${s1.d} up to ${s2.d}: cut every ${one} into ${k}.`, ask: ask2, picture: bar(s2.d, [run('a', t2, 'a')]), move: { kind: 'cut', from: 2, by: k } },
      { say: `${cap(said(t1, s1.d))} is ${said(t2, s2.d)}.`, showSym: true, showNote: true },
    ], { note: { top: `${t1} × ${k}`, bottom: `${s1.d} × ${k}` } }),
    line('statement', [NAME(s2.name), O('='), N(t2)], [{ say: `So ${s2.name} is ${t2}.`, showSym: true }]),
    line('answer', [NAME(a), O('−'), NAME(b), O('='), N(value[a]), O('−'), N(value[b]), O('='), N(result)], [{
      say: `The question wants ${a} take away ${b}: ${value[a]} take away ${value[b]} is ${result}.`, showSym: true, ring: true,
    }], { ringAt: { token: 8 } }),
    line('check', [F(x.n, x.d), O('='), F(t1, s1.d), O('='), F(t2, s2.d)], [{
      say: `Check: ${said(x.n, x.d)}, ${said(t1, s1.d)} and ${said(t2, s2.d)} are all the same amount.`, showSym: true, lineUp: { rows: [2, 4], claim: 'same' }, tick: true,
    }]),
  ];
}

// ── One number in every box ──────────────────────────────────────────────────

function boxesLines(id: string, q: Q<'boxes'>, keyed: SymToken): FracLine[] | null {
  const { d, parts, total } = q;
  const ws = parts.filter((p) => p.whole > 0).map((p) => p.whole);
  const sum = ws.reduce((s, w) => s + w, 0);
  const left = total - sum;
  const known = parts.reduce((s, p) => s + (p.n ?? 0), 0);
  const B = parts.filter((p) => p.n === null).length;
  const P = left * d;
  const rest = P - known;
  if (ws.length < 2 || left < 1 || left > 2 || d < 2 || d > MAX_PARTS || B < 2 || known < 1 || rest <= 0 || rest % B !== 0) return null;
  const n = rest / B;
  if (keyed.kind !== 'num' || keyed.v !== n) return null;
  const pn = piecesName(d);
  if (!pn) return null;
  const ask = chooseNumbers(id + ':rest', rest, [P + known, P, rest + 1], {
    prompt: `The tops must make ${P}. ${known} is already there. What do the ${B} boxes make?`,
    ifNot: `${P} take away ${known} is ${rest}.`,
  });
  if (!ask) return null;
  const NAME = (name: string): SymToken => ({ kind: 'name', name });
  const plus = (vs: number[]): SymToken[] => vs.flatMap((v, i) => (i === 0 ? [N(v)] : [O('+'), N(v)]));
  return [
    line('statement', [...plus(ws), O('='), N(sum)], [{ say: `Start with the whole numbers: ${ws.slice(0, -1).join(', ')} and ${ws[ws.length - 1]} make ${sum}.`, showSym: true }]),
    line('statement', [N(total), O('−'), N(sum), O('='), N(left)], [{ say: `The total is ${total}, so the fractions must make the other ${left}.`, showSym: true }]),
    line('picture', [F(P, d)], [{
      say: `${left === 1 ? '1 whole' : `${left} wholes`}, cut into ${pn}: ${said(P, d)}. ${cap(said(known, d))} ${known === 1 ? 'is' : 'are'} already there.`,
      picture: bar(d, [run('k', known, 'a'), run('x', rest, 'b')]), move: { kind: 'draw' }, showSym: true,
    }]),
    line('statement', [N(P), O('−'), N(known), O('='), N(rest)], [{ say: `So the tops must add up to ${P}. Take away the ${known}, and the ${B} boxes make ${rest}.`, ask, showSym: true }]),
    line('statement', [N(rest), O('÷'), N(B), O('='), N(n)], [{ say: `${B} equal boxes make ${rest}, so each box is ${rest} divided by ${B}: ${n}.`, showSym: true }]),
    line('answer', [NAME('n'), O('='), N(n)], [{ say: `So the number in each box is ${n}.`, showSym: true, ring: true }], { ringAt: { token: 2 } }),
    line('check', [...plus([known, ...Array(B).fill(n)]), O('='), N(P)], [{
      say: `Check: ${known} and ${B === 2 ? 'two' : B === 3 ? 'three' : B} lots of ${n} make ${P}, and ${said(P, d)} ${left === 1 ? 'is 1 whole' : `are ${left} wholes`}.`, showSym: true, tick: true,
    }]),
  ];
}

// ── Mixed numbers (Grade 4): a top bigger than the bottom, and back ──────────

const MIXED = (w: number, n: number, d: number): SymToken => ({ kind: 'mixed', w, n, d });

/** "57/17 = ?": how many wholes fit, what is left over, written as a mixed number. */
function toMixedLines(id: string, q: Q<'toMixed'>, keyed: SymToken): FracLine[] | null {
  const { x, story } = q;
  if (x.d < 2 || x.d > MAX_PARTS || x.n <= x.d) return null;
  const W = Math.floor(x.n / x.d);
  const r = x.n - W * x.d;
  if (r < 1 || W > 99 || keyed.kind !== 'mixed' || keyed.w !== W || keyed.n !== r || keyed.d !== x.d) return null;
  const pn = piecesName(x.d);
  const nameR = fracName(r, x.d);
  if (!pn || !nameR) return null;
  const used = W * x.d;
  const wholes = chooseNumbers(id + ':wholes', W, [W + 1, W - 1, x.d], {
    prompt: story
      ? `Every ${x.d} ${story.item} make 1 whole ${story.whole}. How many whole ${story.whole}s fit into ${x.n} ${story.item}?`
      : `Every ${x.d} ${pn} make 1 whole. How many wholes fit into ${x.n} ${pn}?`,
    ifNot: `${x.d} times ${W} is ${used}, and one more whole would be more than ${x.n}. So ${W} wholes fit.`,
  });
  const left = chooseNumbers(id + ':left', r, [r + 1, x.d - r, W], {
    prompt: `How many ${pn} are left over?`,
    ifNot: `${x.n} take away the ${used} in the wholes is ${r}.`,
  });
  if (!wholes || !left) return null;
  const whole = story ? `whole ${story.whole}` : 'whole';
  const first = story
    ? `Every one of the ${x.n} ${story.item} is one ${pieceName(x.d)} of a ${story.whole}, so ${x.n} ${story.item} are ${x.n} ${pn}. One whole ${story.whole} is ${x.d} ${story.item}: ${said(x.d, x.d)}.`
    : `${x.n} ${pn} is more than one whole. One whole is ${said(x.d, x.d)}.`;
  return [
    line('picture', [F(x.d, x.d)], [{ say: first, picture: bar(x.d, [run('a', x.d, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('statement', [N(x.d), O('×'), N(W), O('='), N(used)], [{
      say: `${W} ${W === 1 ? whole : whole + 's'} use ${x.d} times ${W}, which is ${used} ${pn}. One more would be more than ${x.n}.`, ask: wholes, showSym: true,
    }]),
    line('statement', [N(x.n), O('−'), N(used), O('='), N(r)], [{
      say: `${x.n} take away ${used} leaves ${r}.`, ask: left, showSym: true,
    }]),
    line('picture', [F(r, x.d)], [{
      say: `Those ${r} are still ${pn}, less than one whole: ${nameR}.`, picture: bar(x.d, [run('b', r, 'b')]), move: { kind: 'draw' }, showSym: true,
    }]),
    line('answer', [F(x.n, x.d), O('='), MIXED(W, r, x.d)], [{
      say: story
        ? `So ${x.n} ${story.item} are ${W} ${W === 1 ? whole : whole + 's'} and ${nameR} of a ${story.whole}.`
        : `So ${said(x.n, x.d)} is ${W} ${W === 1 ? 'whole' : 'wholes'} and ${nameR}.`, showSym: true, ring: true,
    }], { ringAt: { token: 2 } }),
    line('check', [N(W), O('×'), N(x.d), O('+'), N(r), O('='), N(x.n)], [{
      say: `Check: ${W} times ${x.d} is ${used}, and ${r} more is ${x.n}.`, showSym: true, tick: true,
    }]),
  ];
}

/** "3 2/5 = ?/5", "4 = ?/3", "?/19 = 6 15/19": every whole made into pieces, then the extra pieces added. */
function toImproperLines(id: string, q: Q<'toImproper'>, keyed: SymToken): FracLine[] | null {
  const { whole: W, n, d, ask } = q;
  if (W < 1 || n < 0 || n >= d || d < 2 || d > MAX_PARTS || (ask === 'top' && n === 0)) return null;
  const inWholes = W * d;
  const top = inWholes + n;
  const keyOk = ask === 'top'
    ? keyed.kind === 'num' && keyed.v === top
    : keyed.kind === 'frac' && keyed.n === top && keyed.d === d;
  if (!keyOk) return null;
  const pn = piecesName(d);
  if (!pn || (n > 0 && !fracName(n, d))) return null;
  const times = chooseNumbers(id + ':times', inWholes, [W + d, d, inWholes + 1], {
    prompt: `Every whole is ${d} ${pn}. How many ${pn} are in ${W} ${W === 1 ? 'whole' : 'wholes'}?`,
    ifNot: `${W} lots of ${d} ${pn}: ${W} times ${d} is ${inWholes}.`,
  });
  if (!times) return null;
  const mixed = n > 0 ? MIXED(W, n, d) : N(W);
  const lines: FracLine[] = [
    line('picture', [F(d, d)], [{ say: `One whole, cut into ${pn}: ${said(d, d)}.`, picture: bar(d, [run('a', d, 'a')]), move: { kind: 'draw' }, showSym: true }]),
    line('statement', [N(W), O('×'), N(d), O('='), N(inWholes)], [{
      say: `Every whole is ${d} ${pn}, so ${W} ${W === 1 ? 'whole is' : 'wholes are'} ${W} times ${d}: ${inWholes} ${pn}.`, ask: times, showSym: true,
    }]),
  ];
  if (n > 0) {
    lines.push(line('statement', [N(inWholes), O('+'), N(n), O('='), N(top)], [{
      say: `And ${fracName(n, d)} more: ${inWholes} and ${n} make ${top} ${pn}.`, showSym: true,
    }]));
  }
  if (ask === 'top') {
    lines.push(line('answer', [F(top, d), O('='), mixed], [{ say: `So the missing number is ${top}: ${top} ${pn}.`, showSym: true, ring: true }], { ringAt: { token: 0, top: true } }));
  } else {
    lines.push(line('answer', [mixed, O('='), F(top, d)], [{ say: `So ${n > 0 ? `${W} and ${fracName(n, d)}` : W} is ${said(top, d)}.`, showSym: true, ring: true }], { ringAt: { token: 2 } }));
  }
  lines.push(n > 0
    ? line('check', [N(top), O('−'), N(inWholes), O('='), N(n)], [{
      say: `Check: ${top} take away the ${inWholes} in the ${W === 1 ? 'whole' : `${W} wholes`} leaves ${n}, the extra ${pn}.`, showSym: true, tick: true,
    }])
    : line('check', [N(top), O('÷'), N(d), O('='), N(W)], [{
      say: `Check: ${top} divided by ${d} is ${W}. That is ${W} wholes again.`, showSym: true, tick: true,
    }]));
  return lines;
}

// ── What fraction is it? A part of a whole the question describes (Grade 4) ──

/** A line whose moves, plumb lines and lit runs point at rows `by` further down (rows were put above it). */
function shiftRows(l: FracLine, by: number): FracLine {
  const moved = (m: Move): Move => {
    switch (m.kind) {
      case 'down': case 'cut': case 'join': case 'group': case 'count': return { ...m, from: m.from + by };
      case 'pick': return m.from === undefined ? m : { ...m, from: m.from + by };
      case 'gather': return { ...m, from: m.from.map((g) => ({ ...g, line: g.line + by })) };
      default: return m;
    }
  };
  return {
    ...l,
    frames: l.frames.map((f) => ({
      ...f,
      ...(f.move ? { move: moved(f.move) } : {}),
      ...(f.lineUp ? { lineUp: { ...f.lineUp, rows: [f.lineUp.rows[0] + by, f.lineUp.rows[1] + by] as [number, number] } } : {}),
      ...(f.glow ? { glow: f.glow.map(([gl, r]) => [gl + by, r] as [number, string]) } : {}),
    })),
  };
}

function partOfLines(id: string, q: Q<'partOf'>, keyed: SymToken): FracLine[] | null {
  const how = q.how;
  let part: number;
  let whole: number;
  switch (how.kind) {
    case 'day': part = how.hours; whole = 24; break;
    case 'time': part = 60 * how.h + how.m; whole = 60 * how.of; break;
    case 'left': part = how.all - how.done; whole = how.all; break;
    case 'count': part = how.letters.filter((l) => l === how.want).length; whole = how.letters.length; break;
  }
  if (part < 1 || part >= whole || keyed.kind !== 'frac') return null;
  const g = gcd(part, whole);
  if (g < 2 || keyed.n * g !== part || keyed.d * g !== whole) return null;
  const x = { n: part, d: whole };
  const T = { n: keyed.n, d: keyed.d };
  const lead: FracLine[] = [];
  let asks = 0;
  if (how.kind === 'time') {
    if (how.m < 1 || how.m > 59 || how.h < 1) return null;
    const hm = `${how.h} ${how.h === 1 ? 'hour' : 'hours'} ${how.m} minutes`;
    // (The turn comes once something is on the board: on the whole, in minutes.)
    const ask = chooseNumbers(id + ':minutes', whole, [how.of * 100, how.of + 60, whole + 60], {
      prompt: `How many minutes are ${how.of} hours?`,
      ifNot: `Every hour is 60 minutes, so ${how.of} hours are ${how.of} times 60, which is ${whole}.`,
    });
    if (!ask) return null;
    asks++;
    if (how.h === 1) {
      lead.push(line('statement', [N(60), O('+'), N(how.m), O('='), N(part)], [{ say: `Both times must be in minutes. 1 hour is 60 minutes, so ${hm} is 60 and ${how.m}: ${part} minutes.`, showSym: true }]));
    } else {
      lead.push(line('statement', [N(how.h), O('×'), N(60), O('='), N(60 * how.h)], [{ say: `Both times must be in minutes. 1 hour is 60 minutes, so ${how.h} hours are ${how.h} times 60: ${60 * how.h} minutes.`, showSym: true }]));
      lead.push(line('statement', [N(60 * how.h), O('+'), N(how.m), O('='), N(part)], [{ say: `And ${how.m} minutes more: ${part} minutes.`, showSym: true }]));
    }
    lead.push(line('statement', [N(how.of), O('×'), N(60), O('='), N(whole)], [{
      say: `${how.of} hours are ${how.of} times 60: ${whole} minutes. So it is ${part} minutes out of ${whole}.`, ask, showSym: true,
    }]));
  }
  if (how.kind === 'left') {
    lead.push(line('statement', [N(how.all), O('−'), N(how.done), O('='), N(part)], [{
      say: `${how.all} ${how.item} in all, and ${how.done} ${how.doneWord}: ${how.all} take away ${how.done} leaves ${part} ${how.item} still to come. So it is ${part} out of all ${how.all}.`, showSym: true,
    }]));
  }
  const rn = renameRows(id, x, T, 2 - asks);
  if (!rn || rn.asks + asks > 2) return null;
  const first = rn.lines[0];
  if (how.kind === 'day' || how.kind === 'count') {
    if (rn.xRow !== 0) return null;
    first.frames[0] = {
      ...first.frames[0],
      say: how.kind === 'day'
        ? `A day is 24 hours. So ${part} hours is ${part} out of 24: a bar cut into 24, with ${part} coloured.`
        : `There are ${whole} ${how.item}, and ${part} of them are ${how.colour}: ${part} out of ${whole}. A bar cut into ${whole}, with ${part} coloured.`,
    };
  }
  const shift = lead.length;
  const lines = [...lead, ...rn.lines.map((l) => shiftRows(l, shift))];
  const shifted: typeof rn = { ...rn, xRow: rn.xRow < 0 ? -1 : rn.xRow + shift, targetRow: rn.targetRow < 0 ? -1 : rn.targetRow + shift, rRow: rn.rRow + shift };
  const ofWhat = how.kind === 'day' ? 'a day' : how.kind === 'time' ? `${how.of} hours` : how.kind === 'left' ? `all the ${how.item}` : `the ${how.item}`;
  const what = how.kind === 'day' ? `${part} hours is` : how.kind === 'time' ? `${how.h} ${how.h === 1 ? 'hour' : 'hours'} ${how.m} minutes is`
    : how.kind === 'left' ? `the ${how.item} still to come are` : `the ${how.colour} ${how.item} are`;
  lines.push(line('answer', [F(part, whole), O('='), F(T.n, T.d)], [{ say: `So ${what} ${said(T.n, T.d)} of ${ofWhat}.`, showSym: true, ring: true }], { ringAt: { token: 2 } }));
  lines.push(renameCheck(x, T, shifted));
  return lines;
}

// ── The scene ────────────────────────────────────────────────────────────────

export interface MoreSceneInput {
  id: string;
  title: string;
  question: FracQuestion;
  keyed: string;
  /** The label over the lesson's own bar model ("whole class"), for a whole found from a part. */
  brace?: string;
  /** The lesson's own answer line, so a greatest-or-smallest answer is written the lesson's way. */
  lessonAnswer?: string;
}

/** A scene for a question the first generator refused, or null. */
export function buildMoreScene(input: MoreSceneInput): FractionsScene | null {
  const keyed = parseKeyedOrMixed(input.keyed);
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
      case 'partsTotal':
        lines = partsTotalLines(input.id, q, keyed);
        break;
      case 'extreme':
        lines = extremeLines(input.id, q, keyed, input.lessonAnswer);
        break;
      case 'spread':
        lines = spreadLines(input.id, q, keyed);
        break;
      case 'chainPair':
        lines = chainPairLines(input.id, q, keyed);
        break;
      case 'boxes':
        lines = boxesLines(input.id, q, keyed);
        break;
      case 'toMixed':
        lines = toMixedLines(input.id, q, keyed);
        break;
      case 'toImproper':
        lines = toImproperLines(input.id, q, keyed);
        break;
      case 'partOf':
        lines = partOfLines(input.id, q, keyed);
        break;
      default:
        lines = null;
    }
  } catch {
    // Exact arithmetic refuses numbers too large to be safe: no scene.
    return null;
  }
  if (!lines) return null;
  const value = keyed.kind === 'frac' ? { n: keyed.n, d: keyed.d } : keyed.kind === 'num' ? { n: keyed.v, d: 1 }
    : keyed.kind === 'mixed' ? { n: keyed.w * keyed.d + keyed.n, d: keyed.d } : null;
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
