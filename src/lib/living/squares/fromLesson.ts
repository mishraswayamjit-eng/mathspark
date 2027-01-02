/**
 * The square and root board ('squares'): reads a Grade 5 squares lesson (written and
 * checked offline, src/data/teach/scripts.json) and, when it fits one of the board's
 * shapes, builds the Living scene from the question's own numbers and the lesson's own
 * method (design/living-maths/boards/square-root.md section 2.1).
 *
 * A Living lesson has three parts (src/lib/living/lessonParts.ts): the lesson's own beats
 * before the board's first move (the intro, its lines on the story card), the scene, and,
 * when the question asks for more than the scene's value, the lesson's own beats from
 * where it writes that value (a hand-back).
 *
 * The scene animates the lesson's last square or root idea before its answer. It is used
 * only when every one of these holds; otherwise this returns null and the ordinary lesson
 * plays:
 *   - every number the scene starts from is on the story card (written before the scene);
 *   - the story card does not already hold the scene's value;
 *   - no line up to the answer sums or compares several squares or roots, or has a cube;
 *   - every square fact the lesson writes for these numbers is ours (rule 17);
 *   - the lesson writes its answer at or after the scene's first move;
 *   - the scene's value is the keyed answer, or (square of n only) the lesson writes that
 *     value, does at most two more lines of working (none a square or a root, none a list)
 *     and then its answer, and no other square is worked out on the way;
 *   - the scene passes every truth rule (squareProblems).
 * Nothing here grades, scores or saves. Pure; client-safe.
 */

import type { TeachBeat } from '@/lib/teach/types';
import { assembleLesson, keyedIs, numbersIn, type LivingLesson } from '../lessonParts';
import { buildSquareScene, isqrt, whySquareNot, type Method, type Settle, type SquareSceneInput } from './build';
import { squareProblems } from './checks';
import { isGrade4Question } from '../expr/grade4';
import type { SquareGiven, SquareScene } from './types';

/** Chapters (topic-tree nodes) whose questions get the square and root board. */
export const SQUARE_NODES: ReadonlySet<string> = new Set(['gr5_squares']);

interface Line {
  beat: number;
  op: number;
  text: string;
  label: boolean;
  answer: boolean;
}

interface Pos {
  beat: number;
  op: number;
}

const after = (a: Pos, b: Pos) => a.beat > b.beat || (a.beat === b.beat && a.op > b.op);
const atOrAfter = (a: Pos, b: Pos) => !after(b, a);

/** Thousands commas out (1,024 → 1024), hyphens as minus signs, spaces tidied. */
export function normalise(text: string): string {
  return text.replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/(\d) ?- ?(\d)/g, '$1 − $2').replace(/\s+/g, ' ').trim();
}

function linesOf(beats: TeachBeat[]): Line[] {
  const out: Line[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op === 'write') out.push({ beat, op: i, text: normalise(op.text), label: !!op.label, answer: op.tone === 'answer' });
  }));
  return out;
}

function figureBetween(beats: TeachBeat[], from: number, to: number): boolean {
  return beats.slice(from, to + 1).some((b) => (b.board ?? []).some((op) => op.op === 'figure'));
}

// ── What a line says about squares ──────────────────────────────────────────

type IdeaKind = 'question' | 'meaning' | 'fact' | 'split' | 'splitsum' | 'roundback' | 'product' | 'sum' | 'root';

interface Idea {
  /** The side of the square the line is about. */
  n: number;
  kind: IdeaKind;
  /** The square, when the line gives it. */
  v?: number;
  /** split: the parts; splitsum: the strip products. */
  parts?: number[];
  products?: number[];
  /** roundback: the take-back. */
  back?: number;
  wide?: number;
}

const N = '(\\d+)';
const re = (s: string) => new RegExp('^' + s + '$');
const R = {
  pow: re(`${N}²(?: = \\?)?`),
  powV: re(`${N}² = ${N}`),
  meaning: re(`${N}² = ${N} × ${N}(?: = ${N})?`),
  fact: re(`${N} × ${N} = ${N}`),
  factRev: re(`${N} = ${N} × ${N}`),
  factQ: re(`${N} × ${N} = \\?`),
  area: re(`Area = ${N} × ${N}`),
  split: re(`${N} × ${N} = ${N} × ${N} \\+ ${N} × ${N}(?: \\+ ${N} × ${N})?`),
  splitsum: re(`(?:${N} × ${N}|${N}²) = ${N} \\+ ${N}(?: \\+ ${N})?(?: = ${N})?`),
  roundback: re(`(?:${N} × ${N}|${N}²) = ${N} − ${N}(?: = ${N})?`),
  root: re(`√${N} = ${N}`),
  rootQ: re(`√${N} = \\?`),
  boxQ: re(`(\\?|□|[a-z]+) × \\1 = ${N}`),
  sum: re(`${N} \\+ ${N}(?: \\+ ${N})? = ${N}`),
  diff: re(`${N} − ${N} = ${N}`),
  plus: re(`${N} \\+ ${N} = ${N}`),
  halve: re(`${N} ÷ 2 = ${N}`),
};

/** The square idea of one line, with no context (products are grouped later). */
function ideaOf(text: string): Idea | null {
  let m: RegExpExecArray | null;
  const n = (s: string | undefined) => (s === undefined ? undefined : Number(s));
  if ((m = R.meaning.exec(text)) && m[1] === m[2] && m[2] === m[3]) return { n: +m[1], kind: 'meaning', v: n(m[4]) };
  if ((m = R.powV.exec(text))) return { n: +m[1], kind: 'fact', v: +m[2] };
  if ((m = R.pow.exec(text))) return { n: +m[1], kind: 'question' };
  if ((m = R.split.exec(text)) && m[1] === m[2] && m[3] === m[1] && m[5] === m[1] && (m[7] === undefined || m[7] === m[1])) {
    return { n: +m[1], kind: 'split', parts: [m[4], m[6], m[8]].filter((x) => x !== undefined).map(Number) };
  }
  if ((m = R.splitsum.exec(text))) {
    const side = m[1] !== undefined ? (m[1] === m[2] ? +m[1] : NaN) : +m[3];
    if (Number.isFinite(side)) return { n: side, kind: 'splitsum', products: [m[4], m[5], m[6]].filter((x) => x !== undefined).map(Number), v: n(m[7]) };
  }
  if ((m = R.roundback.exec(text))) {
    const side = m[1] !== undefined ? (m[1] === m[2] ? +m[1] : NaN) : +m[3];
    if (Number.isFinite(side)) return { n: side, kind: 'roundback', wide: +m[4], back: +m[5], v: n(m[6]) };
  }
  if ((m = R.fact.exec(text)) && m[1] === m[2]) return { n: +m[1], kind: 'fact', v: +m[3] };
  if ((m = R.factRev.exec(text)) && m[2] === m[3]) return { n: +m[2], kind: 'fact', v: +m[1] };
  if ((m = R.factQ.exec(text)) && m[1] === m[2]) return { n: +m[1], kind: 'question' };
  if ((m = R.area.exec(text)) && m[1] === m[2]) return { n: +m[1], kind: 'meaning' };
  if ((m = R.root.exec(text))) return { n: +m[2], kind: 'root', v: +m[1] };
  return null;
}

