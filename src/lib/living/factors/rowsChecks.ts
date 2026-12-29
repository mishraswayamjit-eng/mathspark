/**
 * The truth rules for prime-rows scenes (rowsTypes.ts). Returns a list of problems; an
 * empty list means the scene may be shown. The unit tests run this over every bank
 * question the board can teach, and the registry runs it again before a child sees one.
 *
 *   R1 numbers: two to four different whole numbers; the HCF and LCM are worked out again
 *      here by Euclid (folded over the numbers) and must match the scene's;
 *   R2 lines in order: one number line per number, in order, then the share line, the
 *      answer line (when more than one prime makes the answer), the result, the checks;
 *   R3 columns: one per prime of the numbers, smallest first, as many slots as the most
 *      of that prime in one number, side by side from the left;
 *   R4 tiles: each row's tiles are exactly its number's prime factors (they multiply back
 *      to it), each in its prime's column, filling that column from the left;
 *   R5 snaps: each number line lands exactly its own row's tiles, left to right, after
 *      the number's label is up;
 *   R6 share: one move per column, in order. HCF: exactly the slots every row fills are
 *      picked, in every row (a prime one number lacks stays out). LCM: exactly the tiles
 *      of the first row with the most of that prime;
 *   R7 answer: each factor is a copy of one picked slot (HCF: one tile from every row, the
 *      same slot; LCM: one picked tile), every picked slot used once; the factors multiply
 *      to the value found by Euclid; "HCF = 60" is ringed and its 60 comes from there;
 *   R8 checks: each is a true "a × b = c" that gives its number back from the answer and
 *      exactly the right tiles (HCF: what the number has left over; LCM: what the LCM has
 *      beyond the number), is ticked, and the scene ends on one;
 *   R9 every number comes from something really on the board; every token is shown once;
 *      at most two turns, each with one right choice that is what the board then does;
 *      nothing said uses symbols or words a child must never hear from us.
 */

