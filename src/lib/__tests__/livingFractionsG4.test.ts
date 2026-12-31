/**
 * The fraction wall on Grade 4 (design/living-maths/G4-PLAN.md section 3).
 *
 * Grade 4 Fractions borrows the Grade 5 fractions chapter (src/lib/living/borrowed.ts), so the
 * board reads Grade 4 lessons with no grade information. This file walks EVERY Grade 4
 * Fractions question and its lesson:
 *   - each scene the fraction wall serves passes fractionsProblems() with nothing found, rings
 *     exactly the keyed option's text, and is the scene the borrowed chapter serves with
 *     Grade 4 open (and nothing is served with Grade 5 alone);
 *   - the shapes added for Grade 4 are each served at least once, and a floor pins the count;
 *   - every answer and statement line of the new shapes is worked out again by this file's
 *     own fraction arithmetic (no board code);
 *   - tampering (a different keyed option, a changed line, a changed count) is refused.
 */

import { readFileSync } from 'fs';
import path from 'path';
import { describe, expect, it } from 'vitest';
import { teachFor } from '@/lib/teach/lookup';
import type { TeachBeat } from '@/lib/teach/types';
import { livingLessonFor } from '@/lib/living/registry';
import { fractionsProblems } from '@/lib/living/fractions/checks';
import { fractionsFromLesson } from '@/lib/living/fractions/fromLesson';
import type { FracLine, FractionsScene } from '@/lib/living/fractions/types';

interface BankQuestion {
  id: string;
  options: Array<{ id: string; text: string }>;
  correctAnswer: string;
}

const QUESTIONS = JSON.parse(readFileSync(path.join(process.cwd(), 'data', 'bank', 'grade4', 'gr4_fractions.json'), 'utf8')) as BankQuestion[];
const OPEN = [4, 5] as const;

function keyedText(q: BankQuestion): string {
  const opt = q.options.find((o) => o.id === q.correctAnswer) ?? q.options['ABCD'.indexOf(q.correctAnswer)];
  return opt ? opt.text : '';
}

interface Served {
  id: string;
  keyed: string;
  beats: TeachBeat[];
  scene: FractionsScene;
}

const SERVED: Served[] = [];
for (const q of QUESTIONS) {
  const lesson = teachFor(q.id);
  if (!lesson) continue;
  const living = fractionsFromLesson(q.id, lesson.beats, keyedText(q));
  if (living) SERVED.push({ id: q.id, keyed: keyedText(q), beats: lesson.beats, scene: living.scene });
}

/** Fraction wall scenes on Grade 4 Fractions, 31 Dec 2026 (50 before the Grade 4 work). */
const SERVED_FLOOR = 88;

// ── This file's own fraction arithmetic (no board code) ─────────────────────

type Fr = [number, number];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const fr = (n: number, d = 1): Fr => {
  const k = gcd(n, d) || 1;
  return d < 0 ? [-n / k, -d / k] : [n / k, d / k];
};
const same = (a: Fr, b: Fr) => a[0] * b[1] === b[0] * a[1];

/** "17/5", "3 2/5", "42" or "3" read as an exact fraction; null for anything else. */
function readNumber(text: string): Fr | null {
  const t = text.trim();
  let m = /^(\d+) (\d+)\/(\d+)$/.exec(t);
  if (m) return fr(Number(m[1]) * Number(m[3]) + Number(m[2]), Number(m[3]));
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) return fr(Number(m[1]), Number(m[2]));
  m = /^\d+$/.exec(t);
  if (m) return fr(Number(t));
  return null;
}

