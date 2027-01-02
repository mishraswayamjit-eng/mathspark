/**
 * The truth rules for counting scenes (design/living-maths/boards/counting-boxes.md section 5).
 * Returns a list of problems; an empty list means the scene may be shown. The unit tests run
 * this over every bank question the board can teach, and the registry runs it again before a
 * child sees a scene. Written apart from the generators: every count is worked out again here
 * by walking every case (enumerate.ts), and every number on the board is followed back to
 * where it came from.
 *
 * Every scene
 *   G1 the answer is the count from walking every case of the stated condition
 *   G2 the formula on the board (jumps + 1, the slot product, the band sum, the kept chips) is that count
 *   G3 the ringed value is the answer (greatest: the number formed, and the scene hands back)
 *   G4 every row is true arithmetic; every number on a row comes from the picture or an earlier row
 *   G5 every spoken number is on the board, in the question or in a choice; no unkind words, no symbols
 *   G6 at most two turns, each with one right choice, distinct choices and a kind reply
 *   G7 at most 8 new things in a frame; every id exists; every row is written once; it ends on a tick
 * Range strip R1–R8, digit slots S1–S7, page bands P1–P3, the digit hunt L1–L3, greatest E1–E2,
 * pairs (Grade 4) H1–H5.
 */

import { cursorsOf } from '../scene';
import { countBoardAt } from './state';
import {
  arrangements, digitInPrimes, fits, isPrime, numbersFor, pageDigits, productRuleHolds, rangeTerms, satisfies, type SlotRules,
} from './enumerate';
import { parseTokenKey, type CountFrame, type CountRow, type CountScene, type PairsDef, type RangeDef, type SlotDef, type SlotsDef } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;
/** Spoken lines use words: no maths symbols. */
const SYMBOLS = /[×÷=+−*/<>≠✓]/;
/** Most jumps drawn one by one. */
const MAX_DRAWN = 12;
const MAX_LIST = 12;
const MAX_NEW = 8;

export function countProblems(scene: CountScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

type Bad = (msg: string) => void;

/** A row's value tokens: numbers and signs, labels left out. */
function terms(r: CountRow): string[] {
  return r.tokens.filter((t) => t.role !== 'label').map((t) => t.text);
}

/** Evaluate "a op b op c" with × and ÷ first; null when it is not whole-number arithmetic. */
function evaluate(parts: string[]): number | null {
  if (parts.length % 2 === 0) return null;
  const nums: number[] = [];
  const ops: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      if (!/^\d+$/.test(parts[i])) return null;
      nums.push(Number(parts[i]));
    } else {
      if (!['+', '−', '×', '÷'].includes(parts[i])) return null;
      ops.push(parts[i]);
    }
  }
  // × and ÷ first, exactly.
  const n2: number[] = [nums[0]];
  const o2: string[] = [];
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    const v = nums[i + 1];
    if (op === '×') n2[n2.length - 1] *= v;
    else if (op === '÷') {
      if (v === 0 || n2[n2.length - 1] % v !== 0) return null;
      n2[n2.length - 1] /= v;
    } else {
      o2.push(op);
      n2.push(v);
    }
  }
  let t = n2[0];
  o2.forEach((op, i) => { t = op === '+' ? t + n2[i + 1] : t - n2[i + 1]; });
  return t;
}

/** Is the row true: "a op b = c", "8 > 5 > 1 > 0", or a lone number? */
function rowTrue(r: CountRow): boolean {
  const p = terms(r);
  if (p.length === 1) return /^\d+$/.test(p[0]);
  if (p.includes('>')) {
    for (let i = 0; i < p.length; i++) {
      if (i % 2 === 1 ? p[i] !== '>' : !/^\d+$/.test(p[i])) return false;
    }
    for (let i = 2; i < p.length; i += 2) if (!(Number(p[i - 2]) > Number(p[i]))) return false;
    return true;
  }
  const eq = p.indexOf('=');
  if (eq < 0 || eq !== p.length - 2 || !/^\d+$/.test(p[p.length - 1])) return false;
  const v = evaluate(p.slice(0, eq));
  return v !== null && v === Number(p[p.length - 1]);
}

/** The number a row ends on (its result), or NaN. */
function resultOf(r: CountRow): number {
  const p = terms(r);
  const last = p[p.length - 1];
  return /^\d+$/.test(last) ? Number(last) : NaN;
}

