/**
 * Exact numbers for the place-value board: a decimal is a whole number of
 * 10^−s, held as a BigInt. Digits, places, commas and spoken forms all come from
 * here, so nothing a child sees goes through floating point.
 *
 * A place is a power of ten: 0 ones, 1 tens, 5 lakhs, −1 tenths.
 *
 * Client-safe: no server imports.
 */

/** value = n / 10^s, with n ≥ 0 and s ≥ 0. */
export interface Dec {
  n: bigint;
  s: number;
}

const TEN = BigInt(10);
const ZERO = BigInt(0);

function p10(k: number): bigint {
  let out = BigInt(1);
  for (let i = 0; i < k; i++) out *= TEN;
  return out;
}

/** Without trailing zeros after the point. */
export function norm(d: Dec): Dec {
  let { n, s } = d;
  while (s > 0 && n % TEN === ZERO) {
    n /= TEN;
    s -= 1;
  }
  return { n, s };
}

/**
 * "12,34,567", "₹1,000", "3.25", "0.5" → exact. Commas anywhere between digits; no
 * sign; at most one point. Null for anything else.
 */
export function parseDec(text: string): Dec | null {
  const t = text.replace(/^\s*(?:₹|Rs\.?)\s*/, '').trim();
  if (!/^\d[\d,]*(\.\d+)?$/.test(t)) return null;
  if (/,,|,\.|,$/.test(t)) return null;
  const [whole, frac = ''] = t.replace(/,/g, '').split('.');
  return norm({ n: BigInt(whole + frac), s: frac.length });
}

function align(a: Dec, b: Dec): [bigint, bigint, number] {
  const s = Math.max(a.s, b.s);
  return [a.n * p10(s - a.s), b.n * p10(s - b.s), s];
}

export function add(a: Dec, b: Dec): Dec {
  const [x, y, s] = align(a, b);
  return norm({ n: x + y, s });
}

/** a − b, or null when it would be negative. */
export function sub(a: Dec, b: Dec): Dec | null {
  const [x, y, s] = align(a, b);
  return x < y ? null : norm({ n: x - y, s });
}

export function mul(a: Dec, b: Dec): Dec {
  return norm({ n: a.n * b.n, s: a.s + b.s });
}

export function cmp(a: Dec, b: Dec): number {
  const [x, y] = align(a, b);
  return x < y ? -1 : x > y ? 1 : 0;
}

export function eq(a: Dec, b: Dec): boolean {
  return cmp(a, b) === 0;
}

/** × 10^k; k may be negative (÷ 10^−k). */
export function shift(d: Dec, k: number): Dec {
  if (k >= 0) {
    if (d.s >= k) return norm({ n: d.n, s: d.s - k });
    return norm({ n: d.n * p10(k - d.s), s: 0 });
  }
  return norm({ n: d.n, s: d.s - k });
}

export function fromInt(v: number): Dec {
  return { n: BigInt(v), s: 0 };
}

export function isWhole(d: Dec): boolean {
  return norm(d).s === 0;
}

/** Canonical text, no commas: "3.25", "325", "0.5", "0". */
export function decStr(d: Dec): string {
  const { n, s } = norm(d);
  const digits = n.toString().padStart(s + 1, '0');
  if (s === 0) return digits;
  return digits.slice(0, digits.length - s) + '.' + digits.slice(digits.length - s);
}

/** The digit at each place, highest first, from the highest non-zero place (or ones) down to `low`. */
export function digitsOf(d: Dec, low?: number): Array<{ place: number; digit: number }> {
  const { n, s } = norm(d);
  const lowest = Math.min(low ?? -s, -s);
  const text = (n * p10(-lowest - s)).toString().padStart(-lowest + 1, '0');
  const out: Array<{ place: number; digit: number }> = [];
  for (let i = 0; i < text.length; i++) {
    const place = text.length - 1 - i + lowest;
    out.push({ place, digit: text.charCodeAt(i) - 48 });
  }
  // No leading zeros above the ones.
  while (out.length > 1 && out[0].digit === 0 && out[0].place > 0) out.shift();
  return out;
}

/** The number these digits make. */
export function readDigits(cells: ReadonlyArray<{ place: number; digit: number }>): Dec {
  let total: Dec = { n: ZERO, s: 0 };
  for (const c of cells) {
    total = add(total, shift(fromInt(c.digit), c.place));
  }
  return total;
}

/** With commas: Indian "6,75,205" or international "675,205". */
export function formatDec(d: Dec, system: 'indian' | 'international' = 'indian'): string {
  const [whole, frac] = decStr(d).split('.');
  let w: string;
  if (whole.length <= 3) w = whole;
  else if (system === 'international') w = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  else {
    const last3 = whole.slice(-3);
    const rest = whole.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    w = rest + ',' + last3;
  }
  return frac ? w + '.' + frac : w;
}

