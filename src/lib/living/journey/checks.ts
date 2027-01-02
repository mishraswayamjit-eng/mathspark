/**
 * Truth rules for a journey scene. Empty means the scene may be shown. They run in the
 * unit tests over every question the board accepts, and again in the registry before a
 * child sees a scene (src/lib/living/registry.ts).
 *
 * The trip: every moving leg has distance = speed × time exactly; a stop has no
 * distance and some time; legs start and end moving; a stepped leg is the only leg and
 * lasts exactly its number of steps. A stop the question leaves out (excluded) is only ever
 * a stop, only in an average, and takes no room on the clock strip and no part of the total
 * time. A unit change has one leg whose speed is the story's speed times the exact factor
 * (a "pure" change follows it for one whole hour); a train's leg covers its own length (and
 * the platform's, when there is one). Two movers have their own rules (pair.ts).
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
import { distText, num, speedText, timeText, totalTimeText } from './arith';
import { TRACK_W, TRACK_X, framesOf, journeyLayout } from './board';
import { midText, midUnit, speedFactor, speedUnitText } from './convert';
import { frameProblems, type Family } from './frames';
import { pairProblems } from './pair';
import type { JourneyScene } from './types';

function familyOf(slot: string): Family | null {
  if (slot.startsWith('dist:') || slot === 'total:dist') return 'dist';
  if (slot.startsWith('time:') || slot === 'total:time') return 'time';
  if (slot.startsWith('speed:') || slot.startsWith('piece:') || slot === 'avg' || slot.startsWith('conv:')) return 'speed';
  return null;
}

export function journeyProblems(scene: JourneyScene): string[] {
  if (scene.pair) return pairProblems(scene);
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
    if (l.excluded && l.kind !== 'stop') out.push(`leg ${l.id}: only a stop can be left out of the time`);
    if (l.steps !== undefined) {
      if (legs.length !== 1) out.push('only a trip of one leg is drawn in steps');
      if (!Number.isInteger(l.steps) || l.steps < 2 || l.steps > 8 || !R.eq(l.time, R.q(l.steps))) out.push(`leg ${l.id}: its steps are not its time`);
    }
  });
  if (legs.some((l) => l.excluded) && scene.answer.at !== 'avg') out.push('a stop is left out of the time only in an average');
  // Another mover at one steady speed: the same whole distance in the same whole time, so its speed is the average.
  const tw = scene.twin;
  if (tw) {
    const D = legs.reduce((s, l) => R.add(s, l.dist), R.ZERO);
    if (!R.eq(tw.dist, D)) out.push(`${tw.name} does not cover the trip's whole distance`);
    if (scene.answer.at !== 'avg') out.push(`${tw.name}'s steady speed is the trip's average speed: the ring must be on it`);
    if (legs.filter((l) => l.kind === 'move').length < 2) out.push(`${tw.name} keeps pace with a trip of two parts or more`);
    if (legs.some((l) => l.excluded)) out.push(`${tw.name} takes the same whole time: no stop is left out`);
  }
  // A speed changed from another unit: one leg, and its speed is exactly the given one times the units' factor.
  const cv = scene.convert;
  if (cv) {
    const f = speedFactor(cv.unit, { dist: u.dist, time: u.time });
    if (legs.length !== 1 || !f || R.eq(f, R.ONE)) out.push('a change of unit belongs to one leg, between two different units');
    else if (!legs[0].speed || !R.eq(legs[0].speed, R.mul(cv.from, f))) out.push('the changed speed is not the given speed in the trip\'s units');
    // Exactly one hour, in the trip's own time unit (1 h, or 3600 s when the speed is wanted per second).
    const HOUR: Record<string, number> = { h: 1, min: 60, s: 3600 };
    if (cv.pure && (!(u.time in HOUR) || !R.eq(legs[0]?.time ?? R.ZERO, R.q(HOUR[u.time])))) out.push('changing the unit alone follows the speed for exactly one hour');
  }
  // A train passing a pole or a man travels its own length.
  // A train crossing a platform, bridge or tunnel travels its own length plus the other.
  const cr = scene.cross;
  if (cr && (legs.length !== 1 || legs[0].kind !== 'move' || !R.eq(legs[0].dist, R.add(cr.length, cr.other)) || R.sign(cr.other) <= 0 || scene.train)) {
    out.push('a train crossing a platform, bridge or tunnel travels its own length plus the other');
  }
  // When the other length is asked, the scene stops at the whole distance: it never writes the answer itself.
  if (cr?.find && scene.answer.at !== 'dist:L1') out.push('a crossing whose other length is asked rings the whole distance moved');
  // The same speed as a sample the story gives: one leg whose speed is the sample's distance over its time,
  // and the sample's numbers are ones the lesson told the child.
  const sm = scene.sample;
  if (sm) {
    const l0 = legs[0];
    if (legs.length !== 1 || l0.kind !== 'move' || !l0.speed || R.sign(sm.dist) <= 0 || R.sign(sm.time) <= 0
      || !R.eq(l0.speed, R.div(sm.dist, sm.time)) || scene.convert || scene.train || scene.cross) {
      out.push('a trip at the speed of a sample has one leg whose speed is the sample\'s distance over its time');
    }
    if (sm.hours && (u.time !== 'min' || !R.eq(legs[0]?.time ?? R.ZERO, R.mul(sm.hours, R.q(60))))) out.push('the asked hours are not the leg\'s minutes');
    if (![sm.dist, sm.time].every((v) => scene.givens.some((g) => Math.abs(g - R.toNumber(v)) < 1e-9))) out.push('the sample\'s distance and time are not ones the lesson gave');
  }
  if (scene.train && (legs.length !== 1 || legs[0].kind !== 'move' || !R.eq(legs[0].dist, scene.train.length))) {
    out.push('a train passing a pole or a man travels exactly its own length');
  }
  if (out.length > 0) return out;
  const D = legs.reduce((s, l) => R.add(s, l.dist), R.ZERO);
  // A stop the question leaves out is in neither the total time nor the clock strip.
  const T = legs.reduce((s, l) => (l.excluded ? s : R.add(s, l.time)), R.ZERO);

  // ── The drawing ────────────────────────────────────────────────────────────
  const layout = journeyLayout(scene);
  out.push(...layout.problems);
  let runD = R.ZERO;
  let runT = R.ZERO;
  for (const l of legs) {
    runD = R.add(runD, l.dist);
    if (!l.excluded) runT = R.add(runT, l.time);
    const r = layout.road.get(l.id);
    const c = layout.clock.get(l.id);
    if (!r || !c) continue;
    // To scale: each leg ends where its running share of the strip says, within a pixel.
    if (Math.abs(r.x + r.w - (TRACK_X + (R.toNumber(runD) / R.toNumber(D)) * TRACK_W)) > 1) out.push(`leg ${l.id} is not to scale on the road`);
    if (Math.abs(c.x + c.w - (TRACK_X + (R.toNumber(runT) / R.toNumber(T)) * TRACK_W)) > 1) out.push(`leg ${l.id} is not to scale on the clock strip`);
    if (l.excluded && c.w !== 0) out.push(`stop ${l.id} is left out of the time but takes room on the clock strip`);
  }
  // A speed written inside a leg must be readable there.
  for (const f of framesOf(scene)) {
    for (const w of f.write ?? []) {
      if (w.at.startsWith('speed:') && layout.speedFit.get(w.at) === 'none') out.push(`${w.at}: the speed does not fit inside its leg`);
    }
  }

  // The truth each place holds.
  const truth = (slot: string): Q | null => {
    if (slot === 'conv:from') return cv ? cv.from : null;
    if (slot === 'conv:mid') {
      const f = cv && speedFactor(cv.unit, midUnit(cv.unit, { dist: u.dist, time: u.time }));
      return cv && f ? R.mul(cv.from, f) : null;
    }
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
    if (slot === 'conv:from') return cv && num(v) !== null ? `${num(v)} ${speedUnitText(cv.unit)}` : null;
    if (slot === 'conv:mid') return cv ? midText(v, midUnit(cv.unit, { dist: u.dist, time: u.time })) : null;
    if (slot === 'total:time') return totalTimeText(v, u);
    const f = familyOf(slot);
    if (slot.startsWith('piece:')) return distText(v, u);
    return f === 'dist' ? distText(v, u) : f === 'time' ? timeText(v, u) : f === 'speed' ? speedText(v, u) : null;
  };
  out.push(...frameProblems(scene, {
    truth,
    textOf,
    family: familyOf,
    extraKnown: [R.q(legs.length), R.q(legs.filter((l) => l.kind === 'move').length)],
    motion: (f, s, next, at) => {
      const p: string[] = [];
      if (f.run) p.push(`${at}: a trip of one mover has no phases to run`);
      if (!f.drive) return p;
      f.drive.forEach((id, k) => {
        const idx = legs.findIndex((l) => l.id === id);
        if (idx !== s.driven + k) p.push(`${at}: the token drives ${id} out of order`);
        const l = legs[idx];
        if (!l) return;
        const timeShown = !!next.get(`time:${l.id}`);
        const distShown = l.kind === 'stop' || !!next.get(`dist:${l.id}`);
        if (!timeShown || !distShown) p.push(`${at}: the token drives ${id} before its distance and time are on the board`);
      });
      return p;
    },
    steps: legs.length,
  }));
  return out;
}
