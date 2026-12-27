/**
 * Numbers for the geometry board: reading a figure's labels ("12 cm", "100½°", "98 1/4°"),
 * writing values the way the board shows them ("84 sq cm", "81¾°") and says them
 * ("81 and three quarters"), and reading the keyed answer ("44 1/2 degrees", "84 sq. cm").
 * Everything a child sees is exact. Client-safe.
 */

import { add, decimalText, q, type Q } from '../build/rational';
import type { Family, Unit } from './types';

const GLYPHS: Record<string, [number, number]> = { '½': [1, 2], '¼': [1, 4], '¾': [3, 4], '⅓': [1, 3], '⅔': [2, 3] };

/** A number written the school way: "12", "6.1", "1,200", "100½", "98 1/4", "3/4". Null when it is not one number. */
export function parseNumber(text: string): Q | null {
  const s = text.trim().replace(/,(?=\d{3}\b)/g, '');
  let m = /^(\d+)\s*([½¼¾⅓⅔])$/.exec(s);
  if (m) { const [a, b] = GLYPHS[m[2]]; return add(q(Number(m[1])), q(a, b)); }
  m = /^([½¼¾⅓⅔])$/.exec(s);
  if (m) { const [a, b] = GLYPHS[m[1]]; return q(a, b); }
  m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s);
  if (m && Number(m[3]) > 0 && Number(m[2]) < Number(m[3])) return add(q(Number(m[1])), q(Number(m[2]), Number(m[3])));
  m = /^(\d+)\/(\d+)$/.exec(s);
  if (m && Number(m[2]) > 0) return q(Number(m[1]), Number(m[2]));
  m = /^(\d+)(?:\.(\d+))?$/.exec(s);
  if (m) {
    const frac = m[2] ?? '';
    if (m[1].length + frac.length > 12) return null;
    return q(Number(m[1] + frac), 10 ** frac.length);
  }
  return null;
}

/** Does this text write a fraction (½, 1/4) rather than a decimal? */
export function writesFraction(text: string): boolean {
  return /[½¼¾⅓⅔]|\d\s*\/\s*\d/.test(text);
}

const LENGTH_UNITS: Record<string, Unit> = { mm: 'mm', cm: 'cm', m: 'm', km: 'km' };

/** A length label: "12 cm" → 12 cm. Null for anything else ("?", "(2a + 6) cm", "3 parts", "length − 6"). */
export function parseLength(label: string | undefined): { value: Q; unit: Unit; fraction: boolean } | null {
  if (!label) return null;
  const m = /^\s*([\d.,½¼¾\s/]+?)\s*(mm|cm|m|km)\s*$/.exec(label);
  if (!m) return null;
  const value = parseNumber(m[1]);
  if (!value || value.n <= 0) return null;
  return { value, unit: LENGTH_UNITS[m[2]], fraction: writesFraction(m[1]) };
}

/** An angle label: "156°", "100½°", "98 1/4°", "90". Null for anything else. */
export function parseAngle(label: string | undefined): { value: Q; fraction: boolean } | null {
  if (!label) return null;
  const m = /^\s*([\d.½¼¾\s/]+?)\s*(°|degrees?)?\s*$/.exec(label);
  if (!m) return null;
  const value = parseNumber(m[1]);
  if (!value || value.n <= 0) return null;
  return { value, fraction: writesFraction(m[1]) };
}

/** The mystery in a figure: "?", or one letter ("x", "x°"). */
export function isMystery(label: string | undefined): boolean {
  return !!label && /^\s*(\?|[a-z]\s*°?)\s*$/i.test(label);
}

/**
 * A value as the board writes it: "84", "6.1", "81¾", "8 1/3". With `fractions`, halves and
 * quarters are written as ½ ¼ ¾; otherwise as decimals. Null when it cannot be written
 * exactly in that style (a third as a decimal).
 */