import { cursorsOf } from '../scene';
import { lineSource, type RowToken } from './types';
import { tileSource, type RowsLine, type RowsScene } from './rowsTypes';
import { rowsBoardAt } from './rowsState';
import { factorise, gcd, isPrime, lcm, product, sameMultiset } from './primes';

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;
/** Spoken lines use words: no maths symbols. */
const SYMBOLS = /[×÷=+−*/<>≠✓]/;
const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export function rowsProblems(scene: RowsScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

function num(t: RowToken | undefined): number {
  return t && /^\d+$/.test(t.text) ? Number(t.text) : NaN;
}

function check(scene: RowsScene, bad: (msg: string) => void): void {
  if (scene.board !== 'factors' || scene.goal !== 'rows') bad('not a prime-rows scene');
  const numbers = scene.numbers;
  const N = numbers.length;
  // ── R1 ──
  if (N < 2 || N > 4 || new Set(numbers).size !== N || !numbers.every((n) => Number.isInteger(n) && n >= 2 && n <= 2000)) {
    bad('the numbers are not two to four different whole numbers from 2 to 2000');
    return;
  }
  const hcf = numbers.reduce((a, b) => gcd(a, b));
  const big = numbers.reduce((a, b) => lcm(a, b));
  if (scene.expect.hcf !== hcf) bad(`the HCF is ${hcf}, not ${scene.expect.hcf}`);
  if (scene.expect.lcm !== big) bad(`the LCM is ${big}, not ${scene.expect.lcm}`);
  const value = scene.want === 'hcf' ? hcf : big;
  if (scene.expect.value !== value) bad('the scene\'s value is not what it finds');
  if (scene.want === 'hcf' && hcf === 1) bad('an HCF of 1 has nothing to share');

  // ── R2 ──
  const kinds = scene.lines.map((l) => l.kind);
  for (let i = 0; i < N; i++) if (kinds[i] !== 'number' || scene.lines[i].of !== i) bad(`line ${i} should break number ${i} into primes`);
  let li = N;
  if (kinds[li] !== 'share') bad(`line ${li} should be the share line`);
  li++;
  const hasProduct = kinds[li] === 'product';
  const productLine = hasProduct ? li : -1;
  if (hasProduct) li++;
  const resultLine = li;
  if (kinds[li] !== 'result') bad('no result line after the share line');
  li++;
  if (li >= kinds.length) bad('no check');
  for (; li < kinds.length; li++) if (kinds[li] !== 'check') bad(`line ${li} should be a check`);

  // ── R3 ──
  const factors = numbers.map((n) => factorise(n));
  const countIn = (i: number, p: number) => factors[i].filter((x) => x === p).length;
  const primes = Array.from(new Set(factors.flat())).sort((a, b) => a - b);
  const cols = scene.columns;
  if (cols.length !== primes.length || cols.some((c, k) => c.prime !== primes[k])) bad('the columns are not the primes of the numbers, smallest first');
  let at = 0;
  for (const c of cols) {
    if (!isPrime(c.prime)) bad(`column ${c.prime} is not a prime`);
    if (c.first !== at) bad(`column ${c.prime} does not start where the last one ends`);
    const most = Math.max(...numbers.map((_, i) => countIn(i, c.prime)));
    if (c.slots !== most) bad(`column ${c.prime} has ${c.slots} slots, not ${most}`);
    at += c.slots;
  }
  const colOf = (slot: number) => cols.find((c) => slot >= c.first && slot < c.first + c.slots);

  // ── R4 ──
  const tiles = new Map(scene.tiles.map((t) => [t.id, t]));
  if (tiles.size !== scene.tiles.length) bad('a tile id is used twice');
  numbers.forEach((n, i) => {
    const mine = scene.tiles.filter((t) => t.of === i);
    if (new Set(mine.map((t) => t.slot)).size !== mine.length) bad(`two tiles of ${n} share a slot`);
    if (!sameMultiset(mine.map((t) => t.value), factors[i]) || product(mine.map((t) => t.value)) !== n) bad(`the tiles of ${n} are not its prime factors`);
    for (const t of mine) {
      const c = colOf(t.slot);
      if (!c || c.prime !== t.value) bad(`tile ${t.id} (${t.value}) is not in its prime's column`);
      else if (t.slot - c.first >= countIn(i, c.prime)) bad(`tile ${t.id} does not fill its column from the left`);
    }
  });
  for (const t of scene.tiles) if (t.of < 0 || t.of >= N) bad(`tile ${t.id} belongs to no number`);

  // ── R6 (what must be picked, worked out here) ──
  const wantPicked = new Set<string>();
  const slotTile = (i: number, slot: number) => scene.tiles.find((t) => t.of === i && t.slot === slot)?.id;
  for (const c of cols) {
    const cs = numbers.map((_, i) => countIn(i, c.prime));
    if (scene.want === 'hcf') {
      const k = Math.min(...cs);
      for (let j = 0; j < k; j++) numbers.forEach((_, i) => { const id = slotTile(i, c.first + j); if (id) wantPicked.add(id); });
    } else {
      const K = Math.max(...cs);
      const r = cs.indexOf(K);
      for (let j = 0; j < K; j++) { const id = slotTile(r, c.first + j); if (id) wantPicked.add(id); }
    }
  }

  // ── Walk the frames ──
  const labels = new Set<number>();
  const snapped = new Set<string>();
  const picked = new Set<string>();
  const notes = new Set<string>();
  const usedNotes = new Set<string>();
  let asks = 0;
  const tokenOf = (l: number, id: string) => scene.lines[l]?.tokens?.find((t) => t.id === id);
  const shownSoFar = new Map<number, Set<string>>();
  const sourceOk = (s: string, l: number): boolean => {
    const t = tileSource(s);
    if (t !== null) return snapped.has(t);
    if (s.startsWith('num:')) return labels.has(Number(s.slice(4)));
    if (s.startsWith('note:')) return notes.has(s.slice(5));
    const ls = lineSource(s);
    if (!ls || ls.line > l) return false;
    return !!shownSoFar.get(ls.line)?.has(ls.id);
  };
  const valueOf = (s: string): number => {
    const t = tileSource(s);
    if (t !== null) return tiles.get(t)?.value ?? NaN;
    if (s.startsWith('num:')) return numbers[Number(s.slice(4))] ?? NaN;
    const ls = lineSource(s);
    return ls ? num(tokenOf(ls.line, ls.id)) : NaN;
  };
  let shareFrame = 0;

  scene.lines.forEach((line: RowsLine, l) => {
    const where = `line ${l} (${line.kind}${line.text ? ': ' + line.text : ''})`;
    if (line.frames.length === 0) bad(`${where}: no frames`);
    const ids = (line.tokens ?? []).map((t) => t.id);
    if (line.tokens) {
      if (line.text !== line.tokens.map((t) => t.text).join(' ')) bad(`${where}: text does not match its tokens`);
      if (new Set(ids).size !== ids.length) bad(`${where}: a token id is used twice`);
      shownSoFar.set(l, new Set());
    } else if (line.kind !== 'number' && line.kind !== 'share') bad(`${where}: a row with no tokens`);
    const shown: string[] = [];

    line.frames.forEach((frame, f) => {
      for (const said of [frame.say, frame.ask?.prompt, frame.ask?.ifNot, ...Object.values(frame.ask?.replies ?? {})]) {
        if (said === undefined) continue;
        if (FORBIDDEN.test(said)) bad(`${where}: a forbidden word in "${said}"`);
        if (SYMBOLS.test(said)) bad(`${where}: a symbol in a spoken line "${said}"`);
      }
      if (!frame.say.trim()) bad(`${where}: frame ${f} says nothing`);

      if (frame.numbers) {
        if (!(l === 0 && f === 0)) bad(`${where}: labels appear somewhere other than the first move`);
        for (const i of frame.numbers) labels.add(i);
        if (labels.size !== N) bad(`${where}: not every number's label appears at the start`);
      }

      // ── R5 ──
      if (frame.snap) {
        if (line.kind !== 'number') bad(`${where}: tiles land outside a number line`);
        const own = scene.tiles.filter((t) => t.of === line.of).sort((a, b) => a.slot - b.slot).map((t) => t.id);
        if (frame.snap.join() !== own.join()) bad(`${where}: does not land exactly its own tiles, left to right`);
        if (!labels.has(line.of ?? -1)) bad(`${where}: tiles land before the number is up`);
        for (const id of frame.snap) {
          if (snapped.has(id)) bad(`${where}: ${id} lands twice`);
          snapped.add(id);
        }
      }

      // ── R6 ──
      if (line.kind === 'share') {
        const c = cols[shareFrame];
        shareFrame++;
        if (!c) bad(`${where}: more share moves than columns`);
        else {
          if (!(frame.lift ?? []).includes('col:' + c.prime)) bad(`${where}: move ${f} is not about the ${c.prime} column`);
          const mustPick = Array.from(wantPicked).filter((id) => tiles.get(id)?.value === c.prime).sort();
          const did = [...(frame.pick ?? [])].sort();
          if (did.join() !== mustPick.join()) bad(`${where}: picks ${did.join(' ') || 'nothing'} in the ${c.prime} column, not ${mustPick.join(' ') || 'nothing'}`);
        }
      } else if (frame.pick) bad(`${where}: picks outside the share line`);
      for (const id of frame.pick ?? []) {
        if (!snapped.has(id)) bad(`${where}: picks ${id} before it lands`);
        if (picked.has(id)) bad(`${where}: picks ${id} twice`);
        picked.add(id);
      }

      for (const note of frame.notes ?? []) {
        if (notes.has(note.id) || usedNotes.has(note.id)) bad(`${where}: note ${note.id} used twice`);
        if (!ids.includes(note.at)) bad(`${where}: note ${note.id} is not over a token of this line`);
        for (const s of note.from) if (tileSource(s) === null || !sourceOk(s, l)) bad(`${where}: note ${note.id} comes from nothing (${s})`);
        const values = note.from.map(valueOf);
        if (note.text !== values.join(' × ')) bad(`${where}: note "${note.text}" is not what it is built from`);
        if (num(tokenOf(l, note.at)) !== product(values)) bad(`${where}: note "${note.text}" is not ${tokenOf(l, note.at)?.text}`);
        notes.add(note.id);
      }

      for (const id of frame.show ?? []) {
        const t = tokenOf(l, id);
        if (!t) { bad(`${where}: shows ${id}, which is not on this line`); continue; }
        shown.push(id);
        const sources = frame.from?.[id] ?? [];
        if (t.role === 'num' && sources.length === 0) bad(`${where}: ${t.text} is written from nothing`);
        for (const s of sources) {
          if (!sourceOk(s, l)) bad(`${where}: ${id} comes from nothing (${s})`);
          if (s.startsWith('note:')) { notes.delete(s.slice(5)); usedNotes.add(s.slice(5)); }
        }
      }
      for (const id of frame.show ?? []) shownSoFar.get(l)?.add(id);
      for (const k of Object.keys(frame.from ?? {})) if (!(frame.show ?? []).includes(k)) bad(`${where}: a source for ${k}, which is not shown now`);
      if (frame.ringRow && line.kind !== 'result') bad(`${where}: rings a line that is not the answer`);
      if (frame.tick && line.kind !== 'check') bad(`${where}: ticks a line that is not a check`);

      for (const s of frame.lift ?? []) {
        const ok = (s.startsWith('col:') && cols.some((c) => 'col:' + c.prime === s))
          || (/^row:\d+$/.test(s) && Number(s.slice(4)) < N)
          || (tileSource(s) !== null && snapped.has(tileSource(s)!))
          || (!!lineSource(s) && sourceOk(s, l));
        if (!ok) bad(`${where}: lights up ${s}, which is not there`);
      }

      if (frame.ask) {
        asks++;
        const ask = frame.ask;
        if (l === 0 && f === 0) bad(`${where}: a turn before anything is on the board`);
        if (ask.answer < 0 || ask.answer >= ask.choices.length) bad(`${where}: ask answer out of range`);
        if (new Set(ask.choices).size !== ask.choices.length || ask.choices.length < 2) bad(`${where}: the choices are not different`);
        for (const c of Object.keys(ask.replies ?? {}).map(Number)) if (c === ask.answer || c >= ask.choices.length) bad(`${where}: a reply for the choice that works`);
        if (line.kind === 'share') {
          // The right choice is how many of that prime the move then picks in one row.
          const c = cols[shareFrame - 1];
          if (c) {
            const k = (frame.pick ?? []).filter((id) => tiles.get(id)?.of === tiles.get((frame.pick ?? [])[0] ?? '')?.of).length;
            const right = `${WORD[k] ?? k} ${k === 1 ? c.prime : c.prime + 's'}`;
            if (ask.choices[ask.answer] !== right) bad(`${where}: the turn's right choice is not "${right}"`);
          }
        } else if (line.kind === 'product') {
          const v = tokenOf(l, 'v');
          if (!(frame.show ?? []).includes('v') || ask.choices[ask.answer] !== v?.text) bad(`${where}: the prediction's right choice is not ${v?.text}`);
        } else bad(`${where}: a turn on a ${line.kind} line`);
      }
    });

    if (line.tokens) {
      const a = [...shown].sort();
      const b = [...ids].sort();
      if (a.length !== b.length || a.some((x, k) => x !== b[k])) bad(`${where}: not every token is shown exactly once`);
    }
  });
  if (shareFrame !== cols.length) bad('not one share move per column');
  if (asks > 2) bad('more than two turns');
  for (const t of scene.tiles) if (!snapped.has(t.id)) bad(`tile ${t.id} never lands`);
  if (notes.size > 0) bad('a working note is never used');
  if (picked.size !== wantPicked.size || Array.from(wantPicked).some((id) => !picked.has(id))) bad('the picked tiles are not what the rule picks');

  // ── R7 ──
  const fromOf = (line: RowsLine | undefined) => (line?.frames ?? []).reduce<Record<string, string[]>>((acc, fr) => ({ ...acc, ...fr.from }), {});
  /** A maker: the picked tiles one answer factor is a copy of. */
  const makerOk = (src: string[]): number => {
    const ts = src.map((s) => tiles.get(tileSource(s) ?? ''));
    if (ts.some((t) => !t || !picked.has(t.id))) return NaN;
    if (scene.want === 'hcf') {
      const rows = ts.map((t) => t!.of).sort();
      if (ts.length !== N || rows.some((r, k) => r !== k) || new Set(ts.map((t) => t!.slot)).size !== 1) return NaN;
    } else if (ts.length !== 1) return NaN;
    return ts[0]!.value;
  };
  const makerGroups = scene.want === 'hcf' ? wantPicked.size / N : wantPicked.size;
  const usedTiles = new Set<string>();
  if (hasProduct) {
    const line = scene.lines[productLine];
    const t = line.tokens ?? [];
    const from = fromOf(line);
    const fs = t.filter((k) => /^f\d+$/.test(k.id));
    const v = t.find((k) => k.id === 'v');
    if (t[t.length - 1] !== v || t[t.length - 2]?.text !== '=') bad('the answer line does not end "= value"');
    for (const k of fs) {
      const src = from[k.id] ?? [];
      if (makerOk(src) !== num(k)) bad(`factor ${k.text} on the answer line is not a copy of one picked slot`);
      for (const s of src) {
        if (usedTiles.has(s)) bad(`${s} is used twice on the answer line`);
        usedTiles.add(s);
      }
    }
    if (fs.length !== makerGroups || usedTiles.size !== wantPicked.size) bad('the answer line does not use every picked slot once');
    if (fs.length < 2) bad('an answer line with fewer than two factors');
    if (product(fs.map(num)) !== num(v) || num(v) !== value) bad(`the answer line does not come to ${value}`);
    const vFrom = (from.v ?? []).map((s) => lineSource(s)?.id ?? '');
    if (vFrom.length !== fs.length || fs.some((k) => !vFrom.includes(k.id))) bad('the answer is not made from its factors');
  } else if (makerGroups !== 1) bad('more than one prime makes the answer, but there is no answer line');

  const result = scene.lines[resultLine];
  if (result?.tokens) {
    const [lab, eq, v] = result.tokens;
    if (lab?.text !== (scene.want === 'hcf' ? 'HCF' : 'LCM') || eq?.text !== '=' || num(v) !== value || result.tokens.length !== 3) bad(`the result is not "${scene.want.toUpperCase()} = ${value}"`);
    const from = fromOf(result);
    if (hasProduct) {
      if ((from.v ?? []).join() !== `L${productLine}:v`) bad('the result does not come from the answer line');
    } else if (makerOk(from.v ?? []) !== value) bad('the result is not the one picked prime');
    if (!result.frames.some((fr) => fr.ringRow)) bad('the result is not ringed');
  }

  // ── R8 ──
  const checked = new Set<number>();
  scene.lines.forEach((line) => {
    if (line.kind !== 'check') return;
    const where = `check (${line.text})`;
    const i = line.of;
    if (i === undefined || i < 0 || i >= N) { bad(`${where}: which number it checks is missing`); return; }
    if (checked.has(i)) bad(`${where}: ${numbers[i]} is checked twice`);
    checked.add(i);
    const t = line.tokens ?? [];
    const from = fromOf(line);
    const allNotes = line.frames.flatMap((fr) => fr.notes ?? []);
    if (t.length !== 5 || t[1].text !== '×' || t[3].text !== '=') { bad(`${where}: not "a × b = c"`); return; }
    if (num(t[0]) * num(t[2]) !== num(t[4])) bad(`${where}: not true`);
    const qFrom = from[t[2].id] ?? [];
    const qTiles = (qFrom.length === 1 && qFrom[0].startsWith('note:') ? allNotes.find((n) => n.id === qFrom[0].slice(5))?.from ?? [] : qFrom)
      .map((s) => tileSource(s) ?? '');
    let want: string[];
    if (scene.want === 'hcf') {
      want = scene.tiles.filter((x) => x.of === i && !wantPicked.has(x.id)).map((x) => x.id);
    } else {
      want = [];
      for (const c of cols) {
        const taken = scene.tiles.filter((x) => wantPicked.has(x.id) && x.value === c.prime).sort((a, b) => a.slot - b.slot);
        want.push(...taken.slice(countIn(i, c.prime)).map((x) => x.id));
      }
    }
    if ([...qTiles].sort().join() !== [...want].sort().join()) bad(`${where}: ${t[2].text} is not made of the right tiles`);
    if (product(want.map((id) => tiles.get(id)?.value ?? NaN)) !== num(t[2])) bad(`${where}: ${t[2].text} is not what those tiles make`);
    const resultFrom = `L${resultLine}:v`;
    if (scene.want === 'hcf') {
      if (num(t[0]) !== value || (from[t[0].id] ?? []).join() !== resultFrom) bad(`${where}: does not start from the HCF`);
      if (num(t[4]) !== numbers[i] || (from[t[4].id] ?? []).join() !== 'num:' + i) bad(`${where}: does not give back ${numbers[i]}`);
    } else {
      if (num(t[0]) !== numbers[i] || (from[t[0].id] ?? []).join() !== 'num:' + i) bad(`${where}: does not start from ${numbers[i]}`);
      if (num(t[4]) !== value || (from[t[4].id] ?? []).join() !== resultFrom) bad(`${where}: does not end on the LCM`);
    }
    if (!line.frames.some((fr) => fr.tick)) bad(`${where}: not ticked`);
  });
  if (checked.size === 0) bad('nothing is checked');

  // The board can be worked out at every point.
  for (const c of cursorsOf(scene)) rowsBoardAt(scene, c);
}