/** A line "a op b = c" (op one of + − × ÷) or "a = b", read again from its text. */
function equationTrue(text: string): boolean | null {
  const sides = text.split(' = ');
  if (sides.length !== 2) return null;
  const right = readNumber(sides[1]);
  if (!right) return null;
  const m = /^(.+?) ([+−×÷]) (.+)$/.exec(sides[0]);
  if (!m) {
    const left = readNumber(sides[0]);
    return left ? same(left, right) : null;
  }
  const a = readNumber(m[1]);
  const b = readNumber(m[3]);
  if (!a || !b) return null;
  const v: Fr =
    m[2] === '+' ? fr(a[0] * b[1] + b[0] * a[1], a[1] * b[1])
    : m[2] === '−' ? fr(a[0] * b[1] - b[0] * a[1], a[1] * b[1])
    : m[2] === '×' ? fr(a[0] * b[0], a[1] * b[1])
    : fr(a[0] * b[1], a[1] * b[0]);
  return same(v, right);
}

const written = (s: FractionsScene): FracLine[] => s.lines.filter((l) => l.kind === 'statement' || l.kind === 'answer' || l.kind === 'check');
const lineText = (l: FracLine): string => l.text;

const NEW_SHAPES = ['toMixed', 'toImproper', 'partOf'] as const;

