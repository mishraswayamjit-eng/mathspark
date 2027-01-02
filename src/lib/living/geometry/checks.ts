/**
 * The truth rules for geometry scenes. Returns everything untrue or broken about a scene;
 * an empty list means it may be shown. The unit tests run it over every scene the board
 * can make, and the registry runs it again before a child sees one.
 *
 * Numbers (exact):
 *   - every row of working is written as its tokens, and is a true sum (exact fractions);
 *   - every number in a row comes from somewhere: a measure on the stage (with the same
 *     value, already showing), an earlier token, or a constant the scene's rule declares;
 *     only the number after "=" on a working row may be worked out, and a check row's
 *     result must come from what we already had;
 *   - every token of a row is written exactly once;
 *   - a measure that is revealed takes the value of the token it flies from; the result
 *     measure is the mystery, it is revealed, its row is ringed, and the ringed value is
 *     the scene's result;
 *   - the scene ends on a ticked check (Grade 4: or, after it, only rows that go on past the
 *     stage's result, each held to ./thenChecks.ts);
 *   - every number Sparky says is on the board by the end of that move (or is a choice).
 * The picture (exact where it is the lesson, to half a degree where trigonometry draws it):
 *   - sum: the wedges lie side by side and fill the protractor exactly, each as big as
 *     its label, and the labels add up to the protractor's total;
 *   - angles: the triangle is drawn with the angles its corners carry;
 *   - sides: each labelled side is drawn exactly as long as its label, and a rectangle's
 *     opposite sides are equal;
 *   - half: the triangle is exactly half the box, its base and apex on the box's edges;
 *   - fits: turned over, the pieces lie inside the triangle, without overlapping, and
 *     cover exactly its area; before turning they fill the box outside the triangle;
 *   - squares: drawn to scale, columns = length, rows = breadth, whole numbers up to 30;
 *   - walk: the walker goes round every edge once, starting and ending at a corner;
 *   - sketch honesty: a longer side is never drawn shorter.
 * And as for every board: at most two turns, each with one choice that works, kind
 * replies, no words a child must never hear from us.
 */

import { add, cmp, eq, isZero, mul, q, sub, type Q } from '../build/rational';
import { cursorsOf } from '../scene';
import { claimG4, g4OpProblems, NEEDS_G4 } from './claimsG4';
import { claimMore, NEEDS_MORE, totalParts } from './claimsMore';
import { claimRound2, NEEDS_ROUND2, tornPartWedges } from './claimsRound2';
import { claimRound3, NEEDS_ROUND3 } from './claimsRound3';
import { exactCoord, numText, parseNumber } from './numbers';
import { geoStateAt, itemById, measureById, measureKnown } from './state';
import { firstThenLine, thenProblems, thenSourceOk } from './thenChecks';
import type { GeoScene, Measure, Pt, StageItem, WTok } from './types';
import { rowIsTrue, sidesOf, tokensText } from './work';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error|mistake)\b/i;