/** Every line's idea, with split and round-up products grouped under their side. */
function ideasOf(lines: Line[]): Array<Idea | null> {
  const ideas = lines.map((l) => (l.label ? labelIdea(l.text) : ideaOf(l.text)));
  // Products "s × A = P" (true) next to each other, with the same s: a split when the parts add
  // to s; a round-up when one part is s + m (m from 1 to 3, a multiple of ten).
  for (let i = 0; i < lines.length; i++) {
    if (ideas[i] || lines[i].label) continue;
    const m = R.fact.exec(lines[i].text);
    if (!m) continue;
    const s = +m[1];
    const a = +m[2];
    if (a === s || s * a !== +m[3]) continue;
    const wide = a - s;
    if (wide >= 1 && wide <= 3 && a % 10 === 0) {
      ideas[i] = { n: s, kind: 'product', wide: a };
      // The take-back: "s × m = Y" and/or "X − Y = v" (or "X − s = v"), right after.
      for (let j = i + 1; j < Math.min(lines.length, i + 4); j++) {
        const pm = R.fact.exec(lines[j].text);
        if (pm && +pm[1] === s && +pm[2] === wide && !ideas[j]) { ideas[j] = { n: s, kind: 'product' }; continue; }
        const dm = R.diff.exec(lines[j].text);
        if (dm && +dm[1] === s * a && +dm[2] === s * wide && !ideas[j]) { ideas[j] = { n: s, kind: 'roundback', wide: a, back: s * wide, v: +dm[3] }; break; }
        if (ideas[j]?.n === s) break;
        break;
      }
      continue;
    }
    // A split run: this and the next product lines with the same s, then maybe their sum.
    const run = [i];
    let j = i + 1;
    while (j < lines.length && !ideas[j]) {
      const pm = R.fact.exec(lines[j].text);
      if (!pm || +pm[1] !== s || +pm[2] === s || s * +pm[2] !== +pm[3]) break;
      run.push(j);
      j++;
    }
    const parts = run.map((k) => +R.fact.exec(lines[k].text)![2]);
    if (run.length === 1 && a < s) {
      // "11 × 10 = 110", then "110 + 11 = 121": the units strip written as its product alone.
      for (let k = i + 1; k < Math.min(lines.length, i + 3); k++) {
        const sm = R.plus.exec(lines[k].text);
        if (sm && !ideas[k] && +sm[1] === s * a && +sm[2] === s * (s - a) && +sm[3] === s * s) {
          ideas[i] = { n: s, kind: 'product', parts: [a, s - a] };
          ideas[k] = { n: s, kind: 'sum', v: s * s };
          break;
        }
      }
      continue;
    }
    if (run.length < 2 || parts.reduce((x, y) => x + y, 0) !== s) continue;
    for (const k of run) ideas[k] = { n: s, kind: 'product', parts };
    const products = parts.map((p) => s * p);
    for (let k = j; k < Math.min(lines.length, j + 3); k++) {
      const sm = R.sum.exec(lines[k].text);
      if (sm && !ideas[k]) {
        const terms = [sm[1], sm[2], sm[3]].filter((x) => x !== undefined).map(Number);
        if (terms.join() === products.join() && +sm[4] === s * s) { ideas[k] = { n: s, kind: 'sum', v: s * s }; break; }
        // Running sums: 12500 + 2500 = 15000, then 15000 + 625 = 15625.
        if (terms.every((t) => products.includes(t) || t < s * s) && +sm[4] <= s * s) { ideas[k] = { n: s, kind: 'sum', v: +sm[4] }; continue; }
      }
      break;
    }
  }
  return ideas;
}

/** Labels count as square ideas only when they write one ("side × side = 169" is read as a root question). */
function labelIdea(text: string): Idea | null {
  const idea = ideaOf(text);
  if (idea && (idea.kind === 'meaning' || idea.kind === 'fact')) return idea;
  return null;
}

/** The lesson's way of working out a square of side s, if it writes one. */
function methodOf(lines: Line[], ideas: Array<Idea | null>, s: number): Method | undefined {
  for (let i = 0; i < lines.length; i++) {
    const idea = ideas[i];
    if (!idea || idea.n !== s) continue;
    if (idea.kind === 'split' && idea.parts) return { kind: 'split', parts: idea.parts };
    if (idea.kind === 'product' && idea.parts) return { kind: 'split', parts: idea.parts };
    if (idea.kind === 'product' && idea.wide) return { kind: 'roundUp', m: idea.wide - s };
    if (idea.kind === 'roundback' && idea.wide && idea.back !== undefined) {
      if (idea.wide % s === 0 && idea.back % s === 0) {
        const m = idea.back / s;
        if (idea.wide === s * (s + m)) return { kind: 'roundUp', m };
      }
      return undefined;
    }
    if (idea.kind === 'splitsum' && idea.products) {
      const parts = idea.products.map((p) => p / s);
      if (parts.every((p) => Number.isInteger(p) && p > 0) && parts.reduce((a, b) => a + b, 0) === s) return { kind: 'split', parts };
      return undefined;
    }
  }
  return undefined;
}

