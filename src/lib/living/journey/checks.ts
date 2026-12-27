/**
 * Truth rules for a journey scene. Empty means the scene may be shown. They run in the
 * unit tests over every question the board accepts, and again in the registry before a
 * child sees a scene (src/lib/living/registry.ts).
 *
 * The trip: every moving leg has distance = speed × time exactly; a stop has no
 * distance and some time; legs start and end moving; a stepped leg is the only leg and
 * lasts exactly its number of steps.
 * The drawing: road and clock strip to scale (each leg's share of the strip is its share
 * of the distance and of the time, within a pixel); no leg too short to see; labels fit
 * without overlapping; ladder lines fit the phone.
 * The moves: every value written is what its place really holds, written the board's
 * way; a value appears only if the lesson gave it, a ladder line of the same move works
 * it out, or it is already on the board; the token travels the legs in order, only legs
 * whose distance and time are on the board, so where it stands always matches the time
 * gone; every ladder line is a true sum whose numbers are all on the board or given; the
 * ring is the answer; the scene ends on a ticked check that comes back to a given or to a
 * value on the board, after the whole trip runs again; at most two turns, and a turn's
 * right choice works out to what the move writes.
 * Words: nothing we never say to a child; every number said is on the board or given.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { distText, evalExpr, ledgerValue, numbersIn, speedText, timeForms, timeText, totalTimeText } from './arith';
import { TRACK_W, TRACK_X, applyFrame, emptyState, framesOf, journeyLayout, type JourneyBoardState } from './board';
import type { JourneyFrame, JourneyScene } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;

/** Structural numbers a scene may use without writing them: halves, minutes in an hour, metres in a km. */
const ALWAYS = [1, 2, 60, 100, 1000, 3600].map((n) => R.q(n));

type Family = 'dist' | 'time' | 'speed';

function familyOf(slot: string): Family | null {
  if (slot.startsWith('dist:') || slot === 'total:dist') return 'dist';
  if (slot.startsWith('time:') || slot === 'total:time') return 'time';
  if (slot.startsWith('speed:') || slot.startsWith('piece:') || slot === 'avg') return 'speed';
  return null;
}