/**
 * How Sparky says a number: up to 99,999 as written ("75,205"); from a lakh up in
 * lakhs and crores ("6 lakh 75 thousand 205"), the way Indian classrooms say it.
 */
export function spoken(d: Dec): string {
  const dn = norm(d);
  if (dn.s > 0 || dn.n < BigInt(100000)) return formatDec(dn);
  let v = dn.n;
  const parts: string[] = [];
  const crore = v / BigInt(10000000);
  v %= BigInt(10000000);
  const lakh = v / BigInt(100000);
  v %= BigInt(100000);
  const thousand = v / BigInt(1000);
  v %= BigInt(1000);
  if (crore > ZERO) parts.push(formatDec({ n: crore, s: 0 }) + ' crore');
  if (lakh > ZERO) parts.push(lakh.toString() + ' lakh');
  if (thousand > ZERO) parts.push(thousand.toString() + ' thousand');
  if (v > ZERO) parts.push(v.toString());
  return parts.join(' ');
}

/** Every number said in a sentence, reading "6 lakh 75 thousand 205" as one number. */
export function spokenNumbers(text: string): Dec[] {
  const out: Dec[] = [];
  const re = /\d[\d,]*(?:\.\d+)?/g;
  const tokens: Array<{ value: Dec; end: number; start: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const raw = m[0].replace(/,$/, '');
    const value = parseDec(raw);
    if (value) tokens.push({ value, start: m.index, end: m.index + raw.length });
  }
  const MULT: Record<string, number> = { crore: 7, lakh: 5, thousand: 3 };
  let i = 0;
  while (i < tokens.length) {
    let total: Dec = tokens[i].value;
    let after = text.slice(tokens[i].end);
    let mult = /^\s+(crore|lakh|thousand)\b/.exec(after);
    if (!mult) {
      out.push(total);
      i += 1;
      continue;
    }
    total = shift(tokens[i].value, MULT[mult[1]]);
    let last = MULT[mult[1]];
    let j = i + 1;
    while (j < tokens.length) {
      const gap = text.slice(tokens[j - 1].end, tokens[j].start);
      if (!/^\s+(crore|lakh|thousand)\s+$/.test(gap)) break;
      after = text.slice(tokens[j].end);
      mult = /^\s+(crore|lakh|thousand)\b/.exec(after);
      const k = mult ? MULT[mult[1]] : 0;
      if (k >= last) break;
      total = add(total, shift(tokens[j].value, k));
      last = k;
      j += 1;
      if (!mult) break;
    }
    out.push(total);
    i = j;
  }
  return out;
}

const PLACE_PLURAL: Record<number, string> = {
  [-3]: 'thousandths', [-2]: 'hundredths', [-1]: 'tenths',
  0: 'ones', 1: 'tens', 2: 'hundreds', 3: 'thousands', 4: 'ten thousands',
  5: 'lakhs', 6: 'ten lakhs', 7: 'crores', 8: 'ten crores',
};
const PLACE_ONE: Record<number, string> = {
  [-3]: 'thousandth', [-2]: 'hundredth', [-1]: 'tenth',
  0: 'one', 1: 'ten', 2: 'hundred', 3: 'thousand', 4: 'ten thousand',
  5: 'lakh', 6: 'ten lakh', 7: 'crore', 8: 'ten crore',
};
const PLACE_SHORT: Record<number, string> = {
  [-3]: 'th', [-2]: 'h', [-1]: 't',
  0: 'O', 1: 'T', 2: 'H', 3: 'Th', 4: 'TTh', 5: 'L', 6: 'TL', 7: 'C', 8: 'TC',
};

/** Lowest and highest place the board draws: thousandths to ten crores. */
export const LOWEST_PLACE = -3;
export const HIGHEST_PLACE = 8;

export function placeName(p: number): string {
  return PLACE_PLURAL[p] ?? '';
}
export function placeOne(p: number): string {
  return PLACE_ONE[p] ?? '';
}
export function placeShort(p: number): string {
  return PLACE_SHORT[p] ?? '';
}

/** What one in this column is worth, written: "1", "10", "1,000", "1,00,000", "0.1". */
export function worthText(p: number): string {
  return formatDec(shift(fromInt(1), p));
}

/** The period a place belongs to in the Indian system, for the chart's top headers. */
export function periodOf(p: number): string {
  if (p < 0) return 'Decimals';
  if (p <= 2) return 'Ones';
  if (p <= 4) return 'Thousands';
  if (p <= 6) return 'Lakhs';
  return 'Crores';
}