/** Every square fact the lesson writes (k × k = v, k² = v, v = k × k), for rule 17. */
function squaresOf(lines: Line[], ideas: Array<Idea | null>): Record<number, number> {
  const out: Record<number, number> = {};
  ideas.forEach((idea) => {
    if (!idea || idea.v === undefined) return;
    if (!['fact', 'meaning', 'splitsum', 'roundback'].includes(idea.kind)) return;
    if (out[idea.n] !== undefined && out[idea.n] !== idea.v) out[idea.n] = -1;
    else out[idea.n] = idea.v;
  });
  void lines;
  return out;
}

/** A line with several squares or roots on one side of "=", or a cube. */
function severalSquares(text: string): boolean {
  if (/³/.test(text)) return true;
  return text.split('=').some((side) => (side.match(/[²√]/g) ?? []).length >= 2);
}

const isSquareWork = (text: string, idea: Idea | null) => !!idea || /[²√]/.test(text);
const isList = (text: string) => /\d, \d/.test(text);

// ── The reader ──────────────────────────────────────────────────────────────

interface Read {
  beats: TeachBeat[];
  lines: Line[];
  ideas: Array<Idea | null>;
  answer: Line;
  key: number;
  correct: string;
  id: string;
}

/** Numbers on the story card if the scene starts at `start`. */
function storyNumbers(r: Read, start: Pos): Set<number> {
  const out = new Set<number>();
  for (const l of r.lines) if (after(start, l)) for (const v of numbersIn(l.text)) out.add(v);
  return out;
}

/** The first line at or after `from` (and at or before the answer) that is not a label and passes `test`. */
function firstLine(r: Read, from: Pos, test: (l: Line, i: number) => boolean): { line: Line; index: number } | null {
  for (let i = 0; i < r.lines.length; i++) {
    const l = r.lines[i];
    if (!atOrAfter(l, from) || after(l, r.answer) || l.label) continue;
    if (test(l, i)) return { line: l, index: i };
  }
  return null;
}

interface Candidate {
  input: SquareSceneInput;
  start: Pos;
  /** Given numbers that must be on the story card. */
  onCard: number[];
  handBack?: boolean;
  /** Where the lesson's own ending takes over from the scene's value (a root found inside a story). */
  reach?: (value: number) => number | string;
}

/** Build, place and check one candidate scene: the lesson, or why not. */
function finish(r: Read, c: Candidate): LivingLesson<SquareScene> | string {
  if (after(c.start, r.answer)) return 'the lesson answers before the scene would start';
  const why = whySquareNot(c.input);
  if (why) return why;
  const scene = buildSquareScene(c.input)!;
  const story = storyNumbers(r, c.start);
  const missing = c.onCard.filter((v) => !story.has(v));
  if (missing.length > 0) return `not on the story card: ${missing.join(', ')}`;
  const value = scene.expect.value;
  // (A list of squares read off, or the value worked out already. The options of a "which"
  // question, and the a and b of √x + a = b, are the question's own numbers, not a list.)
  // (A digit puzzle's options are the question's own numbers too.)
  const options = scene.goal === 'boundary' && scene.given.uses !== undefined;
  if (scene.goal !== 'which' && scene.goal !== 'rootEquation' && !options && story.has(value)) return `the story card already holds ${value}`;
  let lesson: LivingLesson<SquareScene>;
  if (keyedIs(r.correct, value)) {
    lesson = assembleLesson(r.beats, scene, c.start);
  } else if (c.reach) {
    const reached = c.reach(value);
    if (typeof reached === 'string') return reached;
    lesson = assembleLesson(r.beats, scene, c.start, reached);
  } else {
    if (!c.handBack) return `the scene's ${value} is not the key`;
    const reached = handBackAt(r, c.start, value, scene.given.n as number);
    if (typeof reached === 'string') return reached;
    lesson = assembleLesson(r.beats, scene, c.start, reached);
  }
  const problems = squareProblems(lesson.scene);
  return problems.length === 0 ? lesson : `truth rules: ${problems.join('; ')}`;
}

/**
 * Where the lesson's own ending takes over from a square of n with value v: the beat of
 * its last line that writes v (the last line of its beat), followed by at most two lines
 * of working (no square, root or list) and then the answer, which uses v (or a figure
 * does). No other square is worked out before the answer. -1 when it does not fit.
 */
function handBackAt(r: Read, start: Pos, v: number, n: number): number | string {
  const ai = r.lines.indexOf(r.answer);
  for (let i = 0; i < ai; i++) {
    const idea = r.ideas[i];
    if (idea && idea.n !== n && idea.n >= 2 && idea.kind !== 'question') return `another square (${idea.n}) is worked out first`;
  }
  let reachedIdx = -1;
  for (let i = 0; i < ai; i++) {
    const l = r.lines[i];
    if (!atOrAfter(l, start)) continue;
    const m = /= (\d+)$/.exec(l.text);
    if (m && +m[1] === v) reachedIdx = i;
  }
  if (reachedIdx < 0) return `the lesson never writes ${v}`;
  const reached = r.lines[reachedIdx];
  if (r.lines.some((l) => l.beat === reached.beat && l.op > reached.op)) return 'more working in the beat that writes the value';
  if (r.answer.beat <= reached.beat) return 'the answer is in the beat that writes the value';
  const between = r.lines.slice(reachedIdx + 1, ai);
  if (between.length > 2) return `${between.length} more lines of working before the answer`;
  if (between.some((l, k) => isSquareWork(l.text, r.ideas[reachedIdx + 1 + k]) || isList(l.text))) return 'a square, root or list after the value';
  if (isSquareWork(r.answer.text, r.ideas[ai]) || isList(r.answer.text)) return 'the answer line is square work';
  const uses = [...between, r.answer].some((l) => numbersIn(l.text).includes(v)) || figureBetween(r.beats, reached.beat + 1, r.answer.beat);
  return uses ? reached.beat : `nothing after the value uses ${v}`;
}

// ── Shapes, in the order they are tried ─────────────────────────────────────