function sameList(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

function sorted(a: number[]): number[] {
  return [...a].sort((x, y) => x - y);
}

/** Numbers in a piece of text. */
function numbersIn(text: string): number[] {
  return (text.match(/\d+/g) ?? []).map(Number);
}

/** The value a picture key stands for, worked out from the scene's own definition; undefined when unknown. */
function pictureValue(scene: CountScene, key: string): number | undefined {
  const r = scene.range;
  if (r) {
    switch (key) {
      case 'post:from': return r.from;
      case 'post:to': return r.to;
      case 'mark:first': return r.first;
      case 'mark:last': return r.last;
      case 'step': return r.step;
      case 'fence': return 1;
      case 'run': return 5;
      case 'extra': return 1;
      case 'runs': return r.check.kind === 'runs' ? r.check.runs : undefined;
      case 'k': return r.rule.kind === 'multiple' ? r.rule.k : undefined;
    }
  }
  const s = scene.slots;
  if (s) {
    if (key.startsWith('slot:')) return s.slots.find((x) => 'slot:' + x.id === key)?.count;
    if (s.check.kind === 'halve') {
      if (key === 'run:hi') return s.check.largest;
      if (key === 'run:short') return s.check.smallest - 1;
      if (key === 'turns') return 2;
    }
    if (key === 'list:group' && s.check.kind === 'group') return s.check.group.length;
  }
  const p = scene.pages;
  if (p) {
    const m = /^band:([^:]+):(lo|hi|pages|digits)$/.exec(key);
    const b = m ? p.bands.find((x) => x.id === m[1]) : undefined;
    if (b && m) return b[m[2] as 'lo' | 'hi' | 'pages' | 'digits'];
  }
  const h = scene.hunt;
  if (h) {
    const m = /^kept:(units|tens)$/.exec(key);
    if (m) return h.bands.find((b) => b.id === m[1])?.kept.length;
  }
  const g = scene.greatest;
  if (g) {
    const m = /^box:(\d+)$/.exec(key);
    if (m) return g.digits[Number(m[1])];
  }
  const pr = scene.pairs;
  if (pr) {
    if (key === 'dots') return pr.n;
    if (key === 'games') return pr.times > 1 ? pr.times : undefined;
    // A line has two ends: the halving in the check.
    if (key === 'ends') return 2;
    const m = /^fan:(\d+)$/.exec(key);
    if (m) return pr.fans[Number(m[1])];
    if (pr.grow) {
      // The other way round: each dot carries its number; "self" is the new dot itself, one more.
      const d = /^dot:(\d+)$/.exec(key);
      if (d && Number(d[1]) < pr.n) return Number(d[1]) + 1;
      if (key === 'self') return 1;
    }
  }
  return undefined;
}

/** Is the picture part behind this key on the board in this state? */
function partShown(scene: CountScene, key: string, st: ReturnType<typeof countBoardAt>): boolean {
  if (key === 'k' || key === 'turns' || key === 'fence') return true;
  if (key === 'run' || key === 'runs' || key === 'extra') return st.shown.has('runs');
  if (key.startsWith('post:') || key.startsWith('mark:')) return st.shown.has(key);
  if (key === 'step') return st.hops;
  if (key.startsWith('slot:')) return st.counted.has(key.slice(5));
  if (key.startsWith('run:')) return st.shown.has('run');
  if (key.startsWith('list:')) return st.shown.has(key);
  if (key.startsWith('band:')) return st.shown.has('band:' + key.split(':')[1]) || st.shown.has('tower');
  if (key.startsWith('kept:')) return st.shown.has('list:' + key.slice(5));
  if (key.startsWith('box:')) return st.placed.has(Number(key.slice(4)));
  if (key === 'games' || key === 'ends' || key === 'self') return true;
  if (key === 'dots' || key.startsWith('fan:') || key.startsWith('dot:')) return st.shown.has(key);
  return false;
}

/** Tokens left of "=" that may be found rather than copied (the multiplier in "6 × 16 = 96", a rival). */
function exempt(r: CountRow, tokenId: string): boolean {
  if ((r.kind === 'last' || r.kind === 'first' || r.kind === 'small') && tokenId === 'b') return true;
  if (r.kind === 'rival' && tokenId === 'b') return true;
  return false;
}

function check(scene: CountScene, bad: Bad): void {
  if (scene.board !== 'counting') bad('not a counting scene');
  const defs = [scene.range, scene.slots, scene.pages, scene.hunt, scene.greatest, scene.pairs].filter(Boolean);
  if (defs.length !== 1) bad('a scene draws exactly one picture');
  const shapeDef = { range: scene.range, slots: scene.slots, pages: scene.pages, hunt: scene.hunt, greatest: scene.greatest, pairs: scene.pairs }[scene.shape];
  if (!shapeDef) { bad('the picture does not match the shape'); return; }

  const rowById = new Map<string, CountRow>();
  for (const r of scene.rows) {
    if (rowById.has(r.id)) bad(`row ${r.id} is defined twice`);
    rowById.set(r.id, r);
    if (r.text !== r.tokens.map((t) => t.text).join(' ')) bad(`row ${r.id}: text does not match its tokens`);
    if (new Set(r.tokens.map((t) => t.id)).size !== r.tokens.length) bad(`row ${r.id}: token ids repeat`);
    // G4: true arithmetic.
    if (!rowTrue(r)) bad(`row ${r.id} is not true: ${r.text}`);
  }

  // ── Walk the frames ──
  const cursors = cursorsOf(scene);
  if (cursors.length === 0) { bad('no frames'); return; }
  const written = new Map<string, number>();
  let asks = 0;
  const allowed = allowedNumbers(scene);
  let index = 0;
  const listKeys = listKeysOf(scene);
  const chipKeys = chipKeysOf(scene);
  const slotIds = new Set(scene.slots?.slots.map((s) => s.id) ?? []);
  let rings = 0;
  for (const c of cursors) {
    const f: CountFrame = scene.lines[c.line].frames[c.frame];
    const after = countBoardAt(scene, c);
    const where = `line ${c.line} frame ${c.frame}`;
    // G5: words.
    if (!f.say || !f.say.trim()) bad(`${where}: nothing is said`);
    if (FORBIDDEN.test(f.say)) bad(`${where}: an unkind word`);
    if (SYMBOLS.test(f.say)) bad(`${where}: a symbol in the spoken line`);
    for (const n of numbersIn(f.say)) if (!allowed.has(n)) bad(`${where}: ${n} is said but is not on the board or in the question`);
    // G6: turns.
    if (f.ask) {
      asks++;
      if (index === 0) bad('the first frame cannot be a turn');
      const a = f.ask;
      if (a.choices.length < 2 || a.choices.length > 4) bad(`${where}: two to four choices`);
      if (new Set(a.choices).size !== a.choices.length) bad(`${where}: choices repeat`);
      if (!Number.isInteger(a.answer) || a.answer < 0 || a.answer >= a.choices.length) bad(`${where}: no right choice`);
      if (!a.ifNot || FORBIDDEN.test(a.ifNot) || FORBIDDEN.test(a.prompt)) bad(`${where}: the reply must be kind`);
      for (const n of numbersIn(a.ifNot + ' ' + a.prompt)) if (!allowed.has(n)) bad(`${where}: ${n} in the turn is not on the board or in the question`);
      for (const k of Object.keys(a.lopsided ?? {})) {
        const i = Number(k);
        if (i === a.answer || i < 0 || i >= a.choices.length) bad(`${where}: a drawn miss on the right choice`);
      }
    }
    // G7: new things, ids.
    const fresh = (f.show?.length ?? 0) + (f.rows?.length ?? 0) + (f.drop?.length ?? 0) + (f.count?.length ?? 0) + (f.strike?.length ?? 0) + (f.place?.length ?? 0);
    if (fresh > MAX_NEW) bad(`${where}: ${fresh} new things at once`);
    for (const k of f.show ?? []) if (!validPart(scene, k, listKeys)) bad(`${where}: unknown picture part ${k}`);
    for (const b of [...(f.drop ?? []), ...(f.count ?? [])]) if (!slotIds.has(b)) bad(`${where}: unknown box ${b}`);
    if (f.example && !slotIds.has(f.example.slot)) bad(`${where}: unknown box ${f.example.slot}`);
    for (const k of [...(f.strike ?? []), ...(f.tally ?? [])]) if (!chipKeys.has(k)) bad(`${where}: unknown chip ${k}`);
    for (const k of f.light ?? []) {
      const t = parseTokenKey(k);
      if (t ? !rowById.get(t.row)?.tokens.some((x) => x.id === t.token) : pictureValue(scene, k) === undefined) bad(`${where}: unknown light ${k}`);
    }
    for (const id of f.rows ?? []) {
      if (!rowById.has(id)) bad(`${where}: unknown row ${id}`);
      if (written.has(id)) bad(`row ${id} is written twice`);
      written.set(id, index);
    }
    if (f.ringRow) {
      rings++;
      if (!after.rows.has(f.ringRow)) bad(`${where}: ring on a row not written`);
    }
    if (f.tick && !after.rows.has(f.tick) && !(listKeys.has(f.tick) && after.shown.has(f.tick))) bad(`${where}: tick on something not on the board`);
    // G4: provenance.
    for (const id of f.rows ?? []) {
      const r = rowById.get(id);
      if (!r) continue;
      const eq = r.tokens.findIndex((t) => t.text === '=' || t.text === '>');
      r.tokens.forEach((t, ti) => {
        if (t.role !== 'num') return;
        const key = `r:${id}:${t.id}`;
        const sources = f.from?.[key];
        const operand = r.kind === 'number' || r.kind === 'order' ? true : eq >= 0 && ti < eq;
        const rivalRight = r.kind === 'rival' && ti > eq;
        if (!sources || sources.length === 0) {
          if ((operand || rivalRight) && !exempt(r, t.id)) bad(`row ${id}: ${t.text} does not say where it came from`);
          return;
        }
        if (r.kind === 'number') {
          // The number is its boxes' digits, left to right.
          const digits = sources.map((s) => pictureValue(scene, s));
          if (digits.some((d) => d === undefined) || digits.join('') !== t.text) bad(`row ${id}: the number is not its boxes' digits`);
          for (const s of sources) if (!partShown(scene, s, after)) bad(`row ${id}: ${s} is not on the board yet`);
          return;
        }
        for (const s of sources) {
          const tk = parseTokenKey(s);
          if (tk) {
            const src = rowById.get(tk.row)?.tokens.find((x) => x.id === tk.token);
            const at = written.get(tk.row);
            if (!src) { bad(`row ${id}: source ${s} does not exist`); continue; }
            if (at === undefined || at > index) bad(`row ${id}: source ${s} is not written yet`);
            if (tk.row === id) bad(`row ${id}: a number comes from its own row`);
            if (src.text !== t.text) bad(`row ${id}: ${t.text} comes from ${s}, which is ${src.text}`);
          } else {
            const v = pictureValue(scene, s);
            if (v === undefined) { bad(`row ${id}: unknown source ${s}`); continue; }
            if (String(v) !== t.text) bad(`row ${id}: ${t.text} comes from ${s}, which is ${v}`);
            if (!partShown(scene, s, after)) bad(`row ${id}: ${s} is not on the board yet`);
          }
        }
      });
    }
    for (const key of Object.keys(f.from ?? {})) {
      const t = parseTokenKey(key);
      if (!t || !(f.rows ?? []).includes(t.row)) bad(`${where}: a source for ${key}, which is not written now`);
    }
    index++;
  }
  if (asks > 2) bad('more than two turns');
  for (const r of scene.rows) if (!written.has(r.id)) bad(`row ${r.id} is never written`);
  if (rings !== 1) bad('exactly one ringed row');

  // G3: the ring.
  const ringed = scene.lines.flatMap((l) => l.frames).find((f) => f.ringRow)?.ringRow;
  const ringRow = ringed ? rowById.get(ringed) : undefined;
  if (!ringRow || resultOf(ringRow) !== scene.answer) bad('the ringed value is not the answer');
  // G7: ends on a visual check.
  const lastLine = scene.lines[scene.lines.length - 1];
  if (!lastLine || lastLine.kind !== 'check' || !lastLine.frames[lastLine.frames.length - 1].tick) bad('the scene must end on a ticked check');
  const end = countBoardAt(scene, cursors[cursors.length - 1]);
  if (end.card) bad('the fence-post card is still up at the end');

  if (scene.range) rangeChecks(scene, scene.range, rowById, bad);
  if (scene.slots) slotsChecks(scene, scene.slots, rowById, bad);
  if (scene.pages) pagesChecks(scene, rowById, bad);
  if (scene.hunt) huntChecks(scene, rowById, bad);
  if (scene.greatest) greatestChecks(scene, rowById, bad);
  if (scene.pairs) pairsChecks(scene, scene.pairs, rowById, bad);
  if (scene.shape !== 'greatest' && scene.handBack) bad('only the greatest-number scene hands back');
}

function listKeysOf(scene: CountScene): Set<string> {
  const out = new Set<string>();
  if (scene.range?.check.kind === 'list') out.add('list:terms');
  if (scene.slots?.check.kind === 'group') out.add('list:group');
  if (scene.slots?.check.kind === 'list') out.add('list:all');
  if (scene.hunt) { out.add('list:units'); out.add('list:tens'); }
  return out;
}

function chipKeysOf(scene: CountScene): Set<string> {
  const out = new Set<string>();
  const r = scene.range?.check;
  if (r?.kind === 'list') r.terms.forEach((t) => out.add(`chip:terms:${t}`));
  const s = scene.slots?.check;
  if (s?.kind === 'group') s.group.forEach((t) => out.add(`chip:group:${t}`));
  if (s?.kind === 'list') s.numbers.forEach((t) => out.add(`chip:all:${t}`));
  scene.hunt?.bands.forEach((b) => b.chips.forEach((t) => out.add(`chip:${b.id}:${t}`)));
  return out;
}

function validPart(scene: CountScene, k: string, lists: Set<string>): boolean {
  if (lists.has(k)) return true;
  switch (scene.shape) {
    case 'range': return ['strip', 'post:from', 'post:to', 'mark:first', 'mark:last', 'step', 'runs'].includes(k) && (k !== 'runs' || scene.range?.check.kind === 'runs');
    case 'slots': return k === 'boxes' || (k === 'pool' && !!scene.slots?.pool) || (k === 'run' && scene.slots?.check.kind === 'halve');
    case 'pages': return k === 'tower' || (k.startsWith('band:') && !!scene.pages?.bands.some((b) => 'band:' + b.id === k));
    case 'hunt': return false;
    case 'greatest': return k === 'pool' || k === 'boxes';
    case 'pairs': {
      if (k === 'dots') return !scene.pairs?.grow;
      const d = /^dot:(\d+)$/.exec(k);
      if (d) return !!scene.pairs?.grow && Number(d[1]) < scene.pairs.n;
      const m = /^fan:(\d+)$/.exec(k);
      return !!m && !!scene.pairs && Number(m[1]) < scene.pairs.fans.length;
    }
  }
}

/** Every number a spoken line may name: those on the board, in the question, or in a choice. */
function allowedNumbers(scene: CountScene): Set<number> {
  const out = new Set<number>();
  const add = (text: string) => numbersIn(text).forEach((n) => out.add(n));
  add(scene.title);
  add(JSON.stringify([scene.range ?? null, scene.slots ?? null, scene.pages ?? null, scene.hunt ?? null, scene.greatest ?? null, scene.pairs ?? null]));
  for (const r of scene.rows) add(r.text);
  for (const l of scene.lines) for (const f of l.frames) if (f.ask) add(f.ask.choices.join(' '));
  return out;
}

function rowText(rows: Map<string, CountRow>, id: string): string | undefined {
  return rows.get(id)?.text;
}

function askAnswer(scene: CountScene, line: string, i = 0): string | undefined {
  const asks = scene.lines.filter((l) => l.kind === line).flatMap((l) => l.frames).filter((f) => f.ask);
  const a = asks[i]?.ask;
  return a ? a.choices[a.answer] : undefined;
}

function rangeChecks(scene: CountScene, r: RangeDef, rows: Map<string, CountRow>, bad: Bad): void {
  // G1: walk the range.
  const termsWalked = rangeTerms(r.from, r.to, r.inclusive, r.rule);
  if (termsWalked.length === 0) { bad('no term in the range'); return; }
  if (r.count !== termsWalked.length || scene.answer !== termsWalked.length) bad(`G1: the walk finds ${termsWalked.length}, the scene says ${r.count}`);
  // R1: first and last fit and lie inside.
  const inside = (n: number) => (r.inclusive ? n >= r.from && n <= r.to : n > r.from && n < r.to);
  if (!fits(r.first, r.rule) || !inside(r.first)) bad('R1: the first term does not fit or is outside');
  if (!fits(r.last, r.rule) || !inside(r.last)) bad('R1: the last term does not fit or is outside');
  // R2: nothing that fits before the first or after the last.
  for (let n = r.from; n < r.first; n++) if (inside(n) && fits(n, r.rule)) { bad(`R2: ${n} fits before the first`); break; }
  for (let n = r.last + 1; n <= r.to; n++) if (inside(n) && fits(n, r.rule)) { bad(`R2: ${n} fits after the last`); break; }
  // R3: the step and the jumps.
  const step = r.rule.kind === 'multiple' ? r.rule.k : 2;
  if (r.step !== step) bad('R3: the step is not 2 or k');
  if (r.gap !== r.last - r.first || r.gap % r.step !== 0 || r.jumps !== r.gap / r.step) bad('R3: the jumps are not (last − first) ÷ step');
  // R4, G2.
  if (r.count !== r.jumps + 1) bad('R4: the count is not jumps + 1');
  // R5: the words of the first frame and the posts.
  const setup = scene.lines[0]?.frames[0]?.say ?? '';
  if (r.inclusive !== /both ends count/i.test(setup)) bad('R5: the first frame does not say both ends count');
  if (!r.inclusive !== /are not counted/i.test(setup)) bad('R5: the first frame does not say the ends are not counted');
  if ((r.wording === 'between') === r.inclusive) bad('R5: "between" must leave the ends out');
  // R6.
  if (r.drawn !== (r.jumps <= MAX_DRAWN ? 'all' : 'short')) bad('R6: the jumps drawn');
  // R7: the tiny strip.
  if (r.fence.length !== 3 || r.fence[1] - r.fence[0] !== r.step || r.fence[2] - r.fence[1] !== r.step || !r.fence.every((x) => fits(x, r.rule))) bad('R7: the fence-post strip is not true');
  // Rows.
  const expect = (id: string, text: string, rule: string) => { if (rowText(rows, id) !== text) bad(`${rule}: row ${id} should read ${text}`); };
  expect('gap', `${r.last} − ${r.first} = ${r.gap}`, 'R3');
  expect('jumps', `${r.gap} ÷ ${r.step} = ${r.jumps}`, 'R3');
  expect('count', `${r.jumps} + 1 = ${r.count}`, 'R4');
  if (r.rule.kind === 'multiple') {
    const k = r.rule.k;
    if (r.n !== r.first / k || r.m !== r.last / k) bad('R8: first and last are not k × n and k × m');
    expect('last', `${k} × ${r.last / k} = ${r.last}`, 'R8');
    expect('first', `${k} × ${r.first / k} = ${r.first}`, 'R8');
    if (askAnswer(scene, 'ends') !== String(r.last)) bad('G6: the last-multiple turn must have the last multiple as its right choice');
  } else if (askAnswer(scene, 'ends') !== String(r.first)) bad('G6: the first-term turn must have the first term as its right choice');
  if (askAnswer(scene, 'fence') !== String(r.count)) bad('G6: the fence-post turn must have the count as its right choice');
  // R8: the check.
  const c = r.check;
  if (c.kind === 'runs') {
    if (r.rule.kind === 'multiple' || !r.inclusive) bad('R8: runs of ten are for odd and even from … to');
    if ((r.to - r.from) % 10 !== 0 || c.runs !== (r.to - r.from) / 10) bad('R8: the runs of ten do not fill the range');
    for (let i = 0; i < c.runs; i++) {
      let inRun = 0;
      for (let n = r.from + 10 * i; n < r.from + 10 * (i + 1); n++) if (fits(n, r.rule)) inRun++;
      if (inRun !== 5) { bad('R8: a run of ten does not hold five'); break; }
    }
    if (c.extra !== (fits(r.to, r.rule) ? 1 : 0)) bad('R8: the top bound is counted wrongly in the runs');
    if (c.runs * 5 + c.extra !== r.count) bad('R8: the runs do not give the count');
    expect('runs', c.extra ? `${c.runs} × 5 + 1 = ${r.count}` : `${c.runs} × 5 = ${r.count}`, 'R8');
  } else if (c.kind === 'less') {
    if (r.rule.kind !== 'multiple') { bad('R8: the times table is for multiples'); return; }
    const k = r.rule.k;
    if (c.m !== r.last / k || c.t !== r.first / k - 1 || c.m - c.t !== r.count) bad('R8: the times-table count is not true');
    if (k * c.t >= r.from && r.inclusive) bad('R8: a multiple called too small is inside');
    expect('small', `${k} × ${c.t} = ${k * c.t}`, 'R8');
    expect('less', `${c.m} − ${c.t} = ${r.count}`, 'R8');
  } else if (c.kind === 'span') {
    if (r.rule.kind !== 'multiple') { bad('R8: the times table is for multiples'); return; }
    const k = r.rule.k;
    if (c.n !== r.first / k || c.m !== r.last / k || c.m - c.n + 1 !== r.count) bad('R8: the times-table count is not true');
    expect('span', `${c.m} − ${c.n} + 1 = ${r.count}`, 'R8');
  } else {
    if (c.terms.length > MAX_LIST || !sameList(c.terms, termsWalked)) bad('R8: the list is not every term');
  }
}

/** The rules a slot scene's numbers must satisfy, read off its definition. */
function rulesOf(s: SlotsDef): SlotRules {
  return { length: s.length, repeat: s.repeat, pool: s.pool, parity: s.parity, below: s.below, perPlace: s.perPlace };
}

function choiceDigits(c: SlotDef['choices']): number[] | null {
  if (c.kind === 'digits') return c.digits;
  if (c.kind === 'range') return Array.from({ length: c.hi - c.lo + 1 }, (_, i) => c.lo + i);
  return null;
}

function slotsChecks(scene: CountScene, s: SlotsDef, rows: Map<string, CountRow>, bad: Bad): void {
  const rules = rulesOf(s);
  const numbers = numbersFor(rules);
  if (!numbers) { bad('G1: too many to walk'); return; }
  // G1, S6, G2.
  const product = s.slots.reduce((t, x) => t * x.count, 1);
  if (numbers.length !== s.product || product !== s.product || scene.answer !== numbers.length) bad(`G1: the walk finds ${numbers.length}, the boxes give ${product}`);
  if (s.slots.length !== s.length) bad('one box per place');
  s.slots.forEach((x, i) => { if (x.place !== s.length - 1 - i) bad('boxes go highest place first'); });
  // S1: counts match the drawn lists.
  for (const x of s.slots) {
    const c = x.choices;
    const size = c.kind === 'digits' ? c.digits.length : c.kind === 'range' ? c.hi - c.lo + 1 : c.n;
    if (size !== x.count) bad(`S1: box ${x.id} has ${x.count} but shows ${size}`);
    if (c.kind === 'digits' && (c.digits.length > 5 || new Set(c.digits).size !== c.digits.length)) bad(`S1: box ${x.id} chips`);
  }
  // S2: the leading box never offers 0.
  const lead = s.slots[0];
  const leadDigits = choiceDigits(lead.choices);
  if (leadDigits && leadDigits.includes(0)) bad('S2: the first box offers 0');
  // S5: boxes with a rule first (fewest choices, then left to right).
  const order = [...s.slots].sort((a, b) => a.order - b.order);
  if (!sameList(order.map((x) => x.order), order.map((_, i) => i))) bad('S5: the fill order is not 0, 1, 2 …');
  const ruled = (x: SlotDef) => x.rule !== 'free' && x.rule !== 'left';
  const firstPlain = order.findIndex((x) => !ruled(x));
  if (firstPlain >= 0 && order.slice(firstPlain).some(ruled)) bad('S5: a box with a rule comes after a free one');
  if (s.repeat) {
    // S3: each list is exactly the digits its place allows.
    for (const x of s.slots) {
      const allowed: number[] = [];
      for (let d = 0; d <= 9; d++) {
        if (x.place === s.length - 1 && d === 0) continue;
        const par = s.perPlace?.[x.place] ?? (x.place === 0 ? s.parity : undefined);
        if (par && (par === 'odd') !== (d % 2 === 1)) continue;
        allowed.push(d);
      }
      const shown = choiceDigits(x.choices);
      if (!shown || !sameList(sorted(shown), allowed)) bad(`S3: box ${x.id} shows the wrong digits`);
    }
    const rs = order.filter(ruled);
    for (let i = 1; i < rs.length; i++) if (rs[i - 1].count > rs[i].count || (rs[i - 1].count === rs[i].count && rs[i - 1].place < rs[i].place)) bad('S5: boxes with a rule go fewest choices first, then left to right');
    if (order.filter((x) => !ruled(x)).some((x, i, all) => i > 0 && all[i - 1].place < x.place)) bad('S5: free boxes go left to right');
  } else {
    if (!s.pool) { bad('S4: digits used once need a pool'); return; }
    // S4: the product rule on every path, in the scene's order.
    const boxOrder = order.map((x) => s.length - 1 - x.place);
    const counts = s.slots.map((x) => x.count);
    if (!productRuleHolds(rules, boxOrder, counts)) bad('S4: a box count depends on what went before');
    // The example path is honest: the first box's choices and the second box's after the example.
    const valid = arrangements(s.pool, s.length).filter((a) => satisfies(a, rules));
    const opts = (box: number, fixed: Array<[number, number]>) =>
      Array.from(new Set(valid.filter((a) => fixed.every(([b, d]) => a[b] === d)).map((a) => a[box]))).sort((x, y) => x - y);
    const [a, b] = order;
    const ex = s.example?.[a.id];
    const aDigits = choiceDigits(a.choices);
    if (!aDigits || !sameList(sorted(aDigits), opts(s.length - 1 - a.place, []))) bad('S4: the first box shows the wrong digits');
    if (ex === undefined || !aDigits?.includes(ex)) bad('S4: the example digit cannot go in the first box');
    else if (b) {
      const bDigits = choiceDigits(b.choices);
      if (!bDigits || !sameList(sorted(bDigits), opts(s.length - 1 - b.place, [[s.length - 1 - a.place, ex]]))) bad('S4: the second box does not show what is left on the example path');
    }
  }
  // Rows: the product, in place order.
  expectRow(rows, 'product', `${s.slots.map((x) => x.count).join(' × ')} = ${s.product}`, 'S6', bad);
  // S7 and the other checks.
  const c = s.check;
  if (c.kind === 'halve') {
    if (!s.repeat || s.perPlace) bad('the whole run is for n-digit numbers');
    const all = (numbersFor({ length: s.length, repeat: true }) ?? []).length;
    if (c.smallest !== 10 ** (s.length - 1) || c.largest !== 10 ** s.length - 1 || c.all !== all) bad('the whole run is not every n-digit number');
    if (c.half !== !!s.parity) bad('halve only for odd or even');
    if ((c.half ? c.all / 2 : c.all) !== numbers.length) bad('the whole run does not give the count');
    expectRow(rows, 'whole', `${c.largest} − ${c.smallest - 1} = ${c.all}`, 'check', bad);
    if (c.half) expectRow(rows, 'half', `${c.all} ÷ 2 = ${numbers.length}`, 'check', bad);
  } else if (c.kind === 'group') {
    const leads = new Map<number, number[]>();
    for (const n of numbers) {
      const d = Number(String(n)[0]);
      leads.set(d, [...(leads.get(d) ?? []), n]);
    }
    if (!sameList(c.group, leads.get(c.lead) ?? [])) bad('S7: the group is not every number with that first digit');
    if (Array.from(leads.values()).some((g) => g.length !== c.group.length)) bad('S7: the groups are not the same size');
    if (c.groups !== leads.size || c.group.length * c.groups !== numbers.length) bad('S7: the groups do not give the count');
    if (lead.count !== leads.size) bad('S7: the number of groups is not the first box');
    expectRow(rows, 'groups', `${c.group.length} × ${c.groups} = ${numbers.length}`, 'S7', bad);
  } else {
    if (c.numbers.length > MAX_LIST || !sameList(c.numbers, numbers)) bad('S7: the list is not every number');
  }
}

function expectRow(rows: Map<string, CountRow>, id: string, text: string, rule: string, bad: Bad): void {
  if (rows.get(id)?.text !== text) bad(`${rule}: row ${id} should read ${text}`);
}

function pagesChecks(scene: CountScene, rows: Map<string, CountRow>, bad: Bad): void {
  const p = scene.pages!;
  const P = p.pages;
  // P1: the bands cut at 9 and 99 and cover 1 to P once.
  const want: Array<[number, number, number]> = [[1, Math.min(9, P), 1]];
  if (P >= 10) want.push([10, Math.min(99, P), 2]);
  if (P >= 100) want.push([100, P, 3]);
  if (p.bands.length !== want.length) bad('P1: the bands are not 1–9, 10–99, 100–P');
  let covered = 0;
  p.bands.forEach((b, i) => {
    const w = want[i];
    if (!w || b.lo !== w[0] || b.hi !== w[1] || b.digits !== w[2]) bad(`P1: band ${b.id} is not ${w?.join('–')}`);
    if (i > 0 && b.lo !== p.bands[i - 1].hi + 1) bad('P1: a gap or overlap between bands');
    // P2: every page in the band has its number of digits.
    if (String(b.lo).length !== b.digits || String(b.hi).length !== b.digits) bad(`P2: band ${b.id} holds pages of another length`);
    if (b.sample < b.lo || b.sample > b.hi || String(b.sample).length !== b.digits) bad(`P2: band ${b.id}'s sample page is not in it`);
    // P3.
    if (b.pages !== b.hi - b.lo + 1 || b.total !== b.pages * b.digits) bad(`P3: band ${b.id} total`);
    covered += b.pages;
  });
  if (covered !== P) bad('P1: the bands do not add up to the pages');
  const total = p.bands.reduce((t, b) => t + b.total, 0);
  const walked = pageDigits(P);
  if (total !== p.total || p.total !== walked || scene.answer !== walked) bad(`G1: the walk finds ${walked} digits, the scene says ${p.total}`);
  const [b1, b2, b3] = p.bands;
  expectRow(rows, 'b1', `${b1.pages} × 1 = ${b1.total}`, 'P3', bad);
  if (b2) {
    expectRow(rows, 'p2', `${b2.hi} − ${b1.hi} = ${b2.pages}`, 'P3', bad);
    expectRow(rows, 'b2', `${b2.pages} × 2 = ${b2.total}`, 'P3', bad);
  }
  if (b3) {
    expectRow(rows, 'p3', `${b3.hi} − ${b2.hi} = ${b3.pages}`, 'P3', bad);
    expectRow(rows, 'b3', `${b3.pages} × 3 = ${b3.total}`, 'P3', bad);
  }
  expectRow(rows, 'sum', `${p.bands.map((b) => b.total).join(' + ')} = ${walked}`, 'G2', bad);
  expectRow(rows, 'pagecheck', `${p.bands.map((b) => b.pages).join(' + ')} = ${P}`, 'P1', bad);
}

function huntChecks(scene: CountScene, rows: Map<string, CountRow>, bad: Bad): void {
  const h = scene.hunt!;
  const units = h.bands.find((b) => b.id === 'units');
  const tens = h.bands.find((b) => b.id === 'tens');
  if (!units || !tens || h.bands.length !== 2) { bad('L1: a units band and a tens band'); return; }
  if (h.hi > 100) bad('L1: only two places are hunted');
  // L1: the candidates.
  const cands: number[] = [];
  for (let n = h.lo; n <= Math.min(h.hi, 99); n++) if (n % 10 === h.digit) cands.push(n);
  if (!sameList(units.chips, cands)) bad('L1: the units chips are not every number ending in the digit');
  const tensPrimes: number[] = [];
  for (let n = 10 * h.digit; n <= 10 * h.digit + 9; n++) if (n >= h.lo && n <= h.hi && isPrime(n)) tensPrimes.push(n);
  if (!sameList(tens.chips, tensPrimes) || !sameList(tens.kept, tensPrimes)) bad('L1: the tens chips are not the primes with the digit in the tens');
  // L2: struck and kept.
  for (const s of units.struck) {
    if (isPrime(s.n)) bad(`L2: ${s.n} is struck but is prime`);
    if (s.factors[0] <= 1 || s.factors[1] <= 1 || s.factors[0] * s.factors[1] !== s.n) bad(`L2: ${s.n}'s note is not two factors`);
  }
  for (const k of [...units.kept, ...tens.kept]) if (!isPrime(k)) bad(`L2: ${k} is kept but is not prime`);
  if (!sameList(sorted([...units.kept, ...units.struck.map((s) => s.n)]), units.chips)) bad('L2: every units chip is kept or struck');
  // L3.
  const walked = digitInPrimes(h.digit, h.lo, h.hi);
  if (units.kept.length + tens.kept.length !== walked || h.total !== walked || scene.answer !== walked) bad(`L3: the walk finds ${walked}, the scene says ${h.total}`);
  expectRow(rows, 'hunt', `${units.kept.length} + ${tens.kept.length} = ${walked}`, 'L3', bad);
  const strikes = scene.lines.flatMap((l) => l.frames).flatMap((f) => f.strike ?? []);
  if (!sameList(sorted(strikes.map((k) => Number(k.split(':')[2]))), sorted(units.struck.map((s) => s.n)))) bad('L2: the chips struck are not the ones that are not prime');
}

function greatestChecks(scene: CountScene, rows: Map<string, CountRow>, bad: Bad): void {
  const g = scene.greatest!;
  const L = g.pool.length;
  // E1: each pool digit once, no leading 0, the rule.
  if (!sameList(sorted(g.digits), sorted(g.pool))) bad('E1: the number does not use each digit once');
  if (g.digits[0] === 0) bad('E1: 0 leads');
  if (!satisfies(g.digits, { length: L, repeat: false, pool: g.pool, parity: g.rule })) bad('E1: the number breaks its rule');
  if (Number(g.digits.join('')) !== g.number || scene.answer !== g.number) bad('E1: the number is not its digits');
  // E2: the greatest of every arrangement.
  let best = -1;
  for (const a of arrangements(g.pool, L)) if (satisfies(a, { length: L, repeat: false, pool: g.pool, parity: g.rule })) best = Math.max(best, Number(a.join('')));
  if (best !== g.number) bad(`E2: the greatest is ${best}, not ${g.number}`);
  if (g.rival !== undefined) {
    const rd = String(g.rival).split('').map(Number);
    if (!sameList(sorted(rd), sorted(g.pool)) || !satisfies(rd, { length: L, repeat: false, pool: g.pool, parity: g.rule }) || !(g.rival < g.number)) bad('E2: the rival is not a smaller arrangement');
    expectRow(rows, 'rival', `${g.number} > ${g.rival}`, 'E2', bad);
  } else expectRow(rows, 'order', g.digits.join(' > '), 'E2', bad);
  if (g.rule && g.fillOrder[0] !== L - 1) bad('E1: for odd or even the units box goes first');
  const placed = new Map<number, number>();
  for (const f of scene.lines.flatMap((l) => l.frames)) for (const p of f.place ?? []) {
    if (placed.has(p.box)) bad(`E1: box ${p.box} is filled twice`);
    placed.set(p.box, p.digit);
  }
  if (placed.size !== L || g.digits.some((d, i) => placed.get(i) !== d)) bad('E1: the boxes do not hold the number');
  if (!scene.handBack) bad('G3: the greatest-number scene hands back to the lesson');
  expectRow(rows, 'number', String(g.number), 'G3', bad);
}

/** Most dots on the ring. */
const MAX_DOTS = 10;

function pairsChecks(scene: CountScene, p: PairsDef, rows: Map<string, CountRow>, bad: Bad): void {
  if (p.grow) { growChecks(scene, p, rows, bad); return; }
  const n = p.n;
  // H1: the group and its names.
  if (!Number.isInteger(n) || n < 4 || n > MAX_DOTS) { bad('H1: a group of 4 to 10 dots'); return; }
  if (p.names && (p.names.length !== n || new Set(p.names).size !== n || p.names.some((x) => !/^[A-Z]$/.test(x)))) bad('H1: one letter for each dot');
  // H2: each dot's new lines are the dots after it: n − 1, n − 2, …, 1.
  if (!sameList(p.fans, Array.from({ length: n - 1 }, (_, i) => n - 1 - i))) bad('H2: the new lines are not n − 1 down to 1');
  // G1: walk every pair.
  let walked = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) walked++;
  const fanSum = p.fans.reduce((t, x) => t + x, 0);
  if (p.pairs !== walked || fanSum !== walked) bad(`G1: the walk finds ${walked} pairs, the scene says ${p.pairs}`);
  // H3: games a pair.
  if (p.times !== 1 && p.times !== 2) bad('H3: one or two games a pair');
  if ((p.times === 2) !== !!p.game) bad('H3: games are named only when a pair plays more than once');
  if (p.total !== walked * p.times || scene.answer !== p.total) bad('G1: the total is not the pairs times the games');
  // H4: the rows.
  expectRow(rows, 'sum', `${p.fans.join(' + ')} = ${walked}`, 'G2', bad);
  if (p.times === 2) {
    const text = p.timesOrder === 'times-first' ? `${p.times} × ${walked} = ${p.total}` : `${walked} × ${p.times} = ${p.total}`;
    expectRow(rows, 'games', text, 'H3', bad);
  } else if (rows.has('games')) bad('H3: a games row with one game a pair');
  if (p.check === 'one') expectRow(rows, 'both', `${n} × ${n - 1} ÷ 2 = ${walked}`, 'H4', bad);
  else {
    expectRow(rows, 'both', `${n} × ${n - 1} = ${n * (n - 1)}`, 'H4', bad);
    expectRow(rows, 'halve', `${n * (n - 1)} ÷ 2 = ${walked}`, 'H4', bad);
  }
  // H5: every dot's lines are drawn in order, all before they are added; the turn asks for the second dot's.
  const order: string[] = [];
  let sumAt = -1;
  let idx = 0;
  for (const l of scene.lines) for (const f of l.frames) {
    for (const k of f.show ?? []) if (k.startsWith('fan:')) order.push(k);
    if ((f.rows ?? []).includes('sum')) sumAt = idx;
    if ((f.rows ?? []).includes('sum') && order.length !== p.fans.length) bad('H5: lines are added before every dot has drawn its own');
    idx++;
  }
  if (!sameList(order.map((k) => Number(k.slice(4))), p.fans.map((_, i) => i))) bad('H5: the dots do not draw their lines once each, in order');
  if (sumAt < 0) bad('H5: the new lines are never added');
  if (askAnswer(scene, 'fan') !== String(p.fans[1])) bad('H5: the turn must have the second dot\'s new lines as its right choice');
}

