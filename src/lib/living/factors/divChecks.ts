/**
 * The truth rules every strip and sieve scene shares (the written rows); stripChecks.ts and
 * sieveChecks.ts add the rules for their pictures. Returns problems through `bad`; an empty
 * list means the scene may be shown.
 *
 *   W1 rows: every row's text is its tokens; every row is true whole-number arithmetic (× and
 *      ÷ before + and −, every ÷ exact), each "=" joining equal amounts;
 *   W2 sources: every number on a row comes from something already on the board with that very
 *      value (a point, a cell, a count of ringed cells, an earlier row, a digit of one, a number
 *      the question gives), or is the row's own result, or is a number picked to work with;
 *   W3 every token is shown exactly once; exactly one result row, ringed; every check is ticked;
 *      only a result is ringed and only a check is ticked;
 *   W4 at most two turns, each with different choices and one that works; a turn on a written
 *      row predicts that row's result; nothing said uses symbols, or words a child must never
 *      hear from us.
 *
 * The board state at every move (divState.ts) is what the sources are read from, so a number
 * can only come from what the child can already see.
 */

import { cursorsOf } from '../scene';
import { divBoardAt, type DivBoardState } from './divState';
import { rowSource, type DivLine, type DivScene, type DivToken } from './divTypes';

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;
/** Spoken lines use words: no maths symbols. */
const SYMBOLS = /[×÷=+−*/<>≠✓]/;

/** Whole-number arithmetic of a row, or null when the row has words (no arithmetic to check). */
export function rowSums(tokens: DivToken[]): number[] | null {
  if (tokens.some((t) => t.role === 'label')) return null;
  const segs: DivToken[][] = [[]];
  for (const t of tokens) {
    if (t.text === '=') segs.push([]);
    else segs[segs.length - 1].push(t);
  }
  if (segs.length < 2) return null;
  return segs.map(evalSeg);
}

function evalSeg(seg: DivToken[]): number {
  if (seg.length === 0 || seg.length % 2 === 0) return NaN;
  const nums: number[] = [];
  const ops: string[] = [];
  seg.forEach((t, i) => {
    if (i % 2 === 0) nums.push(t.role === 'num' && /^\d+$/.test(t.text) ? Number(t.text) : NaN);
    else ops.push(t.text);
  });
  // × and ÷ first, left to right; ÷ must be exact.
  const terms: number[] = [nums[0]];
  const signs: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const o = ops[i];
    const n = nums[i + 1];
    if (o === '×') terms[terms.length - 1] *= n;
    else if (o === '÷') {
      const a = terms[terms.length - 1];
      terms[terms.length - 1] = n !== 0 && a % n === 0 ? a / n : NaN;
    } else if (o === '+' || o === '−') {
      signs.push(o);
      terms.push(n);
    } else return NaN;
  }
  return terms.slice(1).reduce((acc, t, i) => (signs[i] === '+' ? acc + t : acc - t), terms[0]);
}

export function numOf(t: DivToken | undefined): number {
  return t && t.role === 'num' && /^\d+$/.test(t.text) ? Number(t.text) : NaN;
}