describe('fraction wall, every Grade 4 Fractions question', () => {
  it('reads the bank and serves at least the measured scenes', () => {
    expect(QUESTIONS.length).toBeGreaterThan(100);
    expect(SERVED.length).toBeGreaterThanOrEqual(SERVED_FLOOR);
  });

  it('every served scene passes its truth checks and rings exactly the keyed option', () => {
    for (const s of SERVED) {
      expect(fractionsProblems(s.scene), s.id).toEqual([]);
      expect(s.scene.answer.keyed, s.id).toBe(s.keyed);
      const answer = s.scene.lines.find((l) => l.kind === 'answer');
      expect(answer, s.id).toBeDefined();
    }
  });

  it('every served scene is the borrowed chapter’s own scene, and needs Grade 4 open', () => {
    for (const s of SERVED) {
      const viaG4 = livingLessonFor('gr4_fractions', s.id, s.beats, s.keyed, OPEN);
      const own = livingLessonFor('gr5_fractions', s.id, s.beats, s.keyed, [5]);
      expect(own, s.id).not.toBeNull();
      expect(viaG4, s.id).toEqual(own);
      expect(own?.scene.board, s.id).toBe('fractions');
      expect(livingLessonFor('gr4_fractions', s.id, s.beats, s.keyed, [5]), s.id).toBeNull();
    }
  });

  it('serves each shape added for Grade 4', () => {
    const shapes = new Set(SERVED.map((s) => s.scene.question.shape));
    for (const shape of NEW_SHAPES) expect(shapes.has(shape), shape).toBe(true);
    const hows = new Set(SERVED.flatMap((s) => (s.scene.question.shape === 'partOf' ? [s.scene.question.how.kind] : [])));
    for (const how of ['day', 'time', 'left', 'count']) expect(hows.has(how as never), how).toBe(true);
    const asks = new Set(SERVED.flatMap((s) => (s.scene.question.shape === 'toImproper' ? [s.scene.question.ask] : [])));
    expect(asks).toEqual(new Set(['fraction', 'top']));
    // Two different bottoms, added and taken away.
    const unlike = SERVED.filter((s) => (s.scene.question.shape === 'add' || s.scene.question.shape === 'subtract') && s.scene.question.x.d !== s.scene.question.y.d);
    expect(new Set(unlike.map((s) => s.scene.question.shape))).toEqual(new Set(['add', 'subtract']));
    // A named amount: "3/5 of 25 sweets".
    expect(SERVED.some((s) => s.scene.question.shape === 'ofAmount' && !!s.scene.question.item)).toBe(true);
    for (const shape of ['lowest', 'equalTo', 'between', 'extreme', 'whole']) expect(shapes.has(shape as never), shape).toBe(true);
  });

  it('every equation line of the new shapes is true when read again from its text', () => {
    let read = 0;
    for (const s of SERVED) {
      if (!(NEW_SHAPES as readonly string[]).includes(s.scene.question.shape)) continue;
      for (const l of written(s.scene)) {
        const ok = equationTrue(lineText(l));
        if (ok === null) continue;
        expect(ok, `${s.id}: ${lineText(l)}`).toBe(true);
        read++;
      }
      // The answer line ends on the keyed option or starts with it ("?/5 = 3 2/5" style).
      const answer = s.scene.lines.find((l) => l.kind === 'answer');
      const text = answer ? lineText(answer) : '';
      expect(text.endsWith(' = ' + s.keyed) || text.startsWith(s.keyed + '/') || text.startsWith(s.keyed + ' '), `${s.id}: ${text}`).toBe(true);
    }
    expect(read).toBeGreaterThan(20);
  });

  it('a different keyed option is refused for every served question', () => {
    let tried = 0;
    for (const q of QUESTIONS) {
      const s = SERVED.find((x) => x.id === q.id);
      if (!s) continue;
      for (const o of q.options) {
        if (o.text === s.keyed) continue;
        const v = readNumber(o.text);
        const k = readNumber(s.keyed);
        if (v && k && same(v, k)) continue; // an equal value written another way
        expect(fractionsFromLesson(q.id, s.beats, o.text), `${q.id} with ${o.text}`).toBeNull();
        tried++;
      }
    }
    expect(tried).toBeGreaterThan(SERVED_FLOOR);
  });

  it('a changed working line is caught in every new-shape scene', () => {
    let tampered = 0;
    for (const s of SERVED) {
      if (!(NEW_SHAPES as readonly string[]).includes(s.scene.question.shape)) continue;
      const i = s.scene.lines.findIndex((l) => (l.kind === 'statement' || l.kind === 'answer') && /\d/.test(lineText(l)));
      expect(i, s.id).toBeGreaterThanOrEqual(0);
      const line = s.scene.lines[i];
      const text = lineText(line);
      // Change the last number on the line by one.
      const changed = text.replace(/(\d+)(?!.*\d)/, (n) => String(Number(n) + 1));
      const bad = { ...s.scene, lines: s.scene.lines.map((l, j) => (j === i ? { ...l, text: changed } : l)) } as FractionsScene;
      expect(fractionsProblems(bad).length, `${s.id}: ${changed}`).toBeGreaterThan(0);
      tampered++;
    }
    expect(tampered).toBeGreaterThan(10);
  });

  it('a changed count in a "what fraction is it?" question is caught', () => {
    const part = SERVED.filter((s) => s.scene.question.shape === 'partOf');
    expect(part.length).toBeGreaterThan(3);
    for (const s of part) {
      const q = s.scene.question;
      if (q.shape !== 'partOf') continue;
      const how = q.how;
      const moved =
        how.kind === 'day' ? { ...how, hours: how.hours + 1 }
        : how.kind === 'time' ? { ...how, of: how.of + 1 }
        : how.kind === 'left' ? { ...how, done: how.done + 1 }
        : { ...how, letters: [...how.letters, how.want] };
      const bad = { ...s.scene, question: { ...q, how: moved } } as FractionsScene;
      expect(fractionsProblems(bad).length, s.id).toBeGreaterThan(0);
    }
  });

  it('a mixed-number answer that is one fifth out is caught', () => {
    const mixed = SERVED.filter((s) => s.scene.question.shape === 'toMixed');
    expect(mixed.length).toBeGreaterThan(0);
    for (const s of mixed) {
      const k = /^(\d+) (\d+)\/(\d+)$/.exec(s.keyed);
      expect(k, s.id).not.toBeNull();
      if (!k) continue;
      const off = `${k[1]} ${Number(k[2]) === 1 ? 2 : Number(k[2]) - 1}/${k[3]}`;
      const bad = { ...s.scene, answer: { ...s.scene.answer, keyed: off } } as FractionsScene;
      expect(fractionsProblems(bad).length, s.id).toBeGreaterThan(0);
    }
  });
});