export function numText(v: Q, fractions: boolean): string | null {
  if (v.n < 0) return null;
  const whole = Math.floor(v.n / v.d);
  const rest = q(v.n - whole * v.d, v.d);
  if (rest.n === 0) return String(whole);
  if (fractions) {
    const glyph = Object.entries(GLYPHS).find(([, [a, b]]) => a === rest.n && b === rest.d);
    if (glyph) return whole === 0 ? glyph[0] : whole + glyph[0];
    return (whole === 0 ? '' : whole + ' ') + rest.n + '/' + rest.d;
  }
  return decimalText(v, 3);
}

const SAY_FRACTIONS: Record<string, string> = { '1/2': 'a half', '1/4': 'a quarter', '3/4': 'three quarters', '1/3': 'a third', '2/3': 'two thirds' };

/** A value as Sparky says it: "84", "6.1", "98 and a quarter". */
export function sayNum(v: Q, fractions: boolean): string {
  const whole = Math.floor(v.n / v.d);
  const rest = q(v.n - whole * v.d, v.d);
  if (rest.n === 0) return String(whole);
  if (fractions) {
    const words = SAY_FRACTIONS[rest.n + '/' + rest.d] ?? rest.n + ' over ' + rest.d;
    return whole === 0 ? words : whole + ' and ' + words;
  }
  return decimalText(v, 3) ?? String(v.n / v.d);
}

/** The unit as written after a value: "cm", "sq cm", "°". */
export function unitText(family: Family, unit: Unit): string {
  if (family === 'angle') return '°';
  return family === 'area' ? 'sq ' + unit : unit;
}

/** The unit as said: "centimetres", "square metres", "degrees". */
export function unitSaid(family: Family, unit: Unit): string {
  if (family === 'angle') return 'degrees';
  const name = { mm: 'millimetres', cm: 'centimetres', m: 'metres', km: 'kilometres', deg: 'degrees' }[unit];
  return family === 'area' ? 'square ' + name : name;
}

/** A value with its unit, as the board writes it: "84 sq cm", "24°". */
export function valueText(v: Q, family: Family, unit: Unit, fractions: boolean): string | null {
  const n = numText(v, fractions);
  if (n === null) return null;
  return family === 'angle' ? n + '°' : n + ' ' + unitText(family, unit);
}

/** A drawing coordinate as an exact fraction, when it is a whole number of thousandths (generators keep them so). */
export function exactCoord(x: number): Q | null {
  const k = Math.round(x * 1000);
  if (!Number.isFinite(x) || Math.abs(k - x * 1000) > 1e-6) return null;
  return q(k, 1000);
}

/**
 * The keyed answer, when it is exactly one number in the family the scene works out:
 * "84 sq. cm", "84", "24°", "44 1/2 degrees", "79½°", "58 cm". Null when it is anything
 * else: words ("Acute angle", "None of these"), two numbers ("21 and 15"), a sum ("7 × 12"),
 * or a unit from another family (a length for an area) or another unit (m for cm).
 */
export function keyedNumber(text: string, family: Family, unit: Unit): Q | null {
  const t = text.trim().replace(/\s+/g, ' ');
  const m = /^(?:[a-z]\s*=\s*)?(\d[\d,]*(?:\.\d+)?(?:\s*[½¼¾]|\s+\d+\/\d+)?|[½¼¾])\s*(.*?)\s*$/i.exec(t);
  if (!m) return null;
  const value = parseNumber(m[1]);
  if (!value) return null;
  const tail = m[2].toLowerCase().replace(/\.$/, '');
  if (tail === '' || tail === 'units' || tail === 'sq units' || tail === 'square units') return value;
  if (family === 'angle') return /^(°|degrees?)$/.test(tail) ? value : null;
  const u = unit === 'deg' ? '' : unit;
  const names: Record<string, string> = { mm: 'millimetres?', cm: 'centimetres?', m: 'metres?', km: 'kilometres?' };
  if (family === 'length') return new RegExp('^(' + u + '|' + names[u] + ')$').test(tail) ? value : null;
  const area = new RegExp('^(sq\\.? ?' + u + '|' + u + '²|' + u + '2|square ' + names[u] + ')$');
  return area.test(tail) ? value : null;
}