/** The value a source stands for on the board in this state (NaN when it is not there). */
export function sourceValue(scene: DivScene, state: DivBoardState, s: string, shownBefore: Map<number, Set<string>>): number {
  const tokenOf = (l: number, id: string) => scene.lines[l]?.tokens?.find((t) => t.id === id);
  const fromRow = (src: string): number => {
    const r = rowSource(src);
    if (!r || !shownBefore.get(r.line)?.has(r.id)) return NaN;
    return numOf(tokenOf(r.line, r.id));
  };
  if (s.startsWith('L')) return fromRow(s);
  if (s === 'given') return NaN; // handled by the caller: the token's own value must be a given
  const dm = /^digit:(\d+):(L\d+:.+)$/.exec(s);
  if (dm) {
    const r = rowSource(dm[2]);
    if (!r || !shownBefore.get(r.line)?.has(r.id)) return NaN;
    const text = tokenOf(r.line, r.id)?.text ?? '';
    const d = text[Number(dm[1])];
    return d !== undefined && /\d/.test(d) ? Number(d) : NaN;
  }
  if (scene.goal === 'strip') {
    if (s === 'meet') return state.meet ? scene.step : NaN;
    const m = /^(pt|mult|track|dots):(.+)$/.exec(s);
    if (!m) return NaN;
    if (m[1] === 'pt' || m[1] === 'mult') {
      const p = scene.points.find((x) => x.id === m[2]);
      if (!p || !state.points.has(p.id)) return NaN;
      return m[1] === 'pt' ? p.value : p.place ?? NaN;
    }
    const t = scene.tracks.find((x) => x.id === m[2]);
    if (!t || !state.dots.has(t.id)) return NaN;
    return m[1] === 'track' ? t.step : t.count;
  }
  const cm = /^cell:(.+)$/.exec(s);
  if (cm) {
    const c = scene.cells.find((x) => x.id === cm[1]);
    if (!c || !(state.grids.has(c.grid) && (c.grid === 0 || state.spawned.has(c.id)))) return NaN;
    return c.value;
  }
  const km = /^count:(\d+):(\d+)$/.exec(s);
  if (km) {
    const g = Number(km[1]);
    const r = Number(km[2]);
    return scene.cells.filter((c) => c.grid === g && c.row === r && state.kept.has(c.id)).length;
  }
  const am = /^kept:(\d+)$/.exec(s);
  if (am) return scene.cells.filter((c) => c.grid === Number(am[1]) && state.kept.has(c.id)).length;
  return NaN;
}

/** Ids a lift may name on this board in this state. */
function liftOk(scene: DivScene, state: DivBoardState, s: string, shownBefore: Map<number, Set<string>>): boolean {
  const r = rowSource(s);
  if (r) return !!shownBefore.get(r.line)?.has(r.id) || state.visible.get(r.line)?.has(r.id) === true;
  if (scene.goal === 'strip') {
    const m = /^(pt|track):(.+)$/.exec(s);
    if (!m) return false;
    return m[1] === 'pt' ? state.points.has(m[2]) : state.dots.has(m[2]);
  }
  const c = /^cell:(.+)$/.exec(s);
  if (c) return scene.cells.some((x) => x.id === c[1]);
  return /^row:\d+:\d+$/.test(s);
}

/**
 * W1 to W4 over a scene's written rows. `pictureAsk` judges a turn on a frame that writes
 * nothing (the board's own rule for its picture moves); it returns a problem or null.
 */
