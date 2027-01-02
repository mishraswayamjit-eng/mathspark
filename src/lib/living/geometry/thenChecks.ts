/**
 * Truth rules for the Grade 4 rows that go on past the stage's result (./thenRows.ts). A scene
 * without them is checked exactly as before (./checks.ts calls these only for a scene that has
 * 'then' rows or `then`). Every rule here only takes scenes away.
 *
 *   - `then` and 'then' rows come together, and the rows come last, after the stage's ticked check;
 *   - each row is exactly "a op b = c" with one of + − × ÷, and true (./checks.ts checks the sum);
 *   - a and b each come from exactly one place: what the stage found (its ringed row's result), the
 *     result of an earlier 'then' row, a number the question states (`then.stated`), or a constant
 *     of a fact the question names (`then.rules`); c is worked out;
 *   - they make one chain: the stage's result is used, every row's result but the last is used by a
 *     later row, and the last row's result is `then.value`;
 *   - every value is above zero; a row neither asks, rings, ticks nor moves the stage.
 * Client-safe.
 */

import { eq, q, type Q } from '../build/rational';
import { numText } from './numbers';
import type { GeoScene, WTok } from './types';

/** Is a 'then' row's number brought in from where it says ('given' or 'rule')? */
export function thenSourceOk(scene: GeoScene, source: 'given' | 'rule', v: Q): boolean {
  const t = scene.then;
  if (!t) return false;
  return source === 'given' ? t.stated.some((s) => eq(s, v)) : t.rules.some((r) => eq(q(r), v));
}

/** The index of the first 'then' row, or -1. */
export function firstThenLine(scene: GeoScene): number {
  return scene.lines.findIndex((ln) => ln.work?.kind === 'then');
}

export function thenProblems(scene: GeoScene, bad: (msg: string) => void): void {
  const first = firstThenLine(scene);
  const t = scene.then;
  if (!t) { bad('then: rows that go on, but no "then"'); return; }
  if (first < 0) { bad('then: "then" with no rows that go on'); return; }
  if (scene.lines.slice(first).some((ln) => ln.work?.kind !== 'then')) bad('then: the rows that go on are not the last rows');
  if (t.stated.some((v) => v.n <= 0) || t.rules.some((r) => !(r > 0))) bad('then: a stated number or constant is not above zero');

  // What the stage found: its ringed row's result token.
  let ringLine = -1;
  scene.lines.forEach((ln, l) => { if (ln.frames.some((f) => f.ring)) ringLine = l; });
  const ringRow = ringLine >= 0 ? scene.lines[ringLine].work : undefined;
  const stageResult = ringRow?.tokens[ringRow.tokens.length - 1];
  if (ringLine < 0 || ringLine >= first || !stageResult || stageResult.t !== 'num') { bad('then: the stage has no ringed result to go on from'); return; }

  const results = new Map<string, number>(); // 'L<n>:<id>' of a result that may be used → its line
  results.set(`L${ringLine}:${stageResult.id}`, ringLine);
  const used = new Set<string>();
  let last: Q | null = null;
  for (let l = first; l < scene.lines.length; l++) {
    const line = scene.lines[l];
    const where = `then line ${l}`;
    const tk = line.work?.tokens ?? [];
    const shape = tk.length === 5 && tk[0].t === 'num' && tk[1].t === 'op' && tk[1].s !== '=' && tk[2].t === 'num'
      && tk[3].t === 'op' && tk[3].s === '=' && tk[4].t === 'num';
    if (!shape) { bad(`${where}: not "a op b = c"`); continue; }
    const nums = [tk[0], tk[2], tk[4]] as Array<Extract<WTok, { t: 'num' }>>;
    for (const n of nums) if (n.v.n <= 0) bad(`${where}: ${numText(n.v, scene.fractions)} is not above zero`);
    for (const f of line.frames) {
      if (f.ask || f.ring || f.tick || (f.stage && f.stage.length > 0)) bad(`${where}: a row that goes on only writes its working`);
    }
    // Where each of a and b comes from: exactly one place.
    for (const n of [nums[0], nums[1]]) {
      const sources = line.frames.map((f) => f.from?.[n.id]).filter((s): s is string[] => s !== undefined);
      if (sources.length !== 1 || sources[0].length !== 1) { bad(`${where}: ${numText(n.v, scene.fractions)} must come from exactly one place`); continue; }
      const s = sources[0][0];
      if (s === 'given' || s === 'rule') {
        if (!thenSourceOk(scene, s, n.v)) bad(`${where}: ${numText(n.v, scene.fractions)} is not a ${s === 'given' ? 'number the question states' : 'constant of the question'}`);
        continue;
      }
      if (!results.has(s)) { bad(`${where}: ${numText(n.v, scene.fractions)} comes from ${s}, which is not what the stage found or a row above`); continue; }
      used.add(s);
    }
    const c = line.frames.map((f) => f.from?.[nums[2].id]).filter((s): s is string[] => s !== undefined);
    if (c.length !== 1 || c[0].length !== 0) bad(`${where}: its result must be worked out`);
    results.set(`L${l}:${nums[2].id}`, l);
    last = nums[2].v;
  }
  // One chain: every result but the last is used.
  const lastLine = scene.lines.length - 1;
  results.forEach((l, key) => { if (l !== lastLine && !used.has(key)) bad(`then: ${key} is worked out but never used`); });
  if (!last || !eq(last, t.value)) bad('then: the last row does not work out "then.value"');
}
