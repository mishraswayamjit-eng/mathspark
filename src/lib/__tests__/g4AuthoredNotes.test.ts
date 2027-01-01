import { describe, it, expect } from 'vitest';
import * as path from 'path';
import { loadBank } from '../../../scripts/bank/bankRows.mjs';
import type { BankQuestion } from '../../../scripts/bank/bankRows.mjs';

/**
 * The notes on the wrong options of the Release 4.1 Grade 4 authored questions (ids G4B_,
 * G4_C_, G4D_) must be true for the number the child picked. This is the rule of
 * scripts/authoring/g4_notes.py, written again here on its own (exact fractions, no Python), and
 * run over every such row in the bank. A wrong option that is one number must have a note that
 *   slip:  writes the sum that gives it ("That is one part too many: 4 × 30 + 30 = 150."),
 *   given: names it as a number of the question, or
 *   check: starts "Check it" and puts it back into a true sum (a nearby number no slip gives).
 * A wrong option that is not one number must have every one of its numbers in its note.
 * Every written-out sum in a note must be true.
 * If this fails, fix the generator in scripts/authoring/g4a|g4b|g4c and run its writer; never
 * edit the bank by hand.
 */

// ── Exact fractions ─────────────────────────────────────────────────────────

type Q = { n: bigint; d: bigint };
// The test build targets ES5 (tsconfig), so no bigint literals: these are the constants.
const B0 = BigInt(0);
const B1 = BigInt(1);
const B2 = BigInt(2);
const B10 = BigInt(10);
const pow10 = (k: number) => {
  let r = B1;
  for (let i = 0; i < k; i++) r *= B10;
  return r;
};
const gcd = (a: bigint, b: bigint): bigint => {
  a = a < B0 ? -a : a;
  b = b < B0 ? -b : b;
  while (b) [a, b] = [b, a % b];
  return a;
};
const q = (n: bigint, d: bigint = B1): Q => {
  if (d === B0) throw new Error('division by zero');
  if (d < B0) [n, d] = [-n, -d];
  const g = gcd(n, d) || B1;
  return { n: n / g, d: d / g };
};
const add = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Q, b: Q) => q(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
const div = (a: Q, b: Q) => q(a.n * b.d, a.d * b.n);
const eq = (a: Q, b: Q) => a.n === b.n && a.d === b.d;
const num = (s: string): Q => {
  const [w, f = ''] = s.split('.');
  return q(BigInt(w + f), pow10(f.length));
};

// ── Text ────────────────────────────────────────────────────────────────────

const GROUPED = /(?<![\d,])(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?!\d)(?!,\d)/g;
const ungroup = (t: string) => t.replace(GROUPED, (m) => m.replace(/,/g, ''));
const SINGLE: Record<string, string> = { '½': '(1/2)', '¼': '(1/4)', '¾': '(3/4)', '⅓': '(1/3)', '⅔': '(2/3)' };
const clean = (t: string) => {
  let s = ungroup(t || '');
  for (const [k, v] of Object.entries(SINGLE)) s = s.split(k).join(v);
  return s.split('₹').join('');
};
const NUMBER = /\d+(?:\.\d+)?/g;
const numbers = (t: string) => (clean(t).match(NUMBER) ?? []).map(num);
const has = (list: Q[], v: Q) => list.some((x) => eq(x, v));

/** The option's number when the option is one number (₹, a unit, °, %, a/b, w a/b), else null. */
function optionValue(text: string): Q | null {
  const m = /^(?:₹|Rs\.?)?\s*(\d+(?:\.\d+)?)(?:\s+(\d+)\/(\d+)|\/(\d+))?\s*([^\d:=+×÷/\-−,]*)$/.exec(ungroup((text || '').trim()));
  if (!m) return null;
  const [, whole, n, d, d2, unit] = m;
  if (unit.trim() && !/^[A-Za-z°²³%. ]+$/.test(unit.trim())) return null;
  if (n !== undefined) return whole.includes('.') ? null : add(num(whole), q(BigInt(n), BigInt(d)));
  if (d2 !== undefined) return whole.includes('.') ? null : q(BigInt(whole), BigInt(d2));
  return num(whole);
}

/** The value of plain arithmetic (numbers, + − × ÷ /, brackets, mixed numbers), or null. */
function sideValue(side: string): Q | null {
  let s = side.replace(/(?<![\d./])(\d+)\s+(\d+)\s*\/\s*(\d+)(?![\d.])/g, '($1 + $2/$3)');
  s = s.replace(/×/g, '*').replace(/x/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').trim();
  if (!s || /[^0-9 .()+\-*/]/.test(s)) return null;
  const toks = s.match(/\d+(?:\.\d+)?|[()+\-*/]/g) ?? [];
  if (toks.join('') !== s.replace(/ /g, '')) return null;
  let i = 0;
  const atom = (): Q => {
    const t = toks[i];
    if (t === '(') {
      i++;
      const v = total();
      if (toks[i] !== ')') throw new Error('bracket');
      i++;
      return v;
    }
    if (t === '-') {
      i++;
      const v = atom();
      return q(-v.n, v.d);
    }
    if (t === undefined || !/\d/.test(t)) throw new Error('atom');
    i++;
    return num(t);
  };
  const product = (): Q => {
    let v = atom();
    while (toks[i] === '*' || toks[i] === '/') {
      const op = toks[i++];
      const w = atom();
      v = op === '*' ? mul(v, w) : div(v, w);
    }
    return v;
  };
  const total = (): Q => {
    let v = product();
    while (toks[i] === '+' || toks[i] === '-') {
      const op = toks[i++];
      const w = product();
      v = op === '+' ? add(v, w) : sub(v, w);
    }
    return v;
  };
  try {
    const v = total();
    return i === toks.length ? v : null;
  } catch {
    return null;
  }
}

const RUN = /[0-9(][0-9 .()+\-−–×x*÷/=]*=[0-9 .()+\-−–×x*÷/=]*[0-9)]/g;
const OPERATOR = /[+\-−–×x*÷/]/;
const BARE = /^\s*\(?\s*\d+(?:\.\d+)?(?:\s*\/\s*\d+|\s+\d+\s*\/\s*\d+)?\s*\)?\s*$/;

/** Every whole written-out sum in the note (not the tail of a longer one), as its sides. */
function writtenSums(note: string): { sides: string[]; tail: string }[] {
  const s = clean(note);
  const out: { sides: string[]; tail: string }[] = [];
  const run = new RegExp(RUN.source, 'g');
  for (let m = run.exec(s); m; m = run.exec(s)) {
    const start = m.index;
    const end = start + m[0].length;
    const before = s.slice(0, start).trimEnd().slice(-1);
    const after = s.slice(end).trimStart().slice(0, 1);
    if (before && ('×x*÷/+-−–%^√(='.includes(before) || (/[A-Za-z\u00C0-\u024F]/.test(before) && s.slice(start - 1, start) !== ' '))) continue;
    if (after && '×*÷/+−–%^'.includes(after)) continue;
    out.push({ sides: m[0].split('='), tail: s.slice(end).trimStart().toLowerCase() });
  }
  return out;
}

/** Written-out sums that are not true (a sum with a letter in it is algebra and is left out). */
function untrueSums(note: string): string[] {
  const out: string[] = [];
  for (const { sides, tail } of writtenSums(note)) {
    if (/^(remainder|rem |r |left over)/.test(tail) && sides.join('=').includes('÷')) continue;
    for (let k = 0; k < sides.length - 1; k++) {
      const [l, r] = [sides[k], sides[k + 1]];
      if (/x/.test(l) || /x/.test(r)) continue;
      const a = sideValue(l);
      const b = sideValue(r);
      if (!a || !b || !(OPERATOR.test(l) || OPERATOR.test(r)) || eq(a, b)) continue;
      const shown = /^\s*\d+\.\d+\s*$/.test(r) ? r.trim() : null;
      if (shown) {
        const gap = sub(a, b);
        const absGap = q(gap.n < B0 ? -gap.n : gap.n, gap.d);
        const tol = q(B1, B2 * pow10(shown.split('.')[1].length));
        if (absGap.n * tol.d <= tol.n * absGap.d) continue;
      }
      out.push(`${l.trim()} = ${r.trim()}`);
    }
  }
  return out;
}

function makes(note: string, v: Q): boolean {
  return writtenSums(note).some(({ sides }) =>
    sides.slice(0, -1).some((l, k) => {
      const r = sides[k + 1];
      if (!OPERATOR.test(l) || !BARE.test(r) || BARE.test(l)) return false;
      const a = sideValue(l);
      const b = sideValue(r);
      return !!a && !!b && eq(a, v) && eq(b, v);
    }),
  );
}

function putsBack(note: string, v: Q): boolean {
  return writtenSums(note).some(({ sides }) => {
    const values = sides.map(sideValue);
    if (values.some((x) => !x) || !values.every((x) => eq(x as Q, values[0] as Q))) return false;
    return sides.some((x) => OPERATOR.test(x) && has((x.match(NUMBER) ?? []).map(num), v));
  });
}

type Kind = 'slip' | 'given' | 'check' | 'words' | null;
function noteKind(option: string, note: string, question: string): Kind {
  const v = optionValue(option);
  if (!v) return numbers(option).every((n) => has(numbers(note), n)) ? 'words' : null;
  if (note.trimStart().toLowerCase().startsWith('check it')) return putsBack(note, v) ? 'check' : null;
  if (makes(note, v)) return 'slip';
  if (has(numbers(question), v) && has(numbers(note), v)) return 'given';
  return null;
}

function noteProblems(row: BankQuestion): string[] {
  const out: string[] = [];
  const notes = (row.misconceptions ?? {}) as Record<string, string>;
  for (const o of row.options ?? []) {
    const id = o.id ?? '';
    const text = o.text ?? '';
    const note = notes[id] ?? '';
    for (const bad of untrueSums(note)) out.push(`${row.id} ${id}: untrue sum ${bad}`);
    if (id === row.correctAnswer) continue;
    if (!note.trim()) out.push(`${row.id} ${id}: no note`);
    else if (noteKind(text, note, row.questionText ?? '') === null) out.push(`${row.id} ${id} (${text}): ${note}`);
  }
  return out;
}

// ── Tests ───────────────────────────────────────────────────────────────────

const PREFIXES = ['G4B_', 'G4_C_', 'G4D_'];
const rows = (loadBank(path.resolve(__dirname, '../../..')).questions as BankQuestion[]).filter((r) =>
  PREFIXES.some((p) => r.id.startsWith(p)),
);

describe('the rule itself', () => {
  it('catches a slip note kept on a number the slip does not give (the G4_C_RATIO_014 defect)', () => {
    expect(noteKind('150', 'Divide by all the parts, 4 + 7 = 11, not by 4.', 'Riya and Isha share ₹330 in the ratio 4 : 7.')).toBeNull();
    expect(noteKind('96°', 'Count again: 15 minutes at 6° a minute.', 'in 900 seconds?')).toBeNull();
  });
  it('accepts a note that writes the sum giving the option, a given number, or a true Check it', () => {
    expect(noteKind('₹150', 'That is one part too many: 4 × 30 + 30 = 150.', '')).toBe('slip');
    expect(noteKind('2 3/4', 'That adds 1 to the whole part: 1 3/4 + 1 = 2 3/4.', '')).toBe('slip');
    expect(noteKind('74 cm', '74 cm is the diameter itself.', 'The diameter is 74 cm.')).toBe('given');
    expect(noteKind('96°', 'Check it: 96 ÷ 6 = 16 minutes, not 15.', '')).toBe('check');
    expect(noteKind('4:15 p.m.', 'That adds 1 hour: 3:15 p.m. and 1 hour is 4:15 p.m.', '')).toBe('words');
  });
  it('refuses a Check it note that does not put the option back, and an untrue sum', () => {
    expect(noteKind('5070 cm', 'Check: 5.07 × 100.', '')).toBeNull();
    expect(noteKind('96°', 'Check it: 15 × 6 = 90, not 96.', '')).toBeNull();
    expect(untrueSums('That is 4 × 30 = 150.')).toEqual(['4 × 30 = 150']);
    expect(untrueSums('Then 3 × (3x − 5) = 9x − 15.')).toEqual([]);
  });
});

describe('Grade 4 authored questions: every wrong option has a note that is true for its number', () => {
  it('finds all 923 rows (319 G4B_, 317 G4_C_, 287 G4D_)', () => {
    expect(PREFIXES.map((p) => rows.filter((r) => r.id.startsWith(p)).length)).toEqual([319, 317, 287]);
  });
  it('every note passes the rule', () => {
    const problems = rows.flatMap(noteProblems);
    expect(problems, problems.slice(0, 20).join('\n')).toEqual([]);
  });
});