export function geometryProblems(scene: GeoScene): string[] {
  const out: string[] = [];
  try {
    check(scene, (m) => out.push(m));
  } catch (e) {
    out.push('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return out;
}

type Poly = Extract<StageItem, { kind: 'poly' }>;

function check(scene: GeoScene, bad: (msg: string) => void): void {
  if (scene.board !== 'geometry') bad('not a geometry scene');
  if (scene.lines.length < 2) { bad('no working'); return; }
  if (scene.lines[0].work) bad('line 0 sets the stage and has no working');

  // ── The stage ──
  const itemIds = scene.stage.items.map((i) => i.id);
  const measureIds = scene.stage.measures.map((m) => m.id);
  if (new Set([...itemIds, ...measureIds]).size !== itemIds.length + measureIds.length) bad('an item or measure id is used twice');
  for (const m of scene.stage.measures) {
    if (!itemById(scene, m.on.item)) bad(`measure ${m.id} sits on ${m.on.item}, which is not there`);
    if (m.value.n <= 0) bad(`measure ${m.id} is not a positive value`);
    if (numText(m.value, scene.fractions) === null) bad(`measure ${m.id} cannot be written exactly`);
    if (m.unknown && !m.ask) bad(`mystery ${m.id} has nothing to show before it is found`);
    if ((m.family === 'angle') !== (m.unit === 'deg')) bad(`measure ${m.id} has the wrong unit for its kind`);
  }
  for (const it of scene.stage.items) {
    if (it.kind === 'wedge' && !measureById(scene, it.measure)) bad(`wedge ${it.id} has no label`);
    if (it.kind === 'meter' && !measureById(scene, it.measure)) bad(`protractor ${it.id} has no label`);
    if ((it.kind === 'grid' || it.kind === 'walker') && itemById(scene, it.poly)?.kind !== 'poly') bad(`${it.id} is not on a polygon`);
  }
  const result = measureById(scene, scene.result.measure);
  if (!result) { bad('the result has no measure'); return; }
  if (!result.unknown) bad('the result is not the mystery');
  if (!eq(result.value, scene.result.value) || result.family !== scene.result.family || result.unit !== scene.result.unit) bad('the result measure does not hold the result');
  const ruleOk = (v: Q) => scene.rules.some((r) => eq(q(r), v));

  // ── Lines, tokens, sources, says ──
  const cursors = cursorsOf(scene);
  let asks = 0;
  let ringed = -1;
  let revealedResult = false;
  scene.lines.forEach((line, l) => {
    const where = `line ${l}`;
    if (line.frames.length === 0) bad(`${where}: no moves`);
    const row = line.work;
    const tokens: WTok[] = row ? row.tokens : [];
    if (row) {
      if (tokensText(row.tokens, scene.fractions) !== row.text) bad(`${where}: text does not match its tokens`);
      if (new Set(tokens.map((t) => t.id)).size !== tokens.length) bad(`${where}: a token id is used twice`);
      if (!sidesOf(row)) bad(`${where} (${row.text}): not "working = one number"`);
      else if (!rowIsTrue(row)) bad(`${where} (${row.text}): not true`);
    }
    const resultTok = row ? sidesOf(row)?.right : undefined;
    const shown: string[] = [];
    line.frames.forEach((frame, f) => {
      const here = `${where} move ${f}`;
      const state = geoStateAt(scene, { line: l, frame: f });
      const before = f > 0 ? geoStateAt(scene, { line: l, frame: f - 1 }) : l > 0 ? geoStateAt(scene, { line: l - 1, frame: scene.lines[l - 1].frames.length - 1 }) : null;
      if (FORBIDDEN.test(frame.say)) bad(`${here}: a forbidden word in "${frame.say}"`);
      if (!frame.say.trim()) bad(`${here}: says nothing`);

      for (const id of frame.show ?? []) {
        const tok = tokens.find((t) => t.id === id);
        if (!tok) { bad(`${here}: shows ${id}, which is not on this line`); continue; }
        if (shown.includes(id)) bad(`${here}: ${id} is shown twice`);
        shown.push(id);
        if (tok.t !== 'num') continue;
        const sources = frame.from?.[id];
        if (!sources) { bad(`${here}: ${numText(tok.v, scene.fractions)} comes from nowhere`); continue; }
        if (sources.length === 0) {
          if (tok !== resultTok) bad(`${here}: ${numText(tok.v, scene.fractions)} is worked out but is not the result of its row`);
          if (row?.kind === 'check') bad(`${here}: a check must end on something we already had`);
          continue;
        }
        for (const s of sources) {
          // A Grade 4 row that goes on (./thenChecks.ts): a number the question states, or a constant of it.
          if (row?.kind === 'then' && (s === 'given' || s === 'rule')) {
            if (!thenSourceOk(scene, s, tok.v)) bad(`${here}: ${numText(tok.v, scene.fractions)} does not come from ${s}`);
            continue;
          }
          if (s === 'rule') {
            if (!ruleOk(tok.v)) bad(`${here}: ${numText(tok.v, scene.fractions)} is not a constant of this rule`);
          } else if (s === 'parts' || s.startsWith('parts:')) {
            // How many equal parts: one wedge's (parts:<wedge>), or all of them together (parts), on show.
            const ids = s === 'parts' ? partWedges(scene) : [s.slice(6)];
            const ws = ids.map((id) => itemById(scene, id));
            const count = s === 'parts' ? partsTotal(scene) : (ws[0]?.kind === 'wedge' ? ws[0].parts : undefined);
            if (!count || ws.some((w) => w?.kind !== 'wedge')) bad(`${here}: comes from ${s}, which is not there`);
            else {
              if (!eq(q(count), tok.v)) bad(`${here}: ${numText(tok.v, scene.fractions)} is not the number of parts in ${s}`);
              if (ids.some((id) => !(before?.shown.has(id) || state.shown.has(id)))) bad(`${here}: ${s} is counted before it is shown`);
            }
          } else if (s.startsWith('stage:')) {
            const m = measureById(scene, s.slice(6));
            if (!m) bad(`${here}: comes from ${s}, which is not there`);
            else {
              if (!eq(m.value, tok.v)) bad(`${here}: ${numText(tok.v, scene.fractions)} is not the value of ${m.id}`);
              // It must be on show with its value before it flies (shown in an earlier move, or this one).
              const known = (before && measureKnown(m, before)) || measureKnown(m, state);
              if (!known) bad(`${here}: ${m.id} flies before its value is on the stage`);
            }
          } else {
            const ref = /^L(\d+):(.+)$/.exec(s);
            const src = ref ? scene.lines[Number(ref[1])]?.work?.tokens.find((t) => t.id === ref[2]) : undefined;
            if (!ref || !src || src.t !== 'num') bad(`${here}: comes from ${s}, which is not there`);
            else {
              const ln = Number(ref[1]);
              if (ln > l || (ln === l && !shown.includes(ref[2]) && !(before?.tokens[ln]?.has(ref[2])))) bad(`${here}: comes from ${s}, not yet written`);
              if (ln < l && !state.tokens[ln]?.has(ref[2])) bad(`${here}: comes from ${s}, never written`);
              if (!eq(src.v, tok.v)) bad(`${here}: ${numText(tok.v, scene.fractions)} is not the value of ${s}`);
            }
          }
        }
      }

      for (const op of frame.stage ?? []) {
        const ids = op.op === 'show' || op.op === 'light' || op.op === 'turn' || op.op === 'tear' || op.op === 'swing' ? op.ids : [];
        for (const id of ids) if (!itemIds.includes(id) && !measureIds.includes(id)) bad(`${here}: ${op.op} ${id}, which is not there`);
        if (op.op === 'turn') for (const id of op.ids) { const it = itemById(scene, id); if (it?.kind !== 'poly' || !it.turn) bad(`${here}: ${id} cannot turn`); else if (!before?.shown.has(id) && !state.shown.has(id)) bad(`${here}: ${id} turns before it is shown`); }
        if (op.op === 'tear') for (const id of op.ids) { const it = itemById(scene, id); if (it?.kind !== 'wedge' || !it.to) bad(`${here}: ${id} cannot be torn off`); }
        if (op.op === 'swing') for (const id of op.ids) { if (itemById(scene, id)?.kind !== 'arm') bad(`${here}: ${id} cannot swing`); else if (!before?.shown.has(id)) bad(`${here}: ${id} swings before it is shown`); else if (before.swung.has(id)) bad(`${here}: ${id} swings twice`); }
        if (op.op === 'sweep' && itemById(scene, op.meter)?.kind !== 'meter') bad(`${here}: sweeps ${op.meter}, not a protractor`);
        if (op.op === 'unroll' || op.op === 'cut') g4OpProblems(scene, op, before, state, here, bad);
        if (op.op === 'fill') {
          if (itemById(scene, op.meter)?.kind !== 'meter' || !before?.shown.has(op.meter)) bad(`${here}: fills a protractor that is not there`);
          for (const wid of op.wedges) if (itemById(scene, wid)?.kind !== 'wedge') bad(`${here}: fills with ${wid}, not a wedge`);
        }
        if (op.op === 'rows' || op.op === 'columns') {
          const g = itemById(scene, op.grid);
          if (g?.kind !== 'grid') bad(`${here}: ${op.grid} is not a grid`);
          else if (op.op === 'rows' && (op.upTo < 1 || op.upTo > g.rows)) bad(`${here}: fills rows that are not there`);
        }
        if (op.op === 'walk') {
          const wk = itemById(scene, op.walker);
          const poly = wk?.kind === 'walker' ? itemById(scene, wk.poly) : undefined;
          if (poly?.kind !== 'poly') bad(`${here}: ${op.walker} is not a walker`);
          else for (const e of op.edges) if (e < 0 || e >= poly.pts.length) bad(`${here}: walks edge ${e}, not there`);
        }
        if (op.op === 'reveal') {
          const m = measureById(scene, op.measure);
          const ref = /^L(\d+):(.+)$/.exec(op.from);
          const src = ref ? scene.lines[Number(ref[1])]?.work?.tokens.find((t) => t.id === ref[2]) : undefined;
          if (!m || (!m.unknown && !m.hidden)) bad(`${here}: reveals ${op.measure}, which is not a mystery`);
          else if (before?.revealed.has(m.id)) bad(`${here}: reveals ${m.id} twice`);
          if (!src || src.t !== 'num' || !state.tokens[Number(ref![1])]?.has(ref![2])) bad(`${here}: the value flies from ${op.from}, which is not written`);
          else if (m && !eq(src.v, m.value)) bad(`${here}: ${m.id} is revealed as ${numText(src.v, scene.fractions)} but is ${numText(m.value, scene.fractions)}`);
          if (m && m.id === result.id) {
            revealedResult = true;
            if (!frame.ring) bad(`${here}: the result is revealed without ringing its line`);
          }
        }
      }
      if (frame.ring) {
        if (ringed >= 0) bad(`${here}: a second ring`);
        ringed = l;
        if (!row || row.kind !== 'calc' || !resultTok || !eq(resultTok.v, scene.result.value)) bad(`${here}: the ringed row does not end on the result`);
      }
      if (frame.tick && (!row || row.kind !== 'check')) bad(`${here}: ticks a row that is not a check`);

      // Every number said is on the board by the end of this move, or is a choice of the turn before it.
      const onBoard = numbersOnBoard(scene, state);
      for (const n of saidNumbers(frame.say)) if (!onBoard.some((v) => close(v, n))) bad(`${here}: says ${n}, which is not on the board`);
      if (frame.ask) {
        asks++;
        const a = frame.ask;
        if (a.answer < 0 || a.answer >= a.choices.length) bad(`${here}: ask answer out of range`);
        if (new Set(a.choices).size !== a.choices.length) bad(`${here}: two choices are the same`);
        if (a.choices.length < 2 || a.choices.length > 4) bad(`${here}: two to four choices`);
        for (const said of [a.prompt, a.ifNot, ...Object.values(a.replies ?? {})]) if (FORBIDDEN.test(said)) bad(`${here}: a forbidden word in "${said}"`);
        for (const c of Object.keys({ ...a.replies, ...a.miss }).map(Number)) if (c === a.answer || c >= a.choices.length) bad(`${here}: a reply for the choice that works`);
        if (saidNumbers(a.prompt).length > 0) bad(`${here}: the question gives a number away`);
      }
    });
    const want = tokens.map((t) => t.id).sort();
    const got = [...shown].sort();
    if (want.length !== got.length || want.some((v, i) => v !== got[i])) bad(`${where}: not every token is written exactly once`);
  });
  if (asks > 2) bad('more than two turns');
  if (ringed < 0) bad('nothing is ringed');
  if (!revealedResult) bad('the result never reaches the stage');
  // Grade 4 rows that go on past the stage's result come after its check (./thenChecks.ts).
  const goesOn = scene.then !== undefined || firstThenLine(scene) >= 0;
  if (goesOn) thenProblems(scene, bad);
  const stageLast = goesOn && firstThenLine(scene) > 0 ? firstThenLine(scene) - 1 : scene.lines.length - 1;
  const lastLine = scene.lines[stageLast];
  const end = geoStateAt(scene, cursors[cursors.length - 1]);
  if (lastLine.work?.kind !== 'check' || !end.ticks.has(stageLast)) bad('the scene does not end on a ticked check');
  if (ringed >= 0 && scene.lines.slice(ringed + 1).some((ln) => ln.work?.kind === 'calc')) bad('working goes on after the answer');
  for (const id of ['tri', 'rect']) if (itemById(scene, id) && !end.shown.has(id)) bad(`${id} is never shown`);

  // ── The picture ──
  for (const c of scene.claims) {
    if (c.kind === 'sum') claimSum(scene, c, bad);
    else if (c.kind === 'angles') claimAngles(scene, c, bad);
    else if (c.kind === 'sides') claimSides(scene, c, bad);
    else if (c.kind === 'half') claimHalf(scene, c, bad);
    else if (c.kind === 'fits') claimFits(scene, c, bad);
    else if (c.kind === 'squares') claimSquares(scene, c, bad);
    else if (c.kind === 'walk') claimWalk(scene, c, bad);
    else if (!claimRound2(scene, c, bad) && !claimRound3(scene, c, bad) && !claimG4(scene, c, bad)) claimMore(scene, c, bad);
  }
  const needs: Partial<Record<GeoScene['kind'], string[]>> = {
    angles: ['sum'], angleSum: ['angles', 'sum'], rectArea: ['sides'], rectPerimeter: ['sides', 'walk'], triArea: ['sides', 'half', 'fits'],
    ...NEEDS_MORE,
    ...NEEDS_ROUND2,
    ...NEEDS_ROUND3,
    ...NEEDS_G4,
  };
  const need = needs[scene.kind];
  if (!need) bad(`a scene of an unknown kind (${scene.kind})`);
  for (const k of need ?? []) if (!scene.claims.some((c) => c.kind === k)) bad(`a ${scene.kind} scene must claim "${k}"`);
  for (const it of scene.stage.items) if (it.kind === 'wedge' && it.parts !== undefined && !partWedges(scene).includes(it.id)) bad(`${it.id} is cut into parts without the parts claim`);
  for (const it of scene.stage.items) if (it.kind === 'poly' && it.ticks && !scene.claims.some((c) => (c.kind === 'twins' || c.kind === 'shape') && c.poly === it.id)) bad(`${it.id} has equal-side marks without a claim that they are equal`);
  if (scene.stage.items.some((i) => i.kind === 'grid') && !scene.claims.some((c) => c.kind === 'squares')) bad('squares drawn without the squares claim');
  sketchHonest(scene, bad);
}

// ── Picture claims ─────────────────────────────────────────────────────────────

function claimSum(scene: GeoScene, c: Extract<GeoScene['claims'][number], { kind: 'sum' }>, bad: (m: string) => void): void {
  const meter = itemById(scene, c.meter);
  if (meter?.kind !== 'meter') { bad('sum: no protractor'); return; }
  if (![90, 180, 360].some((t) => eq(meter.total, q(t)))) bad('sum: the protractor is not a quarter, half or full turn');
  const total = measureById(scene, meter.measure);
  if (!total || !eq(total.value, meter.total)) bad('sum: the protractor is not labelled with its total');
  const spans: Array<{ start: Q; sweep: Q }> = [];
  let labels = q(0);
  for (const id of c.wedges) {
    const w = itemById(scene, id);
    if (w?.kind !== 'wedge') { bad(`sum: ${id} is not a wedge`); return; }
    const m = measureById(scene, w.measure);
    if (!m || !eq(m.value, w.sweep)) bad(`sum: ${id} is not drawn as big as its label`);
    labels = add(labels, m ? m.value : q(0));
    if (c.torn) {
      if (!w.to) { bad(`sum: ${id} is never laid on the protractor`); return; }
      if (w.to.at[0] !== meter.at[0] || w.to.at[1] !== meter.at[1]) bad(`sum: ${id} is laid away from the protractor`);
      spans.push({ start: w.to.start, sweep: w.sweep });
    } else {
      if (w.at[0] !== meter.at[0] || w.at[1] !== meter.at[1]) bad(`sum: ${id} is not at the protractor's centre`);
      spans.push({ start: w.start, sweep: w.sweep });
    }
  }
  if (!eq(labels, meter.total)) bad('sum: the labels do not add up to the protractor');
  spans.sort((a, b) => cmp(a.start, b.start));
  let at = meter.start;
  for (const s of spans) {
    if (!eq(s.start, at)) bad('sum: the wedges leave a gap or overlap');
    at = add(s.start, s.sweep);
  }
  if (!eq(at, add(meter.start, meter.total))) bad('sum: the wedges do not fill the protractor');
}

function claimAngles(scene: GeoScene, c: Extract<GeoScene['claims'][number], { kind: 'angles' }>, bad: (m: string) => void): void {
  const poly = itemById(scene, c.poly);
  if (poly?.kind !== 'poly' || poly.pts.length !== 3) { bad('angles: not a triangle'); return; }
  let sum = q(0);
  c.corners.forEach((mid, i) => {
    const m = measureById(scene, mid);
    if (!m || m.family !== 'angle') { bad(`angles: corner ${i} has no angle`); return; }
    if (!('corner' in m.on) || m.on.corner !== i || m.on.item !== c.poly) bad(`angles: ${mid} is not at corner ${i}`);
    sum = add(sum, m.value);
    const drawn = cornerAngle(poly.pts, i);
    if (Math.abs(drawn - m.value.n / m.value.d) > 0.5) bad(`angles: corner ${i} is drawn ${drawn.toFixed(1)}° but labelled ${m.value.n / m.value.d}°`);
  });
  if (!eq(sum, q(180))) bad('angles: the three angles do not make 180°');
  // Each corner's wedge sits at its corner, inside it.
  for (const it of scene.stage.items) {
    if (it.kind !== 'wedge') continue;
    const i = c.corners.indexOf(it.measure);
    if (i < 0) continue;
    const p = poly.pts[i];
    if (Math.hypot(p[0] - it.at[0], p[1] - it.at[1]) > 1e-6) bad(`angles: ${it.id} is not at its corner`);
    const prev = poly.pts[(i + 2) % 3];
    const next = poly.pts[(i + 1) % 3];
    const dirs = [heading(p, prev), heading(p, next)];
    const start = it.start.n / it.start.d;
    const end = start + it.sweep.n / it.sweep.d;
    const near = (a: number, b: number) => Math.abs(((a - b) % 360 + 540) % 360 - 180) < 0.5;
    if (!(dirs.some((d) => near(d, start)) && dirs.some((d) => near(d, end)))) bad(`angles: ${it.id} does not fill its corner`);
  }
}

function claimSides(scene: GeoScene, c: Extract<GeoScene['claims'][number], { kind: 'sides' }>, bad: (m: string) => void): void {
  const poly = itemById(scene, c.poly);
  if (poly?.kind !== 'poly') { bad('sides: no polygon'); return; }
  if (c.edges.length !== poly.pts.length) bad('sides: one entry per edge');
  const lengths = edgeLengths(poly.pts);
  c.edges.forEach((mid, e) => {
    if (!mid) return;
    const m = measureById(scene, mid);
    if (!m || m.family !== 'length') { bad(`sides: edge ${e} has no length`); return; }
    if (!('edge' in m.on) || m.on.edge !== e || m.on.item !== c.poly) {
      // A triangle's height may sit on its dashed height line instead of an edge.
      if (!('seg' in m.on)) bad(`sides: ${mid} is not on edge ${e}`);
    }
    const len = lengths[e];
    if (!len || !eq(len, mul(m.value, m.value))) bad(`sides: edge ${e} is not drawn ${numText(m.value, scene.fractions)} long`);
  });
  // Any other length on the stage: the height on its dashed line, sides of the same polygon.
  for (const m of scene.stage.measures) {
    if (m.family !== 'length') continue;
    if ('seg' in m.on) {
      const seg = itemById(scene, m.on.item);
      if (seg?.kind !== 'seg') { bad(`sides: ${m.id} is not on a segment`); continue; }
      const d = sq(seg.from, seg.to);
      if (!d || !eq(d, mul(m.value, m.value))) bad(`sides: the height is not drawn ${numText(m.value, scene.fractions)} long`);
    } else if ('edge' in m.on && m.on.item === c.poly && c.edges[m.on.edge] !== m.id) bad(`sides: ${m.id} is on edge ${m.on.edge} but not claimed`);
  }
  if (poly.pts.length === 4 && scene.kind.startsWith('rect')) {
    if (!lengths[0] || !lengths[2] || !eq(lengths[0], lengths[2]) || !lengths[1] || !lengths[3] || !eq(lengths[1], lengths[3])) bad('sides: opposite sides are not equal');
    if (!rightAngled(poly.pts)) bad('sides: the rectangle has a corner that is not square');
  }
}

function claimHalf(scene: GeoScene, c: Extract<GeoScene['claims'][number], { kind: 'half' }>, bad: (m: string) => void): void {
  const part = itemById(scene, c.part);
  const whole = itemById(scene, c.whole);
  if (part?.kind !== 'poly' || whole?.kind !== 'poly') { bad('half: shapes missing'); return; }
  const a = area2(part.pts);
  const b = area2(whole.pts);
  if (!a || !b || !eq(mul(a, q(2)), b)) bad('half: the triangle is not exactly half the box');
  const bx = bbox(whole.pts);
  if (!bx) { bad('half: the box cannot be read exactly'); return; }
  for (const p of part.pts) {
    const x = exactCoord(p[0]);
    const y = exactCoord(p[1]);
    if (!x || !y || !(eq(x, bx.x0) || eq(x, bx.x1) || eq(y, bx.y0) || eq(y, bx.y1))) bad('half: a corner of the triangle is not on the box');
  }
  // Same base and same height: the triangle spans the box's full width and height.
  const tb = bbox(part.pts);
  if (!tb || !eq(tb.x0, bx.x0) || !eq(tb.x1, bx.x1) || !eq(tb.y0, bx.y0) || !eq(tb.y1, bx.y1)) bad('half: the box does not have the same base and height');
  const base = measureById(scene, 'base');
  const height = measureById(scene, 'height');
  if (b && base && height && !eq(mul(base.value, height.value), mul(b, q(1, 2)))) bad('half: the box is not base times height');
}

function claimFits(scene: GeoScene, c: Extract<GeoScene['claims'][number], { kind: 'fits' }>, bad: (m: string) => void): void {
  const target = itemById(scene, c.target);
  if (target?.kind !== 'poly' || c.pieces.length === 0) { bad('fits: nothing to fit'); return; }
  const tArea = area2(target.pts);
  let moved = q(0);
  let before = q(0);
  const turned: Pt[][] = [];
  for (const id of c.pieces) {
    const p = itemById(scene, id);
    if (p?.kind !== 'poly' || !p.turn || p.role !== 'piece') { bad(`fits: ${id} is not a piece that turns`); return; }
    const pts = p.pts.map((v) => [2 * p.turn!.about[0] - v[0], 2 * p.turn!.about[1] - v[1]] as Pt);
    turned.push(pts);
    const a0 = area2(p.pts);
    const a1 = area2(pts);
    if (!a0 || !a1 || !eq(a0, a1)) bad(`fits: ${id} changes size when it turns`);
    before = add(before, a0 ?? q(0));
    moved = add(moved, a1 ?? q(0));
    for (const v of pts) if (!insideOrOn(v, target.pts)) bad(`fits: ${id} lands outside the triangle`);
  }
  if (!tArea || !eq(moved, tArea)) bad('fits: the turned pieces do not cover the triangle exactly');
  const box = scene.stage.items.find((i): i is Poly => i.kind === 'poly' && i.role === 'box');
  const bArea = box ? area2(box.pts) : null;
  if (!bArea || !tArea || !eq(add(before, tArea), bArea)) bad('fits: the pieces are not the box outside the triangle');
  // Two pieces must not overlap once turned: they lie on either side of the height.
  if (turned.length === 2) {
    const hgt = itemById(scene, 'hgt');
    if (hgt?.kind !== 'seg') bad('fits: two pieces but no height between them');
    else {
      const x = hgt.from[0];
      const left = turned.map((pts) => pts.every((v) => v[0] <= x + 1e-9));
      const right = turned.map((pts) => pts.every((v) => v[0] >= x - 1e-9));
      if (!((left[0] && right[1]) || (left[1] && right[0]))) bad('fits: the turned pieces overlap');
    }
  } else if (turned.length > 2) bad('fits: at most two pieces');
}

function claimSquares(scene: GeoScene, c: Extract<GeoScene['claims'][number], { kind: 'squares' }>, bad: (m: string) => void): void {
  const g = itemById(scene, c.grid);
  const len = measureById(scene, c.length);
  const wid = measureById(scene, c.breadth);
  if (g?.kind !== 'grid' || !len || !wid) { bad('squares: missing'); return; }
  if (scene.scale !== 'exact' || scene.stage.map.sx !== scene.stage.map.sy) bad('squares drawn on a sketch');
  if (!eq(q(g.cols), len.value) || !eq(q(g.rows), wid.value)) bad('squares: columns and rows are not the length and breadth');
  if (g.cols > 30 || g.rows > 30) bad('squares: more than 30 along a side');
  if (scene.stage.map.sx < 8) bad('squares: too small to see');
  const poly = itemById(scene, g.poly);
  if (poly?.kind === 'poly') {
    const lens = edgeLengths(poly.pts);
    if (!lens[0] || !eq(lens[0], q(g.cols * g.cols)) || !lens[3] || !eq(lens[3], q(g.rows * g.rows))) bad('squares: the grid does not fill the rectangle');
  }
}

function claimWalk(scene: GeoScene, c: Extract<GeoScene['claims'][number], { kind: 'walk' }>, bad: (m: string) => void): void {
  const poly = itemById(scene, c.poly);
  if (poly?.kind !== 'poly') { bad('walk: no polygon'); return; }
  const walked: number[] = [];
  for (const line of scene.lines) for (const f of line.frames) for (const op of f.stage ?? []) if (op.op === 'walk' && op.walker === c.walker) walked.push(...op.edges);
  const n = poly.pts.length;
  if (walked.length !== n || new Set(walked).size !== n) bad('walk: not every edge exactly once');
  walked.forEach((e, i) => { if (i > 0 && e !== (walked[i - 1] + 1) % n) bad('walk: the walker jumps'); });
  if (c.edges.length !== n) bad('walk: one measure per edge');
  const lengths = edgeLengths(poly.pts);
  c.edges.forEach((mid, e) => {
    const m = measureById(scene, mid);
    if (!m || !lengths[e] || !eq(lengths[e]!, mul(m.value, m.value))) bad(`walk: edge ${e} does not carry its length`);
  });
}

/** A longer side is never drawn shorter, and a sketch is said to be one. */
function sketchHonest(scene: GeoScene, bad: (m: string) => void): void {
  const { sx, sy } = scene.stage.map;
  if (scene.scale === 'exact' && Math.abs(sx - sy) > 1e-9) bad('drawn "to scale" with two different scales');
  for (const it of scene.stage.items) {
    if (it.kind !== 'poly' || it.role !== 'figure' || scene.kind.startsWith('angle')) continue;
    const xs = it.pts.map((p) => p[0]);
    const ys = it.pts.map((p) => p[1]);
    const w = Math.max(...xs) - Math.min(...xs);
    const h = Math.max(...ys) - Math.min(...ys);
    if ((w - h) * (w * sx - h * sy) < -1e-9) bad('the sketch draws the longer side shorter');
  }
}

// ── Exact geometry helpers ─────────────────────────────────────────────────────

function sq(a: Pt, b: Pt): Q | null {
  const ax = exactCoord(a[0]); const ay = exactCoord(a[1]);
  const bx = exactCoord(b[0]); const by = exactCoord(b[1]);
  if (!ax || !ay || !bx || !by) return null;
  const dx = sub(ax, bx);
  const dy = sub(ay, by);
  return add(mul(dx, dx), mul(dy, dy));
}

/** Squared edge lengths, exactly (null where a corner is not an exact coordinate). */
function edgeLengths(pts: Pt[]): Array<Q | null> {
  return pts.map((p, i) => sq(p, pts[(i + 1) % pts.length]));
}

/** Twice the area (shoelace), exactly and unsigned. */
function area2(pts: Pt[]): Q | null {
  let s = q(0);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const ax = exactCoord(a[0]); const ay = exactCoord(a[1]);
    const bx = exactCoord(b[0]); const by = exactCoord(b[1]);
    if (!ax || !ay || !bx || !by) return null;
    s = add(s, sub(mul(ax, by), mul(bx, ay)));
  }
  return s.n < 0 ? q(-s.n, s.d) : s;
}

function bbox(pts: Pt[]): { x0: Q; x1: Q; y0: Q; y1: Q } | null {
  const xs = pts.map((p) => exactCoord(p[0]));
  const ys = pts.map((p) => exactCoord(p[1]));
  if (xs.some((x) => !x) || ys.some((y) => !y)) return null;
  const sortQ = (v: Q[]) => [...v].sort(cmp);
  const sx = sortQ(xs as Q[]);
  const sy = sortQ(ys as Q[]);
  return { x0: sx[0], x1: sx[sx.length - 1], y0: sy[0], y1: sy[sy.length - 1] };
}

function rightAngled(pts: Pt[]): boolean {
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i + pts.length - 1) % pts.length];
    const b = pts[i];
    const c = pts[(i + 1) % pts.length];
    const v = [exactCoord(a[0] - b[0]), exactCoord(a[1] - b[1]), exactCoord(c[0] - b[0]), exactCoord(c[1] - b[1])];
    if (v.some((x) => !x)) return false;
    const [ux, uy, wx, wy] = v as Q[];
    if (!isZero(add(mul(ux, wx), mul(uy, wy)))) return false;
  }
  return true;
}

