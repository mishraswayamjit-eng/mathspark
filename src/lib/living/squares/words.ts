/**
 * What Sparky says on the square and root board: fixed sentences with slots
 * (design/living-maths/boards/square-root.md section 6.1), two or three phrasings per
 * move chosen by the question id so a scene always says the same thing. Numbers are
 * spoken as digits, operations in words; no maths symbols; British spelling; never
 * the words a child must never hear from us. Pure; client-safe.
 */

export class Refuse extends Error {}

export function refuse(why: string): never {
  throw new Refuse(why);
}

export function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** One of the phrasings, the same every time for this scene and move. */
export function pick(id: string, move: string, options: string[]): string {
  return options[hash(id + '|' + move) % options.length];
}

const lots = (m: number) => (m === 1 ? 'one column' : `${m} columns`);

export const W = {
  tiles: (id: string, n: number) => pick(id, 'tiles', [
    `Here is a square of tiles: ${n} rows, with ${n} in each row.`,
    `${n} rows of ${n}. That is the square of ${n}.`,
  ]),
  strips: (n: number) => `A square ${n} on each side. Too many tiles to draw, so here is its shape.`,
  meaning: (n: number) => `${n} squared means ${n} times ${n}: every tile in the square.`,
  table: (n: number, v: number) => `${n} rows of ${n}: ${n} times ${n} is ${v}.`,
  cut: (id: string, parts: number[]) => parts.length === 2
    ? pick(id, 'cut', [`Cut it into a strip ${parts[0]} wide and a strip ${parts[1]} wide.`, `Split the top into ${parts[0]} and ${parts[1]}.`])
    : `Split the top into ${parts[0]}, ${parts[1]} and ${parts[2]}.`,
  stripFirst: (n: number, a: number, p: number) => `The big strip is ${n} rows of ${a}. ${n} times ${a} is ${p}.`,
  stripNext: (n: number, a: number, p: number) => `${n} times ${a} is ${p}.`,
  together: (ps: number[], v: number) => `Put the strips back together: ${ps.join(' plus ')} is ${v}.`,
  wide: (n: number, w: number, x: number) => `${n} times ${w} is ${x}.`,
  trim: (n: number, m: number, v: number) => `That is ${lots(m)} of ${n} too many. Take ${m === 1 ? 'it' : 'them'} away: ${v}.`,
  squareResult: (n: number, v: number) => `So the square of ${n} is ${v}.`,
  squareCheck: (n: number, v: number) => `Going back: a square of ${v} has ${n} on each side.`,

  fence1: (a: number, sq: number) => `Two squares we know. ${a} times ${a} is ${sq}.`,
  fence2: (b: number, sq: number, n: number) => `And ${b} times ${b} is ${sq}. ${n} sits between them.`,
  between: (a: number, b: number) => `So the side is between ${a} and ${b}.`,
  endsIn: (n: number, e: number) => `${n} ends in ${e}.`,
  digitRow: (d: number, s: number) => `${d} times ${d} is ${s}.`,
  digitRow2: (d: number, s: number, e: number) => `${d} times ${d} is ${s}. Both end in ${e}.`,
  candidates: (c1: number, c2: number) => `So it is ${c1} or ${c2}.`,
  onlyFive: (c: number) => `Only a number ending in 5 makes a square ending in 5. So we try ${c}.`,
  choose: (n: number, near: number, c: number) => `${n} is nearer to ${near}, so we try ${c} first.`,
  test: (r: number, parts: number[]) => `Test ${r}. A square ${r} on each side, cut into ${parts.join(' and ')}.`,
  testRound: (r: number, w: number, x: number) => `Test ${r}. ${r} times ${w} is ${x}.`,
  lands: (ps: number[], n: number) => `${ps.join(' plus ')} is ${n}: right on ${n}.`,
  landsRound: (n: number, m: number, v: number) => `Take away ${lots(m)} of ${n}: ${v}, right on the number.`,
  rootResult: (n: number, r: number) => `So the square root of ${n} is ${r}.`,
  rootCheck: (r: number, n: number) => `Check. ${r} rows of ${r} make ${n}, so the side is ${r}.`,
  walkLow: (k: number, s: number) => `${k} times ${k} is ${s}. Too small.`,
  walkUp: (k: number, n: number) => `Add a row, a column and a corner: ${k} times ${k} is ${n}.`,
  walkCheck: (s: number, k: number, n: number) => `Check. ${s}, and a row of ${k}, a column of ${k} and 1 corner make ${n}.`,

  wayDown: (id: string, n: number, leftOver: boolean) => leftOver
    ? `The biggest square that fits is just below ${n}.`
    : pick(id, 'down', [`We may only take away, so we slide down to the square just below ${n}.`, `Taking away makes ${n} smaller. So we want the square just below it.`]),
  wayUp: (id: string, n: number) => pick(id, 'up', [`We add, so we go up to the first square above ${n}.`, `Adding makes ${n} bigger. So we want the first square above it.`]),
  other: (o: number, sq: number, n: number, above: boolean) => `${o} times ${o} is ${sq}. That is just ${above ? 'above' : 'below'} ${n}.`,
  nextDoor: (o: number, t: number) => `Next door to ${o} is ${t}.`,
  target: (t: number, sq: number, n: number) => `So ${t} times ${t} is ${sq}. ${n} sits in the gap.`,
  gap: (n: number, sq: number, d: number, add: boolean, leftOver: boolean) => add
    ? `From ${n} up to ${sq} is ${d}. So we add ${d}.`
    : leftOver ? `From ${n} down to ${sq} is ${d}. So ${d} are left over.` : `From ${n} down to ${sq} is ${d}. So we take away ${d}.`,
  gapCheck: (n: number, d: number, sq: number, t: number, add: boolean) => `Check. ${n} ${add ? 'plus' : 'take away'} ${d} lands on ${sq}, and that is ${t} times ${t}.`,

  boundaryPin: (p: number, digits: number, greatest: boolean) => `The ${greatest ? 'greatest' : 'least'} number with ${digits} digits is ${p}.`,
  boundaryOther: (o: number, sq: number, digits: number) => `${o} times ${o} is ${sq}: that has only ${digits} digits.`,
  boundaryOtherBig: (o: number, sq: number, digits: number) => `${o} times ${o} is ${sq}: that has ${digits} digits, too many.`,
  boundaryResult: (sq: number, digits: number, greatest: boolean) => `So the ${greatest ? 'greatest' : 'least'} square with ${digits} digits is ${sq}.`,
  boundaryCheck: (p: number, lo: number, hi: number) => `Check. ${p} sits in the gap between ${lo} and ${hi}.`,

  growOld: (s: number, n: number) => `Here is the square of ${s} tiles: ${n} on each side.`,
  growRow: (n: number) => `A new row of ${n}.`,
  growColumn: (n: number) => `A new column of ${n}.`,
  growCorner: () => 'And 1 to fill the corner.',
  growBorder: (m: number) => `A border all round: the side grows by 2, to ${m}.`,
  growSides: (k: number, m: number) => `${k} more along each side: the side grows to ${m}.`,
  growSide: (n: number, k: number, m: number) => `The new side is ${n} plus ${k}, which is ${m}.`,
  growGap: (big: number, small: number, d: number) => `The new pieces are the gap between the two squares. ${big} take away ${small} is ${d}.`,
  growCheckRow: (n: number, d: number) => `Check. ${n} in the row, ${n} in the column and 1 corner make ${d}.`,
  growCheckBorder: (n: number, d: number) => `Check. Four strips of ${n}, and 4 corners, make ${d}.`,
  growCheckSides: (k: number, n: number, d: number) => `Check. Two strips of ${k} by ${n}, and a ${k} by ${k} corner, make ${d}.`,
  liftCorner: (g: number) => `One of the ${g} is the corner. Lift it off: ${g - 1} are left.`,
  halve: (g1: number, h: number) => `The row and the column are the same length. Half of ${g1} is ${h}.`,
  biggerSide: (h: number) => `The bigger square is 1 more on each side: ${h + 1}.`,
  gapSquare: (v: number, bigger: boolean) => `So the ${bigger ? 'bigger' : 'small'} square has ${v}.`,
  gapCheck2: (h: number, g: number) => `Check. ${h} times ${h}, and ${g} more, make ${h + 1} times ${h + 1}.`,

  eqUndo: (a: number, b: number) => `Take the ${a} away from both sides: ${b} take away ${a}.`,
  eqRoot: (b: number, a: number, r: number) => `${b} take away ${a} is ${r}. That is the square root of x.`,
  eqPicture: () => 'The root is the side of the square. x is all the tiles inside.',
  eqSide: (r: number) => `The side is ${r}, so x is ${r} times ${r}.`,
  eqResult: (v: number) => `So x is ${v}.`,
  eqCheck: (v: number, r: number, a: number, b: number) => `Check. The square root of ${v} is ${r}, and ${r} plus ${a} is ${b}.`,

  whichTest: (o: number, k: number, s: number) => `Test ${o}. ${k} times ${k} is ${s}.`,
  whichGap: (k: number, s: number, o: number) => `And ${k} times ${k} is ${s}. ${o} is in the gap, and no whole number comes between ${k - 1} and ${k}, so ${o} is not a square.`,
  whichLast: (o: number, e: number) => `${o} ends in ${e}. No square ends in ${e}.`,
  whichZero: (o: number) => `${o} ends in just one zero. A square that ends in zero ends in two.`,
  whichTry: (o: number, r: number) => `Test ${o}. Try ${r}.`,
  whichLands: (r: number, o: number) => `${r} times ${r} is ${o}. A square.`,
  whichNot: (o: number) => `So ${o} is the one that is not a square.`,
  whichIs: (o: number) => `So ${o} is the square.`,
  whichCheckIs: (o: number, r: number) => `Check. The square root of ${o} is ${r}.`,
  whichCheckNot: (o: number, k: number) => `Check. ${o} sits between ${k} times ${k} and ${k + 1} times ${k + 1}.`,
  whichFive: (o: number, t: number) => `${o} ends in ${t}. A square that ends in 5 always ends in 25, so ${o} is not a square.`,

  // Tens squares: blocks of 10 by 10, each worth 100.
  blocks: (s: number) => `A square ${s} on each side. Too many tiles to draw one by one, so we draw blocks of 10 by 10.`,
  tensBlocks: (s: number, d: number) => `${s} is ${d} tens, so the square is ${d} rows of ${d} blocks. ${d} times ${d} is ${d * d}.`,
  tensTotal: (c: number, v: number) => `Each block is 10 times 10, which is 100. ${c} blocks of 100 make ${v}.`,
  tensHundreds: (n: number, c: number) => `${n} ends in two zeros: it is ${c} hundreds. Each block of 10 by 10 is 100.`,
  tensRootSquare: (d: number, c: number) => `${c} blocks make a square: ${d} rows of ${d}. ${d} times ${d} is ${c}.`,
  tensRootSide: (d: number, r: number) => `Each block is 10 on a side, so the side is ${d} tens: ${r}.`,

  // Two squares, then their difference or their sum.
  twoFirst: (n: number) => `First the square with ${n} on each side.`,
  twoSecond: (m: number) => `Now the square with ${m} on each side.`,
  twoMinus: (big: number, small: number, d: number) => `The difference is ${big} take away ${small}, which is ${d}.`,
  twoPlus: (a: number, b: number, s: number) => `Together, ${a} plus ${b} is ${s}.`,
  twoCheckMinus: (x: number, y: number, d: number) => `Check. ${x} squared take away ${y} squared is ${d}.`,
  twoCheckPlus: (x: number, y: number, s: number) => `Check. ${x} squared plus ${y} squared is ${s}.`,

  // A number found from its square.
  sumPlus: (a: number, b: number, t: number) => `${a} plus ${b} is ${t}. So our number times itself is ${t}.`,
  sumMinus: (a: number, b: number, t: number) => `${a} take away ${b} is ${t}. So our number times itself is ${t}.`,
  sumBackPlus: (n: number, m: number, r: number) => `Check. ${n} squared plus ${m} squared is ${r} squared.`,
  sumBackMinus: (n: number, r: number, m: number) => `Check. ${n} squared plus ${r} squared is ${m} squared.`,
  sumBackK: (r: number, n: number, k: number) => `Check. ${r} squared take away ${n} squared is ${k}.`,

  // The greatest square with so many digits, below a number.
  boundaryDown: (n: number, digits: number) => `We want the greatest square with ${digits} digits, and it is below ${n}.`,
  usesDigits: (v: number, digits: number[]) => `And ${v} uses just the digits ${digits.slice(0, -1).join(', ')} and ${digits[digits.length - 1]}.`,
};
