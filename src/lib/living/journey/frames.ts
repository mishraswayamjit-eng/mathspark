/**
 * The frame rules every journey scene keeps, whichever picture it draws (one trip on a
 * road, or two movers sharing a road): see frameProblems. Split out so the one-trip rules
 * (checks.ts) and the two-mover rules (pair.ts) share them without importing each other.
 * Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { evalExpr, ledgerValue, numbersIn, timeForms } from './arith';
import { applyFrame, emptyState, type JourneyBoardState } from './board';
import type { JourneyFrame, JourneyScene } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;

/** Structural numbers a scene may use without writing them: halves, minutes in an hour, metres in a km. */
const ALWAYS = [1, 2, 60, 100, 1000, 3600].map((n) => R.q(n));

export type Family = 'dist' | 'time' | 'speed';

/** How a board variant (one trip, or two movers) tells the frame rules what its places hold. */
export interface SlotModel {
  truth: (slot: string) => Q | null;
  textOf: (slot: string, v: Q) => string | null;
  family: (slot: string) => Family | null;
  /** Counts a child may hear without them being written (how many legs). */
  extraKnown: Q[];
  /** Problems with what this frame sets moving (legs driven, phases run), given the board before it and the values after it. */
  motion: (f: JourneyFrame, s: JourneyBoardState, next: Map<string, Q | null>, at: string) => string[];
  /** How many legs or phases make the whole trip (the token must finish them all). */
  steps: number;
}

/**
 * The rules every journey scene's moves keep, whatever it draws: values true and written the
 * board's way, worked out before they appear, ladder lines true, turns sound, words kind, one
 * ring on the answer and a ticked check at the end after the whole trip runs again.
 */
export function frameProblems(scene: JourneyScene, model: SlotModel): string[] {
  const out: string[] = [];
  const u = scene.units;
  const { truth, textOf } = model;
  const familyOf = model.family;
  /** The ways a child may read a value on this board. */
  const forms = (slot: string, v: Q): Q[] => (familyOf(slot) === 'time' ? timeForms(v, u.time) : [v]);
  const s: JourneyBoardState = emptyState();
  const givens = scene.givens.map((g) => {
    try { return R.parseDecimal(String(g)); } catch { return null; }
  }).filter((g): g is Q => !!g);
  const isGiven = (v: Q) => givens.some((g) => R.eq(g, v));
  const known: Q[] = [...givens, ...ALWAYS, ...model.extraKnown];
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
      const l = scene.legs.find((x) => x.id === f.cut);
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

    // The token travels legs (or phases) in order, only once what it needs is on the board.
    const next = new Map(s.value);
    for (const w of f.write ?? []) next.set(w.at, w.value);
    if ((f.drive || f.run) && check) out.push(`${at}: the check replays the trip, it does not drive a leg`);
    out.push(...model.motion(f, s, next, at));
    if (f.replay) {
      if (!check) out.push(`${at}: the trip runs again only in the check`);
      if (s.driven !== model.steps) out.push(`${at}: the trip runs again before it has run once`);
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

  if (s.driven !== model.steps) out.push('the token never finishes the trip');
  if (asks > 2) out.push(`${asks} turns: at most two`);
  if (!rung) out.push('nothing is ringed');
  if (!ticked) out.push('the scene does not end on a ticked check');
  if (scene.lines[scene.lines.length - 1]?.kind !== 'check') out.push('the last stage must be the check');
  const want = truth(scene.answer.at);
  if (!want || !R.eq(want, scene.answer.value)) out.push('the answer is not what its place holds');
  return out;
}