/**
 * Pairs the other way round (round 43): the lines are told, the dots asked.
 *   H1 4 to 10 unnamed dots, one line a pair
 *   H2 dot j + 1 brings j new lines (to every dot before it): 1, 2, …, n − 1
 *   G1 a walk over every pair finds the lines told; the answer is the dots
 *   H4 the rows: the running total (or the one sum and "last + 1"), then the quick rule
 *   H5 the dots arrive in order, each with its own lines, all before the count is ringed
 */
function growChecks(scene: CountScene, p: PairsDef, rows: Map<string, CountRow>, bad: Bad): void {
  const n = p.n;
  if (!Number.isInteger(n) || n < 4 || n > MAX_DOTS) { bad('H1: a group of 4 to 10 dots'); return; }
  if (p.names || p.times !== 1 || p.game) bad('H1: the other way round has unnamed dots and one line a pair');
  if (!sameList(p.fans, Array.from({ length: n - 1 }, (_, i) => i + 1))) bad('H2: the new lines are not 1 up to n − 1');
  let walked = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) walked++;
  if (p.pairs !== walked || p.total !== walked || p.fans.reduce((t, x) => t + x, 0) !== walked) bad(`G1: the walk finds ${walked} pairs, the scene says ${p.pairs}`);
  if (scene.answer !== n) bad('G1: the answer is not the number of dots');
  if (p.grow === 'run') {
    let so = 1;
    for (let j = 2; j < n; j++) {
      expectRow(rows, `g${j}`, `${so} + ${j} = ${so + j}`, 'H4', bad);
      so += j;
    }
    if (so !== walked) bad('H4: the running total does not reach the lines told');
    expectRow(rows, 'dots', String(n), 'H4', bad);
  } else {
    expectRow(rows, 'sum', `${p.fans.join(' + ')} = ${walked}`, 'H4', bad);
    expectRow(rows, 'plus1', `${n - 1} + 1 = ${n}`, 'H4', bad);
  }
  if (p.check === 'one') expectRow(rows, 'both', `${n} × ${n - 1} ÷ 2 = ${walked}`, 'H4', bad);
  else {
    expectRow(rows, 'both', `${n} × ${n - 1} = ${n * (n - 1)}`, 'H4', bad);
    expectRow(rows, 'halve', `${n * (n - 1)} ÷ 2 = ${walked}`, 'H4', bad);
  }
  // H5: dot j + 1 and its lines together, in order; every one before the ring.
  const dots: number[] = [];
  const fansSeen: number[] = [];
  let ringAt = -1;
  let idx = 0;
  for (const l of scene.lines) for (const f of l.frames) {
    for (const k of f.show ?? []) {
      const d = /^dot:(\d+)$/.exec(k);
      if (d) dots.push(Number(d[1]));
      const m = /^fan:(\d+)$/.exec(k);
      if (m) {
        const i = Number(m[1]);
        // Fan i is dot i + 1's lines: that dot and every dot before it are down already.
        if (!(f.show ?? []).includes(`dot:${i + 1}`) && !dots.includes(i + 1)) bad('H5: lines drawn before their dot');
        fansSeen.push(i);
      }
    }
    if (f.ringRow) {
      ringAt = idx;
      if (fansSeen.length !== p.fans.length) bad('H5: the dots are counted before every dot is down');
    }
    idx++;
  }
  if (!sameList(dots, Array.from({ length: n }, (_, i) => i))) bad('H5: the dots do not arrive once each, in order');
  if (!sameList(fansSeen, p.fans.map((_, i) => i))) bad('H5: the lines are not drawn once each, in order');
  if (ringAt < 0) bad('H5: the dots are never counted');
  if (askAnswer(scene, 'fan') !== String(p.fans[1])) bad("H5: the turn must have the third dot's new lines as its right choice");
}
