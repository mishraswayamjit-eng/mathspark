/**
 * Fractions said as names ("two tenths", "twenty-five thirty-fifths"), from a fixed
 * table: halves to forty-eighths, numbers up to 99. Never made up: anything outside
 * the table returns null and the generator refuses the question.
 */

const ONES = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const ORD_ONES: Record<number, string> = {
  1: 'first', 2: 'second', 3: 'third', 4: 'fourth', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth',
};
const ORD_SPECIAL: Record<number, string> = {
  2: 'half', 3: 'third', 4: 'quarter', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth', 10: 'tenth',
  11: 'eleventh', 12: 'twelfth', 13: 'thirteenth', 14: 'fourteenth', 15: 'fifteenth', 16: 'sixteenth',
  17: 'seventeenth', 18: 'eighteenth', 19: 'nineteenth', 20: 'twentieth', 30: 'thirtieth', 40: 'fortieth',
};

/** "seven", "twenty-five". 0 to 99; null otherwise. */
export function numberName(n: number): string | null {
  if (!Number.isInteger(n) || n < 0 || n > 99) return null;
  if (n < 20) return ONES[n];
  const t = Math.floor(n / 10);
  const o = n % 10;
  return o === 0 ? TENS[t] : TENS[t] + '-' + ONES[o];
}

/** The name of one piece: "half", "quarter", "thirty-fifth". 2 to 48; null otherwise. */
export function pieceName(d: number): string | null {
  if (!Number.isInteger(d) || d < 2 || d > 48) return null;
  if (ORD_SPECIAL[d]) return ORD_SPECIAL[d];
  const t = Math.floor(d / 10);
  return TENS[t] + '-' + ORD_ONES[d % 10];
}

/** Pieces, plural: "halves", "quarters", "tenths". */
export function piecesName(d: number): string | null {
  const one = pieceName(d);
  if (!one) return null;
  return one === 'half' ? 'halves' : one + 's';
}

/** "two tenths", "one quarter", "eleven ninths". Null when outside the table. */
export function fracName(n: number, d: number): string | null {
  const top = numberName(n);
  const piece = n === 1 ? pieceName(d) : piecesName(d);
  return top && piece ? top + ' ' + piece : null;
}

/** Over one whole, the way Sparky says it: "one whole and two ninths". Null when not over 1. */
export function mixedName(n: number, d: number): string | null {
  if (n <= d || n >= 2 * d) return null;
  const rest = fracName(n - d, d);
  return rest ? 'one whole and ' + rest : null;
}

/** "1 piece", "6 pieces". */
export function pieces(n: number): string {
  return n === 1 ? '1 piece' : n + ' pieces';
}

/** "1 group", "3 groups". */
export function groupsWord(n: number): string {
  return n === 1 ? '1 group' : n + ' groups';
}

/** "twos", "threes" for gluing pieces together in twos. 2 to 12; null otherwise. */
export function inSets(k: number): string | null {
  const names: Record<number, string> = {
    2: 'twos', 3: 'threes', 4: 'fours', 5: 'fives', 6: 'sixes', 7: 'sevens', 8: 'eights', 9: 'nines',
    10: 'tens', 11: 'elevens', 12: 'twelves',
  };
  return names[k] ?? null;
}

/** Capitalise the first letter of a sentence. */
export function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