export function journeyProblems(scene: JourneyScene): string[] {
  const out: string[] = [];
  if (scene.board !== 'journey') out.push('not a journey scene');
  const legs = scene.legs;
  if (legs.length === 0 || legs.length > 6) out.push('a trip has one to six legs');
  const u = scene.units;

  // ── The trip ───────────────────────────────────────────────────────────────
  const ids = new Set<string>();
  let lastMove: 'a' | 'b' | null = null;
  legs.forEach((l, i) => {
    if (ids.has(l.id)) out.push(`leg id ${l.id} is used twice`);
    ids.add(l.id);
    if (R.sign(l.time) <= 0) out.push(`leg ${l.id} takes no time`);
    if (l.kind === 'move') {
      if (!l.speed || R.sign(l.speed) <= 0 || R.sign(l.dist) <= 0) out.push(`leg ${l.id} must have a distance and a speed`);
      else if (!R.eq(R.mul(l.speed, l.time), l.dist)) out.push(`leg ${l.id}: speed × time is not its distance`);
      if (l.tone === 'taken' || l.tone === lastMove) out.push(`leg ${l.id}: moving legs alternate indigo and teal`);
      lastMove = l.tone === 'taken' ? lastMove : l.tone;
    } else {
      if (!R.isZero(l.dist) || l.speed !== null) out.push(`stop ${l.id} must cover no distance`);
      if (l.tone !== 'taken') out.push(`stop ${l.id} is drawn yellow`);
      if (i === 0 || i === legs.length - 1) out.push('a trip starts and ends moving');
      if (legs[i - 1]?.kind === 'stop') out.push('two stops in a row');
    }
    if (l.steps !== undefined) {
      if (legs.length !== 1) out.push('only a trip of one leg is drawn in steps');
      if (!Number.isInteger(l.steps) || l.steps < 2 || l.steps > 8 || !R.eq(l.time, R.q(l.steps))) out.push(`leg ${l.id}: its steps are not its time`);
    }
  });
  if (out.length > 0) return out;
  const D = legs.reduce((s, l) => R.add(s, l.dist), R.ZERO);
  const T = legs.reduce((s, l) => R.add(s, l.time), R.ZERO);

  // ── The drawing ────────────────────────────────────────────────────────────
  const layout = journeyLayout(scene);
  out.push(...layout.problems);
  let runD = R.ZERO;
  let runT = R.ZERO;
  for (const l of legs) {
    runD = R.add(runD, l.dist);
    runT = R.add(runT, l.time);
    const r = layout.road.get(l.id);
    const c = layout.clock.get(l.id);
    if (!r || !c) continue;
    // To scale: each leg ends where its running share of the strip says, within a pixel.
    if (Math.abs(r.x + r.w - (TRACK_X + (R.toNumber(runD) / R.toNumber(D)) * TRACK_W)) > 1) out.push(`leg ${l.id} is not to scale on the road`);
    if (Math.abs(c.x + c.w - (TRACK_X + (R.toNumber(runT) / R.toNumber(T)) * TRACK_W)) > 1) out.push(`leg ${l.id} is not to scale on the clock strip`);
  }
  // A speed written inside a leg must be readable there.
  for (const f of framesOf(scene)) {
    for (const w of f.write ?? []) {
      if (w.at.startsWith('speed:') && layout.speedFit.get(w.at) === 'none') out.push(`${w.at}: the speed does not fit inside its leg`);
    }
  }

  // The truth each place holds.
  const truth = (slot: string): Q | null => {
    if (slot === 'total:dist') return D;
    if (slot === 'total:time') return T;
    if (slot === 'avg') return R.div(D, T);
    const [kind, id] = slot.split(':');
    const l = legs.find((x) => x.id === id);
    if (!l) return null;
    if (kind === 'dist') return l.kind === 'move' ? l.dist : null;
    if (kind === 'time') return l.time;
    if (kind === 'speed') return l.speed;
    if (kind === 'piece') return l.steps ? R.div(l.dist, R.q(l.steps)) : null;
    return null;
  };
  const textOf = (slot: string, v: Q): string | null => {
    if (slot === 'total:time') return totalTimeText(v, u);
    const f = familyOf(slot);
    if (slot.startsWith('piece:')) return distText(v, u);
    return f === 'dist' ? distText(v, u) : f === 'time' ? timeText(v, u) : f === 'speed' ? speedText(v, u) : null;
  };
  /** The ways a child may read a value on this board. */
  const forms = (slot: string, v: Q): Q[] => (familyOf(slot) === 'time' ? timeForms(v, u.time) : [v]);

  // ── Moves ──────────────────────────────────────────────────────────────────
  const s: JourneyBoardState = emptyState();
  const givens = scene.givens.map((g) => {
    try { return R.parseDecimal(String(g)); } catch { return null; }
  }).filter((g): g is Q => !!g);
  const isGiven = (v: Q) => givens.some((g) => R.eq(g, v));
  const known: Q[] = [...givens, ...ALWAYS, R.q(legs.length), R.q(legs.filter((l) => l.kind === 'move').length)];
  const isKnown = (v: Q) => known.some((k) => R.eq(k, v));
  const onBoard = (fam: Family | null): Q[] => {
    const vals: Q[] = [];
    s.value.forEach((v, slot) => { if (v && (fam === null || familyOf(slot) === fam)) vals.push(...forms(slot, v)); });
    return vals;
  };
  const frames: Array<{ f: JourneyFrame; stage: number }> = [];
  scene.lines.forEach((line, stage) => line.frames.forEach((f) => frames.push({ f, stage })));
  if (frames.length === 0) out.push('the scene has no moves');
  let asks = 0;
  let rung: string | null = null;
  let ticked = false;
  const ledgers: string[] = [];

  frames.forEach(({ f, stage }, i) => {
    const at = `move ${i + 1}`;
    const check = scene.lines[stage].kind === 'check';
    if (i === 0 && !f.show) out.push('the first move shows the road');
    if (i > 0 && f.show) out.push(`${at}: the road is shown twice`);
    if (f.cut) {
      const l = legs.find((x) => x.id === f.cut);
      if (!l?.steps) out.push(`${at}: leg ${f.cut} has no steps to cut`);
      if (s.cut.has(f.cut)) out.push(`${at}: leg ${f.cut} is cut twice`);
    }

    // The ladder line: true, and every number in it on the board, given, or structural.
    let result: Q | null = null;
    if (f.ledger) {
      result = ledgerValue(f.ledger);
      if (!result) out.push(`${at}: the ladder line "${f.ledger}" is not true`);
      const lhs = f.ledger.split('=')[0];
      const avail = onBoard(null);
      for (const v of numbersIn(lhs)) {
        if (!isGiven(v) && !avail.some((w) => R.eq(w, v)) && !ALWAYS.some((w) => R.eq(w, v))) {
          out.push(`${at}: the ladder uses ${v.n}/${v.d}, which is not on the board or in the lesson`);
        }
      }
      if (ledgers.includes(f.ledger)) out.push(`${at}: the ladder line "${f.ledger}" is written twice`);
      ledgers.push(f.ledger);
      numbersIn(f.ledger).forEach((v) => known.push(v));
    }

    // Values written.
    const writtenNow: Q[] = [];
    for (const w of f.write ?? []) {
      const fam = familyOf(w.at);
      const want = truth(w.at);
      if (!fam || !want) { out.push(`${at}: nothing to write at ${w.at}`); continue; }
      if (w.at.startsWith('piece:') && !s.cut.has(w.at.slice(6)) && f.cut !== w.at.slice(6)) out.push(`${at}: ${w.at} is written before its leg is cut`);
      if (!w.value) {
        if (w.text !== '?') out.push(`${at}: ${w.at} has no value but says "${w.text}"`);
        if (s.value.get(w.at)) out.push(`${at}: ${w.at} goes back to "?"`);
        continue;
      }
      if (!R.eq(w.value, want)) out.push(`${at}: ${w.at} says ${w.text} but the trip makes it different`);
      const t = textOf(w.at, w.value);
      if (t === null || w.text !== t) out.push(`${at}: ${w.at} is written "${w.text}", not "${t}"`);
      // Where it comes from: the lesson, this move's sum, or the board already.
      const fromLesson = forms(w.at, w.value).some(isGiven);
      const fromSum = !!result && forms(w.at, w.value).some((v) => R.eq(v, result as Q));
      const copied = onBoard(fam).some((v) => R.eq(v, w.value as Q)) || (fam === 'speed' && onBoard('speed').some((v) => R.eq(v, w.value as Q)));
      if (!fromLesson && !fromSum && !copied) out.push(`${at}: ${w.text} at ${w.at} appears with no working`);
      writtenNow.push(w.value);
    }
    if (result && f.ledger && !f.tick && !writtenNow.some((v) => R.eq(v, result as Q) || timeForms(v, u.time).some((x) => R.eq(x, result as Q)))) {
      out.push(`${at}: the ladder line "${f.ledger}" does not record this move`);
    }

    // The child's turn, asked before this move.
    if (f.ask) {
      asks++;
      const a = f.ask;
      if (a.choices.length < 2 || a.choices.length > 4) out.push(`${at}: a turn has two to four choices`);
      if (!(a.answer >= 0 && a.answer < a.choices.length)) out.push(`${at}: the turn's answer is not a choice`);
      if (new Set(a.choices).size !== a.choices.length) out.push(`${at}: two choices are the same`);
      if (!a.ifNot.trim()) out.push(`${at}: a turn needs a kind line for a miss`);
      const right = evalExpr(a.choices[a.answer] ?? '');
      if (!right || !result || !R.eq(right, result)) out.push(`${at}: the turn's right choice is not what this move works out`);
      a.choices.forEach((c, k) => {
        if (k === a.answer) return;
        const v = evalExpr(c);
        if (v && result && R.eq(v, result)) out.push(`${at}: the other choice "${c}" works out the same`);
      });
    }

    // The token travels legs in order, only legs whose distance and time are on the board.
    const next = new Map(s.value);
    for (const w of f.write ?? []) next.set(w.at, w.value);
    if (f.drive) {
      if (check) out.push(`${at}: the check replays the trip, it does not drive a leg`);
      f.drive.forEach((id, k) => {
        const idx = legs.findIndex((l) => l.id === id);
        if (idx !== s.driven + k) out.push(`${at}: the token drives ${id} out of order`);
        const l = legs[idx];
        if (!l) return;
        const timeShown = !!next.get(`time:${l.id}`);
        const distShown = l.kind === 'stop' || !!next.get(`dist:${l.id}`);
        if (!timeShown || !distShown) out.push(`${at}: the token drives ${id} before its distance and time are on the board`);
      });
    }
    if (f.replay) {
      if (!check) out.push(`${at}: the trip runs again only in the check`);
      if (s.driven !== legs.length) out.push(`${at}: the trip runs again before it has run once`);
    }

    // Words.
    applyFrame(s, f, scene);
    onBoard(null).forEach((v) => known.push(v));
    const texts = [f.say, f.ask?.prompt, f.ask?.ifNot, ...Object.values(f.ask?.replies ?? {})];
    for (const t of texts) if (t && FORBIDDEN.test(t)) out.push(`${at}: "${t}" uses a word we never say to a child`);
    for (const v of numbersIn(f.say)) if (!isKnown(v)) out.push(`${at}: says ${v.n}/${v.d}, which is not on the board or in the lesson`);
    if (f.say.trim().length === 0) out.push(`${at}: says nothing`);

    // The ring and the tick.
    if (f.ring) {
      if (rung) out.push(`${at}: a second ring`);
      rung = f.ring;
      if (f.ring !== scene.answer.at) out.push(`${at}: the ring is not on the answer`);
      const v = s.value.get(f.ring);
      if (!v || !R.eq(v, scene.answer.value)) out.push(`${at}: the ring is on a place that does not show the answer`);
      if (check) out.push(`${at}: the ring belongs before the check`);
    }
    if (f.tick) {
      if (!f.ledger || !result) out.push(`${at}: a tick needs a true ladder line`);
      else if (!isGiven(result) && !onBoard(null).some((v) => R.eq(v, result as Q))) {
        out.push(`${at}: the check comes to a value that is neither given nor on the board`);
      }
      if (i !== frames.length - 1) out.push(`${at}: the tick must be the last move`);
      if (!f.replay) out.push(`${at}: the check runs the trip again`);
      ticked = true;
    }
  });

  if (s.driven !== legs.length) out.push('the token never finishes the trip');
  if (asks > 2) out.push(`${asks} turns: at most two`);
  if (!rung) out.push('nothing is ringed');
  if (!ticked) out.push('the scene does not end on a ticked check');
  if (scene.lines[scene.lines.length - 1]?.kind !== 'check') out.push('the last stage must be the check');
  const want = truth(scene.answer.at);
  if (!want || !R.eq(want, scene.answer.value)) out.push('the answer is not what its place holds');
  return out;
}