/** Inside or on the edge of a convex polygon, exactly. */
function insideOrOn(p: Pt, poly: Pt[]): boolean {
  const px = exactCoord(p[0]); const py = exactCoord(p[1]);
  if (!px || !py) return false;
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const ax = exactCoord(a[0]); const ay = exactCoord(a[1]);
    const bx = exactCoord(b[0]); const by = exactCoord(b[1]);
    if (!ax || !ay || !bx || !by) return false;
    const cross = sub(mul(sub(bx, ax), sub(py, ay)), mul(sub(by, ay), sub(px, ax)));
    const s = Math.sign(cross.n);
    if (s === 0) continue;
    if (sign === 0) sign = s;
    else if (s !== sign) return false;
  }
  return true;
}

/** The angle a direction makes, anticlockwise from pointing right, on a stage where y runs down. */
function heading(from: Pt, to: Pt): number {
  const a = (Math.atan2(-(to[1] - from[1]), to[0] - from[0]) * 180) / Math.PI;
  return (a + 360) % 360;
}

function cornerAngle(pts: Pt[], i: number): number {
  const p = pts[i];
  const a = pts[(i + 1) % 3];
  const b = pts[(i + 2) % 3];
  const v1 = [a[0] - p[0], a[1] - p[1]];
  const v2 = [b[0] - p[0], b[1] - p[1]];
  const cos = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(v1[0], v1[1]) * Math.hypot(v2[0], v2[1]));
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

