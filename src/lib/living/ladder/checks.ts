/**
 * The unit ladder's truth rules (design/living-maths/boards/ratio-table-unit-ladder.md, B4).
 * `ladderProblems(scene)` lists everything wrong with a scene; an empty list means it may be
 * shown. Checked in the unit tests for every Grade 5 lesson the board serves, and again at
 * runtime before a scene is served. Exact fractions throughout. Client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { evalExpr, ledgerValue, numbersOf } from '../bar/arith';
import { LADDERS, UNIT_FACTORS, factorBetween, familyOf, rungIndex, stepFact, type UnitId } from '../units';
import { num } from '../ratio/format';
import { framesOf, phoneMisfits } from './board';
import type { LadderFrame, LadderScene } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;

/** One of this unit, in the family's smallest unit (1 km = 1000000 mm). */
function size(u: UnitId): Q {
  const lad = LADDERS[familyOf(u)];
  const smallest = lad.rungs[lad.rungs.length - 1].unit;
  return u === smallest ? R.ONE : R.q(factorBetween(u, smallest) as number);
}

interface Tok { rung: UnitId; value: Q }

export function ladderProblems(scene: LadderScene): string[] {
  const out: string[] = [];
  const lad = LADDERS[scene.family];
  if (!lad) return ['unknown ladder family'];

  // Rule 1: the rungs are the family's, big to small.
  if (scene.rungs.join(',') !== lad.rungs.map((r) => r.unit).join(',')) out.push('the rungs are not the family ladder, big to small');

  const frames = framesOf(scene);
  const toks = new Map<string, Tok>();
  const start = new Map<string, Tok>();
  const seen = new Map<string, Array<{ rung: UnitId; value: Q }>>();
  const known = new Set<string>();
  const addKnown = (v: Q | number) => { const t = typeof v === 'number' ? String(v) : num(v); if (t !== null) known.add(String(Number(t))); };
  for (const g of scene.givens) addKnown(g);
  UNIT_FACTORS.forEach((f) => addKnown(f));
  addKnown(1);
  const sayNums = (t: string) => numbersOf(t).map((x) => String(x));

  let asks = 0;
  let cardValue: Q | null = null;
  let countValue: Q | null = null;
  let glassesShown = 0;
  let leftShown = false;
  let ghostShown = false;
  let openShown = false;
  let working = false;
  const ringed: Array<{ ref: string; value: Q | null }> = [];
  const fl = scene.fill;
  const tidy = (v: Q, what: string) => { if (R.sign(v) <= 0 || num(v) === null) out.push(`${what} is not a tidy amount (${R.toNumber(v)})`); };

  frames.forEach((f: LadderFrame, i) => {
    const at = `frame ${i + 1}`;
    // Rule 11: before any working, only givens and unit facts are written.
    for (const t of f.place ?? []) {
      if (!lad.rungs.some((r) => r.unit === t.rung)) out.push(`${at}: token ${t.id} is on a rung of another family`);
      tidy(t.value, `${at}: token ${t.id}`);
      if (!working && !scene.givens.some((g) => R.eq(R.parseDecimal(String(g)), t.value))) out.push(`${at}: token ${t.id} (${num(t.value)}) is not a given`);
      toks.set(t.id, { rung: t.rung, value: t.value });
      start.set(t.id, { rung: t.rung, value: t.value });
      seen.set(t.id, [{ rung: t.rung, value: t.value }]);
      addKnown(t.value);
    }
    if (f.chip) {
      for (const x of numbersOf(f.chip)) if (!scene.givens.includes(x) && !UNIT_FACTORS.has(x) && x !== 1) out.push(`${at}: the chip writes ${x}, not a given`);
      sayNums(f.chip).forEach((x) => known.add(x));
    }
    if (f.fact) {
      if (f.fact.step < 0 || f.fact.step >= lad.steps.length || f.fact.text !== stepFact(scene.family, f.fact.step)) out.push(`${at}: the fact card "${f.fact.text}" is not the ladder's step`);
      sayNums(f.fact.text).forEach((x) => known.add(x));
    }
    // Rules 2 and 3: one rung per move, exact, the quantity never changes.
    if (f.move) {
      working = true;
      const m = f.move;
      const t = toks.get(m.token);
      if (!t) out.push(`${at}: moves a token that is not on the ladder`);
      else {
        const a = rungIndex(t.rung);
        const b = rungIndex(m.to);
        if (familyOf(m.to) !== scene.family || Math.abs(a - b) !== 1) out.push(`${at}: the move is not exactly one rung`);
        else {
          const f0 = R.q(lad.steps[Math.min(a, b)]);
          const down = b > a;
          if (m.op !== (down ? '×' : '÷')) out.push(`${at}: going ${down ? 'down' : 'up'} must ${down ? 'multiply' : 'divide'}`);
          if (!R.eq(m.factor, f0)) out.push(`${at}: the step's factor is ${R.toNumber(f0)}, not ${R.toNumber(m.factor)}`);
          const v = down ? R.mul(t.value, f0) : R.div(t.value, f0);
          if (!R.eq(v, m.value)) out.push(`${at}: ${num(t.value)} ${m.op} ${R.toNumber(f0)} is not ${num(m.value)}`);
          if (!R.eq(R.mul(m.value, size(m.to)), R.mul(t.value, size(t.rung)))) out.push(`${at}: the quantity changed in the move`);
        }
        tidy(m.value, `${at}: the moved token`);
        toks.set(m.token, { rung: m.to, value: m.value });
        seen.get(m.token)?.push({ rung: m.to, value: m.value });
        addKnown(m.value);
      }
    }
    // Rule 4: the check goes back one rung to where the token started.
    if (f.back) {
      const k = f.back;
      const t = toks.get(k.token);
      const s0 = start.get(k.token);
      if (!t || !s0) out.push(`${at}: the check copies a token that is not on the ladder`);
      else {
        const a = rungIndex(t.rung);
        const b = rungIndex(k.to);
        if (Math.abs(a - b) !== 1) out.push(`${at}: the check does not move one rung`);
        else {
          const f0 = R.q(lad.steps[Math.min(a, b)]);
          const v = b > a ? R.mul(t.value, f0) : R.div(t.value, f0);
          if (k.op !== (b > a ? '×' : '÷') || !R.eq(k.factor, f0) || !R.eq(v, k.value)) out.push(`${at}: the check's sum is not true`);
        }
        if (k.to !== s0.rung || !R.eq(k.value, s0.value)) out.push(`${at}: the check does not come back to where the token started`);
        addKnown(k.value);
      }
    }
    // Rule 5: join on one rung, the exact sum.
    if (f.join) {
      working = true;
      const parts = f.join.tokens.map((id) => toks.get(id));
      if (parts.some((p) => !p)) out.push(`${at}: joins a token that is not on the ladder`);
      else {
        const ps = parts as Tok[];
        if (ps.some((p) => p.rung !== ps[0].rung) || f.join.into.rung !== ps[0].rung) out.push(`${at}: the join's parts are not all on one rung`);
        const sum = ps.reduce((a, p) => R.add(a, p.value), R.ZERO);
        if (!R.eq(sum, f.join.into.value)) out.push(`${at}: the joined value is not the sum of its parts`);
      }
      for (const id of f.join.tokens) toks.delete(id);
      toks.set(f.join.into.id, { rung: f.join.into.rung, value: f.join.into.value });
      seen.set(f.join.into.id, [{ rung: f.join.into.rung, value: f.join.into.value }]);
      addKnown(f.join.into.value);
    }
    // Rule 5b (Grade 4): a split keeps its rung and its exact amount: whole units and less than one more.
    let splitFrom: Q | null = null;
    if (f.split) {
      working = true;
      const t = toks.get(f.split.token);
      const [whole, part] = f.split.into;
      if (!t) out.push(`${at}: splits a token that is not on the ladder`);
      else {
        splitFrom = t.value;
        if (whole.rung !== t.rung || part.rung !== t.rung) out.push(`${at}: the split's parts are not on the token's rung`);
        if (!R.eq(R.add(whole.value, part.value), t.value)) out.push(`${at}: the split's parts do not make the token`);
        if (whole.value.d !== 1 || R.sign(whole.value) <= 0) out.push(`${at}: the split's first part is not whole units`);
        if (R.sign(part.value) <= 0 || R.cmp(part.value, R.ONE) >= 0) out.push(`${at}: the split's second part is not less than one unit`);
      }
      toks.delete(f.split.token);
      for (const p of f.split.into) {
        tidy(p.value, `${at}: token ${p.id}`);
        toks.set(p.id, { rung: p.rung, value: p.value });
        seen.set(p.id, [{ rung: p.rung, value: p.value }]);
        addKnown(p.value);
      }
    }
    // Rule 7: containers.
    if (f.fill) {
      if (!fl) out.push(`${at}: fills glasses with no containers strip`);
      else {
        if (f.fill.glasses !== undefined) {
          if (f.fill.glasses !== fl.glasses) out.push(`${at}: shades ${f.fill.glasses} glasses, not ${fl.glasses}`);
          glassesShown = f.fill.glasses;
          addKnown(glassesShown);
          addKnown(R.mul(fl.glass, R.q(glassesShown)));
        }
        if ((f.fill.left || f.fill.ghost) && fl.route !== 'leftover') out.push(`${at}: a leftover or ghost glass on a route with nothing left`);
        if ((f.fill.open || f.fill.perLitre) && fl.route !== 'perLitre') out.push(`${at}: opens a litre on a route that does not work per litre`);
        if (f.fill.left) { leftShown = true; addKnown(fl.left); }
        if (f.fill.ghost) { ghostShown = true; addKnown(R.mul(fl.glass, R.q(fl.glasses + 1))); }
        if (f.fill.open) { openShown = true; if (fl.perLitre) addKnown(fl.perLitre); }
      }
    }
    // Rule 9: notes evaluate to what they become.
    if (f.note) {
      const sides = f.note.split('=');
      if (sides.length === 2) {
        const l = evalExpr(sides[0]);
        const r = evalExpr(sides[1]);
        if (!l || !r || !R.eq(l, r)) out.push(`${at}: the note "${f.note}" is not true`);
      } else {
        const v = evalExpr(f.note);
        const becomes = f.move?.value ?? f.join?.into.value;
        if (!v || !becomes || !R.eq(v, becomes)) out.push(`${at}: the note "${f.note}" does not become the value it moves to`);
      }
      sayNums(f.note).forEach((x) => known.add(x));
    }
    if (f.card) {
      tidy(f.card.value, `${at}: the card`);
      const nums = numbersOf(f.card.text);
      if (!nums.some((x) => R.eq(R.parseDecimal(String(x)), f.card!.value))) out.push(`${at}: the card does not show its value`);
      cardValue = f.card.value;
      sayNums(f.card.text).forEach((x) => known.add(x));
    }
    if (f.count) {
      if (!fl || !R.eq(f.count.value, R.q(fl.glasses)) || glassesShown !== fl.glasses) out.push(`${at}: the count is not the glasses shaded`);
      countValue = f.count.value;
      sayNums(f.count.text).forEach((x) => known.add(x));
    }
    if (f.ledger) {
      const v = ledgerValue(f.ledger);
      if (!v) out.push(`${at}: the ledger line "${f.ledger}" is not a true sum`);
      else {
        const board = new Set<string>();
        for (const t of Array.from(toks.values())) board.add(num(t.value) ?? '');
        if (f.back) board.add(num(f.back.value) ?? '');
        if (splitFrom) board.add(num(splitFrom) ?? '');
        if (cardValue) board.add(num(cardValue) ?? '');
        if (countValue) board.add(num(countValue) ?? '');
        if (fl) {
          board.add(num(fl.whole) ?? '');
          if (glassesShown) board.add(num(R.mul(fl.glass, R.q(glassesShown))) ?? '');
          if (leftShown) board.add(num(fl.left) ?? '');
          if (ghostShown) board.add(num(R.mul(fl.glass, R.q(fl.glasses + 1))) ?? '');
          if (openShown) board.add('1000');
        }
        const operands = numbersOf(f.ledger.split('=')[0]).map((x) => String(x));
        const records = board.has(num(v) ?? '') || operands.includes(num(scene.answer.value) ?? '');
        if (!records) out.push(`${at}: the ledger line "${f.ledger}" does not record anything on the board`);
      }
      sayNums(f.ledger).forEach((x) => known.add(x));
    }
    if (f.ring) {
      for (const ref of f.ring) {
        let value: Q | null = null;
        if (ref === 'card') value = cardValue;
        else if (ref === 'count') value = countValue;
        else if (ref.startsWith('token:')) value = toks.get(ref.slice(6))?.value ?? null;
        else out.push(`${at}: rings "${ref}", which is not a token, the card or the count`);
        ringed.push({ ref, value });
      }
    }
    if (scene.group) { addKnown(scene.group.count); addKnown(scene.group.block); addKnown(scene.group.whole); }

    // Rule 12: the turns.
    if (f.ask) {
      asks++;
      const a = f.ask;
      if (a.answer < 0 || a.answer >= a.choices.length) out.push(`${at}: the turn's right choice is not one of its choices`);
      if (new Set(a.choices).size !== a.choices.length) out.push(`${at}: the turn repeats a choice`);
      for (const t of [a.prompt, a.ifNot, ...Object.values(a.replies ?? {})]) if (FORBIDDEN.test(t)) out.push(`${at}: the turn says a word a child must never hear`);
      const right = a.choices[a.answer];
      const others = a.choices.filter((_, k) => k !== a.answer);
      const direction = a.choices.every((c) => c === 'Smaller' || c === 'Bigger');
      const nextMove = frames.slice(i).find((x) => x.move)?.move;
      if (direction) {
        if (!nextMove) out.push(`${at}: a bigger-or-smaller turn with no move after it`);
        else {
          if ((right === 'Smaller') !== (nextMove.op === '÷')) out.push(`${at}: the turn's right choice sends the number the wrong way`);
          for (const [k, lop] of Object.entries(a.lopsided ?? {})) {
            if (Number(k) === a.answer) out.push(`${at}: the right choice has a lopsided picture`);
            const t = lop.token;
            if (t) {
              const from = frames.slice(0, i + 1).reduce<Tok | null>((acc, x) => {
                for (const p of x.place ?? []) if (p.id === nextMove.token) acc = { rung: p.rung, value: p.value };
                return acc;
              }, null);
              const wrong = from ? (nextMove.op === '÷' ? R.mul(from.value, nextMove.factor) : R.div(from.value, nextMove.factor)) : null;
              if (!wrong || !R.eq(wrong, t.value) || R.eq(t.value, nextMove.value)) out.push(`${at}: the lopsided number is not the other way round`);
            }
          }
        }
      } else if (f.fact && a.choices.every((c) => /^\d+$/.test(c))) {
        const f0 = lad.steps[f.fact.step];
        if (Number(right) !== f0 || others.some((c) => Number(c) === f0)) out.push(`${at}: the fact turn's right choice is not the step's factor`);
      } else if (f.fill?.ghost && fl) {
        if (Number(right) !== fl.glasses || others.some((c) => Number(c) === fl.glasses)) out.push(`${at}: the glasses turn's right choice is not the glasses that fill`);
        for (const [k, lop] of Object.entries(a.lopsided ?? {})) {
          if (Number(k) === a.answer || !lop.ghost || Number(a.choices[Number(k)]) !== fl.glasses + 1) out.push(`${at}: the lopsided ghost is not the next glass`);
        }
      } else if (f.fill?.open && fl?.perLitre) {
        const k0 = fl.perLitre;
        if (Number(right) !== k0 || others.some((c) => Number(c) * R.toNumber(fl.glass) === 1000)) out.push(`${at}: the per-litre turn's right choice is not the glasses in a litre`);
      } else if (f.note?.includes('=') && fl) {
        const target = R.div(fl.whole, fl.glass);
        const rv = evalExpr(right);
        if (!rv || !R.eq(rv, target) || others.some((c) => { const v = evalExpr(c); return !v || R.eq(v, target); })) out.push(`${at}: the share turn's right choice is not the same sum`);
      } else out.push(`${at}: a turn the checks cannot verify`);
      sayNums(a.prompt).forEach((x) => known.add(x));
      for (const c of a.choices) sayNums(c).forEach((x) => known.add(x));
    }

    // Rule 11: every number said is known by now; no forbidden word.
    if (FORBIDDEN.test(f.say)) out.push(`${at}: says a word a child must never hear`);
    for (const x of sayNums(f.say)) if (!known.has(x)) out.push(`${at}: says ${x}, which is not on the board, a given or a unit fact`);
  });

  if (asks > 2) out.push(`${asks} turns (at most 2)`);
  if (asks === 0) out.push('no turn for the child');

  // Rule 6: the grouping strip.
  const g = scene.group;
  if (g) {
    if (!R.eq(R.mul(g.block, R.q(g.count)), g.whole)) out.push('the grouping strip: block × count is not the whole');
    const f0 = factorBetween(g.big, g.unit);
    if (f0 === null || !R.eq(g.block, R.q(f0))) out.push('the grouping strip: a block is not one big unit');
    const twin = Array.from(seen.values()).some((path) => path.some((p) => p.rung === g.unit && R.eq(p.value, g.whole)) && path.some((p) => p.rung === g.big && R.eq(p.value, R.q(g.count))));
    if (!twin) out.push('the grouping strip does not match the conversion');
  }
  // Rule 7: the fill strip's sums.
  if (fl) {
    if (!R.eq(R.add(R.mul(fl.glass, R.q(fl.glasses)), fl.left), fl.whole)) out.push('the fill strip: glasses × glass + left is not the whole');
    if (R.sign(fl.left) < 0 || R.cmp(fl.left, fl.glass) >= 0) out.push('the fill strip: the leftover is not less than a glass');
    if ((fl.route === 'leftover') !== (R.sign(fl.left) > 0)) out.push('the fill strip: the route and the leftover disagree');
    if (fl.route === 'leftover' && !(R.cmp(R.mul(fl.glass, R.q(fl.glasses + 1)), fl.whole) > 0)) out.push('the fill strip: the ghost glass would fit');
    if (fl.route === 'perLitre') {
      if (!fl.perLitre || !fl.litres || fl.perLitre * R.toNumber(fl.glass) !== 1000 || fl.glasses !== fl.litres * fl.perLitre || !R.eq(fl.whole, R.q(fl.litres * 1000))) out.push('the fill strip: the litres and glasses per litre do not make the glasses');
    }
    const ml = Array.from(seen.values()).some((path) => path.some((p) => p.rung === 'ml' && R.eq(p.value, fl.whole)));
    if (!ml) out.push('the fill strip is not the millilitres on the ladder');
    if (glassesShown !== fl.glasses) out.push('the glasses that fill are never shaded');
  }

  // Rule 10: the answer is ringed and has its value.
  const ans = ringed.find((r) => r.ref === scene.answer.at);
  if (!ans) out.push('the answer is never ringed');
  else if (!ans.value || !R.eq(ans.value, scene.answer.value)) out.push('the ringed value is not the answer');
  if (scene.answer.unit !== 'glasses' && scene.answer.at === 'card') {
    const tk = toks.get('a');
    if (!tk || tk.rung !== scene.answer.unit || !R.eq(tk.value, scene.answer.value)) out.push('the answer card does not match the token');
  }

  // The check stage ends on a tick.
  const checkStage = scene.lines.find((l) => l.kind === 'check');
  if (scene.shape !== 'prelude' && !checkStage) out.push('no check');
  if (checkStage) {
    const lastF = checkStage.frames[checkStage.frames.length - 1];
    if (!lastF?.tick || !lastF.ledger) out.push('the check does not end on a ticked sum');
  }

  // Rule 13: it fits a phone.
  out.push(...phoneMisfits(scene));
  return out;
}