function rootEquation(r: Read): Candidate | null {
  let a = 0;
  let b = 0;
  let found = false;
  for (const l of r.lines) {
    const m = /^√x \+ (\d+) = (\d+)$/.exec(l.text);
    if (m) { a = +m[1]; b = +m[2]; found = true; break; }
  }
  if (!found) return null;
  const startLine = r.lines.find((l) => {
    const m = /^√x = (\d+) − (\d+)$/.exec(l.text);
    return !!m && +m[1] === b && +m[2] === a;
  });
  if (!startLine || !/^x = \d+$/.test(r.answer.text)) return null;
  const root = b - a;
  const methods: Record<number, Method> = {};
  const method = methodOf(r.lines, r.ideas, root);
  if (method) methods[root] = method;
  return {
    input: { id: r.id, goal: 'rootEquation', given: { a, b }, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
    start: startLine,
    onCard: [a, b],
  };
}

const WHICH = /^Which (?:one )?is (NOT )?a (?:perfect )?square(?: number)?\??$/i;
const PERFECT = /^Perfect square: (.+)\?$/i;

/**
 * `loose` (tried only when the board's first reading refuses): an option ending in 5 but
 * not in 25 may be knocked out by its last two digits, and the options may come from a
 * label of the numbers alone when the lesson ends by writing the keyed one as r × r.
 */
function whichOption(r: Read, loose = false, bare = false): Candidate | null {
  let not = false;
  let options: number[] | null = null;
  const labels = r.lines.filter((l) => l.label && !after(l, r.answer));
  for (let i = 0; i < labels.length; i++) {
    const w = WHICH.exec(labels[i].text);
    if (w) {
      not = !!w[1];
      const next = labels[i + 1];
      if (next && /^[\d ]+$/.test(next.text)) options = numbersIn(next.text);
      break;
    }
    const p = PERFECT.exec(labels[i].text);
    if (p && /^[\d, ]+(?: or \d+)$/.test(p[1])) { options = numbersIn(p[1]); break; }
  }
  if (!options && loose) {
    // "729, 1440, 1028, 616", and the lesson's answer "729 = 27 × 27".
    const fm = R.factRev.exec(r.answer.text);
    const list = labels.find((l) => /^\d+(?:,? +\d+){2,3}$/.test(l.text));
    if (fm && fm[2] === fm[3] && list && keyedIs(r.correct, +fm[1]) && numbersIn(list.text).includes(+fm[1])) options = numbersIn(list.text);
  }
  if (!options || options.length < 2 || new Set(options).size !== options.length) return null;
  const opts = options;
  // Where the lesson settles each option.
  const ends = (v: number) => r.lines.findIndex((l) => new RegExp(`= ${v}$`).test(l.text) || new RegExp(`^${v} = `).test(l.text));
  const settle: Array<Settle & { at: number }> = [];
  const relevant = new Set<number>();
  for (let i = 0; i < opts.length; i++) {
    const o = opts[i];
    const k = isqrt(o);
    if (k * k === o) {
      relevant.add(k);
      relevant.add(o);
      const at = r.lines.findIndex((l, j) => r.ideas[j]?.n === k && r.ideas[j]?.kind !== 'question');
      if (at < 0) return null;
      // The keyed square is worked out on a picture; the others are the lesson's bare facts.
      // (`bare`, the Grade 4 pass: the lesson writes every square as a bare fact, so the scene does too.)
      const work = !bare && !not && keyedIs(r.correct, o);
      settle.push({ option: i, as: 'lands', r: k, work, at });
      continue;
    }
    const gapLine = r.lines.findIndex((l) => new RegExp(`^${k * k} < ${o} < ${(k + 1) * (k + 1)}$`).test(l.text));
    const lo = ends(k * k);
    const hi = ends((k + 1) * (k + 1));
    if (gapLine >= 0 || (lo >= 0 && hi >= 0)) {
      [k, k + 1, k * k, (k + 1) * (k + 1)].forEach((x) => relevant.add(x));
      settle.push({ option: i, as: 'gap', k, at: gapLine >= 0 ? gapLine : Math.max(lo, hi) });
      continue;
    }
    const e = o % 10;
    if ([2, 3, 7, 8].includes(e) || (e === 0 && o % 100 !== 0)) {
      settle.push({ option: i, as: 'lastDigit', at: -1 });
      continue;
    }
    if (loose && e === 5 && o % 100 !== 25 && o % 100 >= 10) {
      settle.push({ option: i, as: 'lastTwo', at: -1 });
      continue;
    }
    return null;
  }
  settle.sort((x, y) => x.at - y.at || x.option - y.option);
  const lessonSquares = squaresOf(r.lines, r.ideas);
  const methods: Record<number, Method> = {};
  for (const s of settle) if (s.as === 'lands' && s.r !== undefined) {
    const m = methodOf(r.lines, r.ideas, s.r);
    if (m) methods[s.r] = m;
  }
  const first = firstLine(r, { beat: 0, op: 0 }, (l, i) => {
    const idea = r.ideas[i];
    return (!!idea && relevant.has(idea.n)) || numbersIn(l.text).some((v) => opts.includes(v));
  });
  if (!first) return null;
  return {
    input: { id: r.id, goal: 'which', given: { options: opts, not }, settle: settle.map(({ at, ...s }) => { void at; return s; }), methods, lessonSquares },
    start: first.line,
    onCard: opts,
  };
}

function gapBackwards(r: Read): Candidate | null {
  for (let i = 0; i + 1 < r.lines.length; i++) {
    const m = R.diff.exec(r.lines[i].text);
    if (!m || +m[2] !== 1 || r.lines[i].label) continue;
    const g = +m[1];
    const h2 = R.halve.exec(r.lines[i + 1].text);
    if (!h2 || +h2[1] !== g - 1) continue;
    const h = +h2[2];
    const am = R.fact.exec(r.answer.text);
    if (!am || am[1] !== am[2]) return null;
    const s = +am[1];
    if (s !== h && s !== h + 1) return null;
    const bigger = s === h + 1;
    const methods: Record<number, Method> = {};
    const method = methodOf(r.lines, r.ideas, s);
    if (method) methods[s] = method;
    return {
      input: { id: r.id, goal: 'grow', how: 'gap', given: { g, bigger }, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
      start: r.lines[i],
      onCard: [g],
    };
  }
  return null;
}

function growSquare(r: Read): Candidate | null {
  const am = R.diff.exec(r.answer.text);
  if (!am) return null;
  const M = +am[1];
  const S = +am[2];
  const m = isqrt(M);
  const n = isqrt(S);
  if (m * m !== M || n * n !== S || m <= n || n < 2) return null;
  const words = r.lines.filter((l) => l.label && !after(l, r.answer)).map((l) => l.text).join(' ');
  let how: 'rowColumn' | 'border' | 'twoSides';
  let k: number;
  const sides = /(\d+) more (?:along|on) each side/i.exec(words);
  if (/\bborder\b|\ball round\b/i.test(words)) { how = 'border'; k = 2; }
  else if (/\ba row and a column\b/i.test(words)) { how = 'rowColumn'; k = 1; }
  else if (sides) { how = 'twoSides'; k = +sides[1]; }
  else return null;
  if (m !== n + k) return null;
  const first = firstLine(r, { beat: 0, op: 0 }, (l, i) => {
    const p = R.plus.exec(l.text);
    if (p && +p[1] === n && +p[2] === k && +p[3] === m) return true;
    return r.ideas[i]?.n === m;
  });
  if (!first) return null;
  const given: SquareGiven = { n, S };
  if (how === 'twoSides') given.k = k;
  const methods: Record<number, Method> = {};
  const method = methodOf(r.lines, r.ideas, m);
  if (method) methods[m] = method;
  return {
    input: { id: r.id, goal: 'grow', how, given, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
    start: first.line,
    onCard: how === 'twoSides' ? [n, S, k] : [n, S],
  };
}

/** Is this line about a square near k (k, k + 1, or the tens either side)? */
function nearIdea(r: Read, i: number, k: number): boolean {
  const idea = r.ideas[i];
  if (!idea || idea.kind === 'question') return false;
  const b = idea.n;
  return b === k || b === k + 1 || (b % 10 === 0 && Math.abs(b - k) <= 10);
}

const NEAREST = /^(\d+) ([+−]) \? = (?:a |the )?(?:perfect )?square(?: number)?$/i;
const NEAREST_GREATEST = /^(\d+) − \? = the greatest (two|three|four|five|\d)-digit square$/i;
const DIGIT_WORDS: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };
const LEFT_OVER = /^(\d+) [a-z]+: [a-z ]+ = number of [a-z]+$/i;

/** `loose` (tried only when the board's first reading refuses): "1015 − ? = the greatest three-digit square". */
function nearest(r: Read, loose = false): Candidate | null {
  let N = 0;
  let sign: '+' | '−' | null = null;
  let found = false;
  let digits: number | undefined;
  for (const l of r.lines) {
    if (!l.label || after(l, r.answer)) continue;
    if (loose) {
      const g = NEAREST_GREATEST.exec(l.text);
      if (g) { N = +g[1]; sign = '−'; digits = DIGIT_WORDS[g[2].toLowerCase()] ?? +g[2]; found = true; break; }
      continue;
    }
    const m = NEAREST.exec(l.text);
    if (m) { N = +m[1]; sign = m[2] as '+' | '−'; found = true; break; }
    const lo = LEFT_OVER.exec(l.text);
    if (lo) { N = +lo[1]; found = true; break; }
  }
  if (!found) return null;
  const k = isqrt(N);
  if (k * k === N) return null;
  const am = R.diff.exec(r.answer.text);
  if (!am) return null;
  const [A, B, d] = [+am[1], +am[2], +am[3]];
  let add: boolean;
  if (A === (k + 1) * (k + 1) && B === N) add = true;
  else if (A === N && B === k * k) add = false;
  else return null;
  if ((sign === '+' && !add) || (sign === '−' && add) || (sign === null && add)) return null;
  if (d !== Math.abs(A - B)) return null;
  const first = firstLine(r, { beat: 0, op: 0 }, (_, i) => nearIdea(r, i, k));
  if (!first) return null;
  const t = add ? k + 1 : k;
  const methods: Record<number, Method> = {};
  const method = methodOf(r.lines, r.ideas, t);
  if (method) methods[t] = method;
  const given: SquareGiven = { N, add };
  if (sign === null) given.left = true;
  if (digits !== undefined) given.digits = digits;
  return {
    input: { id: r.id, goal: 'nearest', given, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
    start: first.line,
    onCard: [N],
  };
}

const BOUNDARY = /^(Least|Smallest|Largest|Greatest) (\d)-digit number that is a perfect square\??$/i;
const BOUNDARY_USES = /^(Least|Smallest|Largest|Greatest) (\d)-digit square using the digits (\d(?:, \d)+)$/i;

/** `loose` (tried only when the board's first reading refuses): "Smallest 4-digit square using the digits 2, 4, 0, 1". */
function boundary(r: Read, loose = false): Candidate | null {
  const shape = loose ? BOUNDARY_USES : BOUNDARY;
  const l = r.lines.find((x) => x.label && shape.test(x.text));
  if (!l) return null;
  const m = shape.exec(l.text)!;
  const greatest = /largest|greatest/i.test(m[1]);
  const digits = +m[2];
  const P = greatest ? 10 ** digits - 1 : 10 ** (digits - 1);
  const k = isqrt(P);
  const t = greatest ? k : k + 1;
  const first = firstLine(r, l, (_, i) => nearIdea(r, i, k));
  if (!first) return null;
  const methods: Record<number, Method> = {};
  const method = methodOf(r.lines, r.ideas, t);
  if (method) methods[t] = method;
  const given: SquareGiven = { N: P, digits, greatest };
  if (loose) given.uses = numbersIn(m[3]);
  return {
    input: { id: r.id, goal: 'boundary', given, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
    start: first.line,
    // A digit puzzle names the number of digits, not the boundary number: the board works it out.
    onCard: loose ? [digits] : [P],
  };
}

function rootOfN(r: Read): Candidate | null {
  // N from the root question ("√484 = ?", "? × ? = 484", "□ × □ = 576", "side × side = 169"),
  // or from the answer line "√144 = 12".
  let N = 0;
  let intro = -1;
  for (let i = 0; i < r.lines.length; i++) {
    const l = r.lines[i];
    if (after(l, r.answer)) break;
    const q = R.rootQ.exec(l.text) ?? R.boxQ.exec(l.text);
    if (q) { N = +q[q.length - 1]; intro = i; }
  }
  if (!N) {
    const a = R.root.exec(r.answer.text);
    if (!a) return null;
    N = +a[1];
    intro = r.lines.findIndex((l) => !after(l, r.answer) && new RegExp(`= ${N}$`).test(l.text));
    if (intro < 0) return null;
  }
  const root = isqrt(N);
  if (root * root !== N || !keyedIs(r.correct, root)) return null;
  const introLine = r.lines[intro];
  // The lesson works before it answers: the scene starts on its first line of working.
  const first = firstLine(r, introLine, (l) => after(l, introLine) && l !== r.answer);
  if (!first) return null;
  // The lesson's candidates, when it names them, must be ours.
  if (root > 10) {
    const a = root - (root % 10);
    const e = N % 10;
    const ours = Array.from({ length: 10 }, (_, d) => d).filter((d) => (d * d) % 10 === e).map((d) => a + d);
    for (const l of r.lines) {
      const m = /^(?:Try )?(\d+) or (\d+)$/i.exec(l.text) ?? /^(?:ends in 5, so try|Try) (\d+)$/i.exec(l.text);
      if (!m) continue;
      const theirs = m.slice(1).filter((x) => x !== undefined).map(Number);
      if (theirs.join() !== ours.join()) return null;
    }
  }
  const methods: Record<number, Method> = {};
  const method = methodOf(r.lines, r.ideas, root);
  if (method) methods[root] = method;
  return {
    input: { id: r.id, goal: 'root', given: { N }, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
    start: first.line,
    onCard: [N],
  };
}

function squareOfN(r: Read): Candidate | null {
  const ai = r.lines.indexOf(r.answer);
  let n = -1;
  let startIdx = -1;
  for (let i = 0; i <= ai; i++) {
    const idea = r.ideas[i];
    if (!idea) continue;
    if (idea.n !== n) {
      n = idea.n;
      startIdx = -1;
    }
    if (startIdx < 0 && idea.kind !== 'question' && idea.kind !== 'root' && !r.lines[i].label) startIdx = i;
  }
  if (n < 2 || startIdx < 0) return null;
  const methods: Record<number, Method> = {};
  const method = methodOf(r.lines, r.ideas, n);
  if (method) methods[n] = method;
  return {
    input: { id: r.id, goal: 'square', given: { n }, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
    start: r.lines[startIdx],
    onCard: [n],
    handBack: true,
  };
}

// ── Second readings, tried only when the first refuses or none reads ────────

/**
 * A root found inside a story ("196 players in a square", "area 576 sq m"): the lesson
 * traps the side between its two tens squares, then tests it (r × r = N). The scene finds
 * the root; when the question asks for more (the rows that sit down, the side before it
 * grew), the lesson's own ending takes over from its test line.
 */
function rootFromStory(r: Read): Candidate | null {
  const ai = r.lines.indexOf(r.answer);
  for (let i = 0; i < ai; i++) {
    const idea = r.ideas[i];
    if (!idea || idea.kind !== 'fact' || idea.v === undefined || r.lines[i].label) continue;
    const root = idea.n;
    const N = idea.v;
    if (root <= 10 || root % 10 === 0 || root > 99 || root * root !== N) continue;
    const a = root - (root % 10);
    const fence = (side: number) => r.ideas.findIndex((x, j) => j < i && !r.lines[j].label && x?.kind === 'fact' && x.n === side && x.v === side * side);
    const fa = fence(a);
    const fb = fence(a + 10);
    if (fa < 0 || fb < 0) return null;
    // Nothing else is squared before the answer: only the two fences, the test and its strips.
    for (let j = 0; j < ai; j++) {
      const x = r.ideas[j];
      if (x && x.kind !== 'question' && x.n !== a && x.n !== a + 10 && x.n !== root) return null;
    }
    const methods: Record<number, Method> = {};
    const method = methodOf(r.lines, r.ideas, root);
    if (method) methods[root] = method;
    return {
      input: { id: r.id, goal: 'root', given: { N }, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
      start: r.lines[Math.min(fa, fb)],
      onCard: [N],
      reach: keyedIs(r.correct, root) ? undefined : (v) => rootHandBack(r, i, v),
    };
  }
  return null;
}

/**
 * Where the lesson's own ending takes over from a root found at its test line (index
 * `at`): the test is the last line of its beat, the answer comes in a later beat after at
 * most two lines of working (no square, root or list), and something after uses the root.
 */
function rootHandBack(r: Read, at: number, v: number): number | string {
  const ai = r.lines.indexOf(r.answer);
  const test = r.lines[at];
  if (r.lines.some((l) => l.beat === test.beat && l.op > test.op)) return 'more working in the beat that tests the root';
  if (r.answer.beat <= test.beat) return 'the answer is in the beat that tests the root';
  const between = r.lines.slice(at + 1, ai);
  if (between.length > 2) return `${between.length} more lines of working before the answer`;
  if (between.some((l, k) => isSquareWork(l.text, r.ideas[at + 1 + k]) || isList(l.text))) return 'a square, root or list after the root';
  if (isSquareWork(r.answer.text, r.ideas[ai]) || isList(r.answer.text)) return 'the answer line is square work';
  return [...between, r.answer].some((l) => numbersIn(l.text).includes(v)) ? test.beat : `nothing after the root uses ${v}`;
}

/**
 * Two squares, then their difference or their sum: "225 − 81 = 144", "16 + 25 = 41". Both
 * sides are on the story card, the lesson works out both squares before its answer, and
 * nothing else is squared on the way.
 */
function twoSquaresShape(r: Read): Candidate | null {
  const dm = R.diff.exec(r.answer.text);
  const pm = dm ? null : R.plus.exec(r.answer.text);
  const am = dm ?? pm;
  if (!am) return null;
  const minus = !!dm;
  const [A, B, res] = [+am[1], +am[2], +am[3]];
  const a = isqrt(A);
  const b = isqrt(B);
  if (a * a !== A || b * b !== B || a < 2 || b < 2 || a === b) return null;
  if (minus ? !(A > B && res === A - B) : res !== A + B) return null;
  const ai = r.lines.indexOf(r.answer);
  const worked = (side: number) => r.ideas.findIndex((x, j) => j < ai && !r.lines[j].label && !!x && x.n === side && x.kind !== 'question' && x.kind !== 'root');
  const ia = worked(a);
  const ib = worked(b);
  if (ia < 0 || ib < 0) return null;
  for (let j = 0; j < ai; j++) {
    const x = r.ideas[j];
    if (x && x.kind !== 'question' && x.n !== a && x.n !== b && x.n >= 2) return null;
  }
  const [first, second] = ia < ib ? [a, b] : [b, a];
  const methods: Record<number, Method> = {};
  for (const side of [a, b]) {
    const method = methodOf(r.lines, r.ideas, side);
    if (method) methods[side] = method;
  }
  const given: SquareGiven = { n: first, m: second, minus };
  if (!minus) given.sumFirst = a;
  return {
    input: { id: r.id, goal: 'twoSquares', given, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
    start: r.lines[Math.min(ia, ib)],
    onCard: [first, second],
  };
}

const SUM_OF_TWO = /^\?² = (\d+)² \+ (\d+)²$/;
const LEG = /^(\d+)² \+ (?:[A-Z]|\?)² = (\d+)²$/;
const LESS_ONE = /^\?² − (\d+)² = (\d+)$/;

/**
 * A number found from its square, when the question says so in one line: "?² = 3² + 4²",
 * "6² + Z² = 10²", "?² − 15² = 64". The lesson works out the squares it gives, then the
 * root of what is left; the key is that root.
 */
function rootOfSumShape(r: Read): Candidate | null {
  let given: SquareGiven | null = null;
  for (const l of r.lines) {
    if (!atOrAfter(r.answer, l)) break;
    let m: RegExpExecArray | null;
    if ((m = SUM_OF_TWO.exec(l.text))) given = { n: +m[1], m: +m[2], minus: false };
    else if ((m = LEG.exec(l.text))) given = { n: +m[1], m: +m[2], minus: true };
    else if ((m = LESS_ONE.exec(l.text))) given = { n: +m[1], k: +m[2] };
    if (given) break;
  }
  if (!given) return null;
  return rootOfSumFrom(r, given);
}

/** The candidate for a number found from its square, once the question's squares are known. */
function rootOfSumFrom(r: Read, given: SquareGiven): Candidate | null {
  const n = given.n as number;
  const m = given.m;
  const T = m === undefined ? (given.k as number) + n * n : given.minus ? m * m - n * n : n * n + m * m;
  const root = isqrt(T);
  if (T < 4 || root * root !== T || !keyedIs(r.correct, root)) return null;
  const ai = r.lines.indexOf(r.answer);
  const sides = m === undefined ? [n] : [n, m];
  const worked = sides.map((side) => r.ideas.findIndex((x, j) => j < ai && !r.lines[j].label && !!x && x.n === side && x.kind !== 'question' && x.kind !== 'root'));
  if (worked.some((w) => w < 0)) return null;
  const methods: Record<number, Method> = {};
  for (const side of [...sides, root]) {
    const method = methodOf(r.lines, r.ideas, side);
    if (method) methods[side] = method;
  }
  return {
    input: { id: r.id, goal: 'rootOfSum', given, methods, lessonSquares: squaresOf(r.lines, r.ideas) },
    start: r.lines[Math.min(...worked)],
    onCard: m === undefined ? [n, given.k as number] : [n, m],
  };
}

/** Grade 4: "8² + 15² = x²", a letter for the unknown (the Grade 5 lessons write "?² = 8² + 15²"). */
const SUM_EQ_LETTER = /^(\d+)² \+ (\d+)² = [A-Za-z]²$/;

/**
 * Grade 4 only: a number found from the sum of two squares, when the question writes it with a
 * letter ("8² + 15² = x²"), or when a story adds two squares the lesson works out ("9 × 9 = 81",
 * "12 × 12 = 144", "81 + 144 = 225") and the answer is the number whose square that is ("15").
 * Then as rootOfSumShape: both squares worked out before the answer, nothing else squared on
 * the way but the root's own test, and the key is that root.
 */
function g4RootOfSum(r: Read): Candidate | null {
  for (const l of r.lines) {
    if (after(l, r.answer)) break;
    const m = SUM_EQ_LETTER.exec(l.text);
    if (m) return rootOfSumFrom(r, { n: +m[1], m: +m[2], minus: false });
  }
  const ai = r.lines.indexOf(r.answer);
  for (let i = 0; i < ai; i++) {
    const pm = R.plus.exec(r.lines[i].text);
    if (!pm || r.lines[i].label) continue;
    const [A, B, T] = [+pm[1], +pm[2], +pm[3]];
    const a = isqrt(A);
    const b = isqrt(B);
    if (a * a !== A || b * b !== B || a < 2 || b < 2 || a === b || r.key * r.key !== T) continue;
    // Each square is worked out by the lesson before it adds them.
    const worked = (side: number, v: number) => r.ideas.some((x, j) => j < i && !r.lines[j].label && !!x && x.kind === 'fact' && x.n === side && x.v === v);
    if (!worked(a, A) || !worked(b, B)) return null;
    // Nothing else is squared before the answer: the two squares and the root's own test.
    for (let j = 0; j < ai; j++) {
      const x = r.ideas[j];
      if (x && x.kind !== 'question' && x.n !== a && x.n !== b && x.n !== r.key) return null;
    }
    return rootOfSumFrom(r, { n: a, m: b, minus: false });
  }
  return null;
}

const whichLoose = (r: Read) => whichOption(r, true);
/** Grade 4 pass only: the options settled with the lesson's bare facts ("8 × 8 = 64"), none worked on a picture. */
const whichBare = (r: Read) => whichOption(r, false, true);
const boundaryDigits = (r: Read) => boundary(r, true);
const nearestGreatest = (r: Read) => nearest(r, true);

const SHAPES = [rootEquation, whichOption, gapBackwards, growSquare, nearest, boundary, rootOfN, squareOfN];
/** Tried in turn when every shape above refuses (or none reads): the first that serves is used. */
const SECOND = [rootFromStory, twoSquaresShape, rootOfSumShape, whichLoose, boundaryDigits, nearestGreatest];

// ── The Grade 4 pass (design/living-maths/G4-PLAN.md, Phase 2) ──────────────

/** Grade 4 question lines, put into the Grade 5 lessons' words (numbers never change). */
const G4_WORDS: Array<[RegExp, (m: RegExpExecArray) => string]> = [
  // "30 − ? = a perfect square  (smallest ?)"
  [/^(\d+ [+−] \? = (?:a |the )?(?:perfect )?square(?: number)?)\s*\((?:smallest|least) \?\)$/i, (m) => m[1]],
  // "150 children, biggest possible square. Left out = ?"
  [/^(\d+) ([a-z]+), biggest possible square\. Left out = \?$/i, (m) => `${m[1]} ${m[2]}: left out = number of ${m[2]}`],
  // "200 plants, all in a square. Extra plants needed = ?": every one is used, so we add up to a square.
  [/^(\d+) [a-z]+, all in a square\. Extra [a-z]+ needed = \?$/i, (m) => `${m[1]} + ? = a perfect square`],
  // "Only one is a perfect square. Use the last digits."
  [/^Only one is a perfect square\.(?: Use the last digits\.)?$/i, () => 'Which is a perfect square?'],
  // "Greatest two-digit perfect square = ?"
  [/^(Greatest|Largest|Smallest|Least) (two|three|four)-digit perfect square = \?$/i, (m) => `${m[1]} ${DIGIT_WORDS[m[2].toLowerCase()]}-digit number that is a perfect square`],
  // "64 tiles in a square. Tiles for the next bigger square?": the next square is one more row
  // and one more column (the grow shape still needs the two squares to be n² and (n + 1)²).
  [/^(.*\b(?:for the next bigger square|until the next perfect square)\b.*)$/i, (m) => `${m[1]} (a row and a column)`],
];

/**
 * The lesson's lines as the Grade 4 pass reads them: question lines in Grade 5 words, and, when
 * the lesson writes its answer as the number alone ("5") straight after the line that works it
 * out ("30 − 25 = 5"), that line is read as the answer line.
 */
function g4Lines(lines: Line[], key: number): Line[] {
  const out: Line[] = lines.map((l) => {
    if (!l.label) return { ...l };
    for (const [re, to] of G4_WORDS) {
      const m = re.exec(l.text);
      if (m) return { ...l, text: to(m) };
    }
    return { ...l };
  });
  const ai = out.findIndex((l) => l.answer);
  if (ai > 0 && /^\d+$/.test(out[ai].text) && +out[ai].text === key) {
    const prev = out[ai - 1];
    const m = /= (\d+)$/.exec(prev.text);
    if (!prev.label && m && +m[1] === key && !after(prev, out[ai])) {
      out[ai - 1] = { ...prev, answer: true };
      out.splice(ai, 1);
    }
  }
  return out;
}

/**
 * Tried only in gr5_squares (the chapter Grade 4 squares borrow), only after every Grade 5
 * reading has refused or read nothing. Every Grade 5 shape and every truth rule stand.
 */
function g4Pass(r: Read): LivingLesson<SquareScene> | null {
  const lines = g4Lines(r.lines, r.key);
  const answer = lines.find((l) => l.answer);
  if (!answer) return null;
  if (lines.some((l) => !after(l, answer) && severalSquares(l.text))) return null;
  const r4: Read = { ...r, lines, ideas: ideasOf(lines), answer };
  for (const shape of [...SHAPES, ...SECOND, whichBare]) {
    const c = shape(r4);
    if (!c) continue;
    const out = finish(r4, c);
    if (typeof out !== 'string') return out;
  }
  return null;
}

/** How the board reads a lesson: the shape that read it, and the Living lesson or why it was refused. */
export function squaresReading(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): { shape: string | null; lesson: LivingLesson<SquareScene> | null; why: string } {
  const keyNums = numbersIn(correctOptionText);
  if (keyNums.length !== 1 || !Number.isInteger(keyNums[0]) || keyNums[0] < 0) return { shape: null, lesson: null, why: 'the key is not one whole number' };
  const lines = linesOf(beats);
  const answer = lines.find((l) => l.answer);
  if (!answer) return { shape: null, lesson: null, why: 'the lesson marks no answer' };
  const several = lines.filter((l) => !after(l, answer) && severalSquares(l.text));
  const r: Read = { beats, lines, ideas: ideasOf(lines), answer, key: keyNums[0], correct: correctOptionText, id: questionId };
  let first: { shape: string | null; lesson: null; why: string } = { shape: null, lesson: null, why: 'no square or root shape reads this lesson' };
  if (several.length > 0) first = { shape: null, lesson: null, why: 'several squares or roots in one line, or a cube' };
  else {
    for (const shape of SHAPES) {
      const c = shape(r);
      if (!c) continue;
      // The first shape that reads the lesson decides; when it refuses, the second readings may still serve.
      const out = finish(r, c);
      if (typeof out !== 'string') return { shape: shape.name, lesson: out, why: '' };
      first = { shape: shape.name, lesson: null, why: out };
      break;
    }
  }
  for (const shape of SECOND) {
    const c = shape(r);
    if (!c) continue;
    // Several squares in one line only in the story before a scene that works with two squares (the question
    // itself, "11² + 97²"), or, for a number found from its square, in the answer line the scene replaces.
    const allowed = (l: Line) => after(c.start, l) || (shape === rootOfSumShape && l === answer);
    if (several.length > 0 && !((shape === twoSquaresShape || shape === rootOfSumShape) && several.every(allowed))) continue;
    const out = finish(r, c);
    if (typeof out !== 'string') return { shape: shape.name, lesson: out, why: '' };
  }
  if (node === G4_CHAPTER) {
    const g4 = g4Pass(r);
    if (g4) return { shape: 'grade4', lesson: g4, why: '' };
    // Grade 4 questions only (so no Grade 5 reading changes): shapes the Grade 4 lessons write.
    if (isGrade4Question(questionId)) {
      const c = g4RootOfSum(r);
      // Several squares in one line only in the question, before the scene starts.
      if (c && several.every((l) => after(c.start, l))) {
        const out = finish(r, c);
        if (typeof out !== 'string') return { shape: 'grade4RootOfSum', lesson: out, why: '' };
      }
    }
  }
  return first;
}

/** The chapter Grade 4 squares borrow (src/lib/living/borrowed.ts), where the Grade 4 pass runs. */
const G4_CHAPTER = 'gr5_squares';

export function squaresFromLesson(questionId: string, beats: TeachBeat[], correctOptionText: string, node?: string): LivingLesson<SquareScene> | null {
  return squaresReading(questionId, beats, correctOptionText, node).lesson;
}