// ── What is on the board, for what Sparky says ────────────────────────────────

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

/** Values on show (stage labels with their values, written tokens, the rule's constants), and their whole parts. */
function numbersOnBoard(scene: GeoScene, state: ReturnType<typeof geoStateAt>): number[] {
  const out: number[] = [...scene.rules, 1];
  const push = (v: Q) => { out.push(v.n / v.d, Math.floor(v.n / v.d)); };
  for (const m of scene.stage.measures as Measure[]) if (measureKnown(m, state)) push(m.value);
  state.tokens.forEach((ids, l) => {
    for (const t of scene.lines[l]?.work?.tokens ?? []) if (t.t === 'num' && ids.has(t.id)) push(t.v);
  });
  // Rows and squares drawn: "12 squares in a row", "7 rows".
  for (const it of scene.stage.items) if (it.kind === 'grid' && state.rows.has(it.id)) out.push(it.cols, it.rows);
  // Equal parts drawn: "1 part", "3 parts", and all of them together.
  const parts = partWedges(scene);
  for (const it of scene.stage.items) if (it.kind === 'wedge' && it.parts && parts.includes(it.id) && state.shown.has(it.id)) out.push(it.parts);
  if (parts.length > 0 && parts.every((id) => state.shown.has(id))) { const n = partsTotal(scene); if (n) out.push(n); }
  return out;
}

/** The wedges a 'parts' claim (or a round 2 'tornParts' claim) cuts into equal parts. */
function partWedges(scene: GeoScene): string[] {
  const c = scene.claims.find((x) => x.kind === 'parts');
  return [...(c && c.kind === 'parts' ? c.wedges : []), ...tornPartWedges(scene)];
}

/** All the parts together: of the 'parts' claim, else of the corners torn off as parts. */
function partsTotal(scene: GeoScene): number | null {
  const n = totalParts(scene);
  if (n !== null) return n;
  const ids = tornPartWedges(scene);
  if (ids.length === 0) return null;
  let sum = 0;
  for (const id of ids) {
    const w = itemById(scene, id);
    if (w?.kind !== 'wedge' || !w.parts) return null;
    sum += w.parts;
  }
  return sum;
}

/** Numbers in a sentence: "180 take away 156 is 24." → [180, 156, 24]. */
function saidNumbers(text: string): number[] {
  const out: number[] = [];
  const re = /\d[\d,]*(?:\.\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const v = parseNumber(m[0]);
    if (v) out.push(v.n / v.d);
  }
  return out;
}