export function commonProblems(
  scene: DivScene,
  bad: (msg: string) => void,
  pictureAsk: (line: number, frame: number, state: DivBoardState, before: DivBoardState) => string | null,
): void {
  const shownBefore = new Map<number, Set<string>>();
  const shownAll = new Map<number, string[]>();
  let asks = 0;
  let results = 0;
  let prev = divBoardAt(scene, { line: 0, frame: -1 });
  for (const c of cursorsOf(scene)) {
    const line: DivLine = scene.lines[c.line];
    const frame = line.frames[c.frame];
    const where = `line ${c.line} (${line.kind}${line.text ? ': ' + line.text : ''})`;
    const state = divBoardAt(scene, c);
    for (const said of [frame.say, frame.ask?.prompt, frame.ask?.ifNot, ...Object.values(frame.ask?.replies ?? {})]) {
      if (said === undefined) continue;
      if (FORBIDDEN.test(said)) bad(`${where}: a forbidden word in "${said}"`);
      if (SYMBOLS.test(said)) bad(`${where}: a symbol in a spoken line "${said}"`);
    }
    if (!frame.say.trim()) bad(`${where}: frame ${c.frame} says nothing`);

    for (const id of frame.show ?? []) {
      const t = line.tokens?.find((x) => x.id === id);
      if (!t) { bad(`${where}: shows ${id}, which is not on this line`); continue; }
      const list = shownAll.get(c.line) ?? [];
      list.push(id);
      shownAll.set(c.line, list);
      const sources = frame.from?.[id] ?? [];
      if (t.role !== 'num') {
        if (sources.length > 0) bad(`${where}: a source for the sign or word ${t.text}`);
        continue;
      }
      const value = numOf(t);
      if (sources.length === 0) {
        const isResult = line.tokens![line.tokens!.length - 1] === t && rowSums(line.tokens!) !== null;
        if (!t.pick && !isResult) bad(`${where}: ${t.text} is written from nothing`);
      }
      for (const s of sources) {
        const sv = s === 'given' ? (scene.givens.includes(value) ? value : NaN) : sourceValue(scene, state, s, shownBefore);
        if (Number.isNaN(sv)) bad(`${where}: ${t.text} comes from nothing (${s})`);
        else if (sv !== value) bad(`${where}: ${t.text} comes from ${s}, which is ${sv}`);
      }
    }
    for (const k of Object.keys(frame.from ?? {})) if (!(frame.show ?? []).includes(k)) bad(`${where}: a source for ${k}, which is not shown now`);
    for (const s of frame.lift ?? []) if (!liftOk(scene, state, s, shownBefore)) bad(`${where}: lights up ${s}, which is not there`);

    if (frame.ringRow) {
      if (line.kind !== 'result') bad(`${where}: rings a line that is not the answer`);
      results++;
    }
    if (frame.tick && line.kind !== 'check') bad(`${where}: ticks a line that is not a check`);

    if (frame.ask) {
      asks++;
      const ask = frame.ask;
      if (c.line === 0 && c.frame === 0) bad(`${where}: a turn before anything is on the board`);
      if (ask.answer < 0 || ask.answer >= ask.choices.length) bad(`${where}: ask answer out of range`);
      if (new Set(ask.choices).size !== ask.choices.length || ask.choices.length < 2) bad(`${where}: the choices are not different`);
      for (const k of Object.keys(ask.replies ?? {}).map(Number)) if (k === ask.answer || k >= ask.choices.length) bad(`${where}: a reply for the choice that works`);
      if ((frame.show ?? []).length > 0) {
        const v = line.tokens?.[line.tokens.length - 1];
        if (ask.choices[ask.answer] !== v?.text) bad(`${where}: the prediction's right choice is not ${v?.text}`);
      } else {
        const p = pictureAsk(c.line, c.frame, state, prev);
        if (p) bad(`${where}: ${p}`);
      }
    }
    for (const id of frame.show ?? []) {
      const set = shownBefore.get(c.line) ?? new Set<string>();
      set.add(id);
      shownBefore.set(c.line, set);
    }
    prev = state;
  }
  if (asks > 2) bad('more than two turns');

  scene.lines.forEach((line, l) => {
    const where = `line ${l} (${line.kind}${line.text ? ': ' + line.text : ''})`;
    if (line.frames.length === 0) bad(`${where}: no frames`);
    if (line.kind === 'pic') {
      if (line.tokens) bad(`${where}: a picture line with a row`);
      return;
    }
    if (!line.tokens || line.tokens.length === 0) { bad(`${where}: a row with no tokens`); return; }
    if (line.text !== line.tokens.map((t) => t.text).join(' ')) bad(`${where}: text does not match its tokens`);
    const ids = line.tokens.map((t) => t.id);
    if (new Set(ids).size !== ids.length) bad(`${where}: a token id is used twice`);
    const shown = [...(shownAll.get(l) ?? [])].sort();
    const all = [...ids].sort();
    if (shown.length !== all.length || shown.some((x, k) => x !== all[k])) bad(`${where}: not every token is shown exactly once`);
    const sums = rowSums(line.tokens);
    if (sums !== null && (sums.some((x) => Number.isNaN(x)) || sums.some((x) => x !== sums[0]))) bad(`${where}: not true`);
    if (line.kind === 'check' && !line.frames.some((f) => f.tick)) bad(`${where}: not ticked`);
    if (line.kind === 'result' && !line.frames.some((f) => f.ringRow)) bad(`${where}: the answer is not ringed`);
  });
  const resultLines = scene.lines.filter((x) => x.kind === 'result').length;
  if (resultLines !== 1) bad(`${resultLines} result rows, not one`);
  if (results > resultLines) bad('a result is ringed twice');
}

/** The value a result row shows: its last number. */
export function resultValue(scene: DivScene): number {
  const line = scene.lines.find((x) => x.kind === 'result');
  const nums = (line?.tokens ?? []).filter((t) => t.role === 'num');
  return numOf(nums[nums.length - 1]);
}
