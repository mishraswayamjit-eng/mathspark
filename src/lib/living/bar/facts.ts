/**
 * Truth rules for what a money or mixed scene claims (BarScene.facts): the interest year strip,
 * per-cent bars on a stated base, ages that move together, two average tapes, a sum with a gap
 * (design/living-maths/boards/money.md B4 and C4; counting-boxes.md part 2). They run inside
 * barProblems, after the board's own rules (values, notes, ledger, words, ring, check), so every
 * value written is already its size times its scale; these check that the picture says what
 * the maths says. Empty means fine. Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { ledgerValue, num, numbersOf } from './arith';
import { framesOf, perUnitOf } from './board';
import type { BarDef, BarFrame, BarScene, PairFact, SpendFact, TwoTimesFact } from './types';

function barOf(scene: BarScene, id: string | undefined): BarDef | undefined {
  return id === undefined ? undefined : scene.bars.find((b) => b.id === id);
}

/** How many parts a bar stands for (a gap counts as the parts it hides). */
function partCount(bar: BarDef): number {
  return bar.parts.reduce((n, p) => n + (p.gap ?? 1), 0);
}

function units(bar: BarDef): Q {
  return bar.parts.reduce((s, p) => R.add(s, p.units), R.ZERO);
}

function value(scene: BarScene, bar: BarDef): Q {
  return R.mul(units(bar), perUnitOf(scene, bar.id));
}

/** All the plain parts (not gaps) of a bar are the same size. */
function equalParts(bar: BarDef): boolean {
  const plain = bar.parts.filter((p) => p.gap === undefined);
  return plain.every((p) => R.eq(p.units, plain[0].units));
}

const FORMULA = /^\s*([\d.]+)\s*×\s*([\d.]+)\s*×\s*([\d.]+)\s*÷\s*100\s*=\s*([\d.]+)\s*$/;

export function factProblems(scene: BarScene): string[] {
  const out: string[] = [];
  const f = scene.facts;
  if (!f) return out;
  const frames = framesOf(scene);

  // ── Simple interest ────────────────────────────────────────────────────────
  (f.interest ?? []).forEach((acc, i) => {
    const at = `account ${i + 1}`;
    const year = R.div(R.mul(acc.deposit, acc.rate), R.q(100));
    if (R.sign(acc.deposit) <= 0 || R.sign(acc.rate) <= 0) out.push(`${at}: a deposit and a rate must be positive`);
    if (acc.years !== undefined && acc.interest !== undefined) {
      if (!Number.isInteger(acc.years) || acc.years < 1) out.push(`${at}: the years must be a whole number`);
      if (!R.eq(R.mul(year, R.q(acc.years)), acc.interest)) out.push(`${at}: ${acc.years} years of one year's interest is not the interest`);
    }
    if (acc.amount !== undefined && (acc.interest === undefined || !R.eq(acc.amount, R.add(acc.deposit, acc.interest)))) {
      out.push(`${at}: the amount is not the deposit and the interest together`);
    }
    if (acc.parts) {
      // Number round three: the interest is the story's two parts, put together first.
      const [x, y] = acc.parts;
      const line = `${num(x)} + ${num(y)} = ${num(acc.interest ?? R.ZERO)}`;
      const first = frames.findIndex((fr) => (fr.write ?? []).some((w) => w.value && acc.interest && R.eq(w.value, acc.interest)));
      if (acc.interest === undefined || !R.eq(R.add(x, y), acc.interest)) out.push(`${at}: the two parts do not make the interest`);
      else if (first < 0 || frames[first].ledger !== line) out.push(`${at}: the interest is not first written as its two parts together ("${line}")`);
    }
    const hb = barOf(scene, acc.hundreds);
    if (acc.hundreds !== undefined) {
      if (!hb) out.push(`${at}: no bar ${acc.hundreds} for the hundreds`);
      else {
        const h = partCount(hb);
        if (!R.eq(perUnitOf(scene, hb.id), R.q(100)) || !hb.parts.every((p) => R.eq(p.units, R.q(p.gap ?? 1)))) {
          out.push(`${at}: every part of the deposit must be one hundred rupees`);
        }
        if (!R.eq(R.q(h * 100), acc.deposit)) out.push(`${at}: ${h} hundreds is not the deposit`);
        if (!hb.tags) out.push(`${at}: the hundreds carry no earn tags`);
        else if (!R.eq(hb.tags.value, acc.rate)) out.push(`${at}: each hundred must earn the rate, not ${R.toNumber(hb.tags.value)}`);
        // Hundreds × the rate = one year's interest.
        if (!R.eq(R.mul(R.q(h), acc.rate), year)) out.push(`${at}: the hundreds and the rate do not make one year's interest`);
      }
    }
    const sb = barOf(scene, acc.strip);
    if (acc.strip !== undefined) {
      if (!sb) out.push(`${at}: no bar ${acc.strip} for the years`);
      else {
        // Every block is one year; a run drawn short stands for that many whole blocks.
        const size = sb.parts.find((p) => p.gap === undefined)?.units ?? R.ZERO;
        const blocks = sb.parts.every((p) => p.gap === undefined || (Number.isInteger(p.gap) && R.eq(p.units, R.mul(size, R.q(p.gap)))));
        if (!equalParts(sb) || !blocks) out.push(`${at}: the year blocks are not equal`);
        const one = R.mul(size, perUnitOf(scene, sb.id));
        if (!R.eq(one, year)) out.push(`${at}: a year block is not one year's interest`);
        if (acc.years !== undefined && partCount(sb) !== acc.years) out.push(`${at}: ${partCount(sb)} year blocks for ${acc.years} years`);
        if (acc.interest !== undefined && !R.eq(value(scene, sb), acc.interest)) out.push(`${at}: the year blocks do not make the interest`);
      }
    }
  });
  if (f.interest) {
    // The rule P × R × T ÷ 100 is a check, never working: only in the check stage, and true.
    scene.lines.forEach((line, l) => line.frames.forEach((fr) => {
      const m = fr.ledger ? FORMULA.exec(fr.ledger) : null;
      if (!m) return;
      if (line.kind !== 'check') out.push(`the rule "${fr.ledger}" is written as working, not as the check`);
      const fits = (f.interest ?? []).some((a) => a.years !== undefined && a.interest !== undefined
        && Number(m[1]) === R.toNumber(a.deposit) && Number(m[2]) === R.toNumber(a.rate) && Number(m[3]) === a.years
        && Number(m[4]) === R.toNumber(a.interest));
      if (!fits || !ledgerValue(fr.ledger as string)) out.push(`the rule "${fr.ledger}" does not match the account`);
      void l;
    }));
    // A rate answer is what each hundred earns, said as "each 100 … a year".
    if (scene.answer.brace.startsWith('chip:')) {
      const chip = scene.chips?.find((c) => 'chip:' + c.id === scene.answer.brace);
      if (chip?.suffix.trim().startsWith('%')) {
        if (!(f.interest ?? []).some((a) => R.eq(a.rate, scene.answer.value))) out.push('the rate ringed is not what each hundred earns');
        const ring = frames.find((fr) => fr.ring === scene.answer.brace);
        if (!ring || !/\beach\b/i.test(ring.say) || !/\b100\b/.test(ring.say) || !/a year/i.test(ring.say)) {
          out.push('the rate must be said as what each 100 rupees earns a year');
        }
      }
    }
  }

  // ── Two accounts put together ──────────────────────────────────────────────
  if (f.combine) {
    const [a, b] = f.interest ?? [];
    const chip = frames.filter((fr) => fr.chip?.id === f.combine?.chip).pop()?.chip;
    if (!a?.interest || !b?.interest || (f.interest ?? []).length !== 2) out.push('putting accounts together needs two accounts with their interest');
    else if (!chip) out.push(`the chip ${f.combine.chip} for the two accounts is never written`);
    else {
      const want = f.combine.sym === '+' ? R.add(a.interest, b.interest) : R.sub(a.interest, b.interest);
      if (R.sign(want) <= 0 || !R.eq(chip.value, want)) out.push(`the two accounts make ${R.toNumber(want)}, not ${R.toNumber(chip.value)}`);
    }
    // Round three (number-round3.md): everything that comes back from both banks.
    const { deposits, amount } = f.combine;
    if (deposits !== undefined || amount !== undefined) {
      const at = (id: string) => frames.findIndex((fr) => fr.chip?.id === id);
      const mv = amount === undefined ? undefined : frames.filter((fr) => fr.chip?.id === amount).pop()?.chip?.value;
      if (deposits === undefined || amount === undefined || f.combine.sym !== '+') {
        out.push('everything back needs both deposits, the amount chip, and the interest put together');
      } else if (a?.interest && b?.interest && chip) {
        // N1: the deposits are the two accounts' deposits together, written as working (in the
        // ledger, before the amount) exactly as "deposit + deposit = both".
        // The amount chip is first written with the deposits alone (they come back first).
        const sumLine = `${num(a.deposit)} + ${num(b.deposit)} = ${num(deposits)}`;
        const depAt = frames.findIndex((fr) => fr.ledger === sumLine);
        const firstM = frames.find((fr) => fr.chip?.id === amount)?.chip;
        if (!R.eq(deposits, R.add(a.deposit, b.deposit))) out.push('both deposits together are not the two deposits');
        else if (depAt < 0) out.push(`the deposits are never put together as working ("${sumLine}")`);
        else if (frames[depAt].chip?.id !== amount || !firstM || !R.eq(firstM.value, deposits)) out.push('the deposits are not the first thing that comes back');
        // N2: everything back is the deposits and the interest together.
        if (mv === undefined || !R.eq(mv, R.add(deposits, chip.value))) out.push('everything back is not the deposits and the interest together');
        // N3: it is worked out last, after both, and it is what the scene rings.
        const last = frames.length - 1 - [...frames].reverse().findIndex((fr) => fr.chip?.id === amount);
        if (at(amount) < 0 || last < depAt || last < at(f.combine.chip)) out.push('everything back is written before the deposits or the interest');
        if (scene.answer.brace !== 'chip:' + amount || mv === undefined || !R.eq(scene.answer.value, mv)) out.push('the scene does not ring everything back');
      }
    }
  }

  // ── Two accounts read together (number round three) ────────────────────────
  if (f.pair) out.push(...pairProblems(scene, f.pair, frames));
  if (f.twoTimes) out.push(...twoTimesProblems(scene, f.twoTimes, frames));
  if (f.spend) out.push(...spendProblems(scene, f.spend, frames));

  // ── Per cents of a stated base ─────────────────────────────────────────────
  const pf = f.percent;
  if (pf) {
    if (R.sign(pf.per) <= 0) out.push('a per cent per unit must be positive');
    const bases = new Set(pf.bars.map((b) => b.base));
    if (bases.size !== 1) out.push('bars drawn with the same pieces must be per cents of the same base');
    for (const pb of pf.bars) {
      const bar = barOf(scene, pb.bar);
      if (!bar) { out.push(`per cent: no bar ${pb.bar}`); continue; }
      if ((bar.scale ?? undefined) !== pf.scale) out.push(`bar ${bar.id} is not on the per-cent scale`);
      if (!pb.base.trim()) out.push(`bar ${bar.id}: a per cent with no base`);
      if (!R.eq(R.mul(units(bar), pf.per), pb.pct)) out.push(`bar ${bar.id}: its pieces do not make ${R.toNumber(pb.pct)} per cent`);
      // Pieces with no name are equal; a named per cent is its size.
      const plain = bar.parts.filter((p) => p.name === undefined && p.gap === undefined);
      if (plain.some((p) => !R.eq(p.units, plain[0].units))) out.push(`bar ${bar.id}: its pieces are not equal`);
      for (const p of bar.parts) {
        const m = p.name ? /(\d+(?:\.\d+)?)%/.exec(p.name) : null;
        if (m && !R.eq(R.mul(p.units, pf.per), R.parseDecimal(m[1]))) out.push(`part ${p.id}: named ${p.name} but it is ${R.toNumber(R.mul(p.units, pf.per))} per cent`);
      }
      // The base is said by the time the bar is shown.
      const shownAt = frames.findIndex((fr) => (fr.show ?? []).includes(bar.id));
      const said = frames.slice(0, shownAt + 1).map((fr) => fr.say.toLowerCase()).join(' ');
      if (shownAt < 0 || !said.includes(pb.base.toLowerCase())) out.push(`bar ${bar.id}: its base, "${pb.base}", is never said`);
    }
    // A per-cent card ("1% = ₹3", "10% = 37") is that many per cent of the base.
    for (const fr of frames) {
      const m = fr.card ? /^(\d+(?:\.\d+)?)%$/.exec(fr.card.label) : null;
      if (m && fr.card && fr.card.scale === pf.scale && !R.eq(R.mul(fr.card.units, pf.per), R.parseDecimal(m[1]))) {
        out.push(`the card "${fr.card.text}" is not ${m[1]} per cent`);
      }
    }
    if (pf.chip) {
      const bar = barOf(scene, pf.chip.bar);
      const c = frames.find((fr) => fr.chip?.id === pf.chip?.id)?.chip;
      const parts = (bar?.parts ?? []).filter((p) => pf.chip?.parts.includes(p.id));
      if (!bar || !c || parts.length !== pf.chip.parts.length) out.push('the per cent chip points at nothing');
      else {
        const whole = pf.bars.find((b) => b.bar === bar.id);
        const pct = R.div(R.mul(parts.reduce((s, p) => R.add(s, p.units), R.ZERO), whole?.pct ?? R.ZERO), units(bar));
        if (!R.eq(pct, c.value)) out.push(`the chip says ${R.toNumber(c.value)}% but its parts are ${R.toNumber(pct)}% of the bar`);
      }
    }
    if (pf.interest && !R.eq(R.mul(pf.interest.rate, R.q(pf.interest.years)), pf.interest.pct)) {
      out.push('the interest per cent is not the rate times the years');
    }
  }

  // ── Ages: everyone moves by the same years, so the gap stays ──────────────
  const af = f.ages;
  if (af) {
    if (af.people.length < 2 && af.people.length !== 0) {
      // One bar standing for the sum is allowed (only the sum is given): checked below like the others.
    }
    const n = R.abs(af.shift);
    const nows: Q[] = [];
    const thens: Q[] = [];
    for (const person of af.people) {
      const bar = barOf(scene, person.bar);
      if (!bar || bar.parts.length !== 2) { out.push(`ages: bar ${person.bar} must be an age and a piece of years`); continue; }
      const pu = perUnitOf(scene, bar.id);
      const [a, b] = bar.parts.map((p) => R.mul(p.units, pu));
      if (!R.eq(b, n)) out.push(`ages: bar ${bar.id} does not move by ${R.toNumber(n)} years`);
      const now = R.sign(af.shift) >= 0 ? a : R.add(a, b);
      if (!R.eq(now, person.now)) out.push(`ages: bar ${bar.id} does not start at the age now`);
      nows.push(person.now);
      thens.push(R.add(person.now, af.shift));
    }
    if (thens.some((v) => R.sign(v) < 0)) out.push('ages: an age before birth');
    if (nows.length === 2 && !R.eq(R.sub(nows[0], nows[1]), R.sub(thens[0], thens[1]))) out.push('ages: the gap between the ages changed');
  }

  // ── Averages: two tapes of one length ─────────────────────────────────────
  const vf = f.average;
  if (vf) {
    const level = barOf(scene, vf.level);
    const items = barOf(scene, vf.items);
    if (!level || !items) out.push('average: a tape is missing');
    else {
      if (!R.eq(units(level), units(items))) out.push('average: the two tapes are not the same length');
      if (partCount(level) !== vf.count || !equalParts(level)) out.push(`average: the levelled tape is not ${vf.count} equal parts`);
      const each = R.mul(level.parts[0]?.units ?? R.ZERO, perUnitOf(scene, level.id));
      if (!R.eq(each, vf.mean)) out.push('average: a levelled part is not the average');
      if (!R.eq(value(scene, level), R.mul(vf.mean, R.q(vf.count)))) out.push('average: the levelled parts do not make the total');
      if (!R.eq(value(scene, items), value(scene, level))) out.push('average: the numbers do not add to the same total');
    }
  }

  // ── Sum and gap ────────────────────────────────────────────────────────────
  const gf = f.sumGap;
  if (gf) {
    const big = barOf(scene, gf.big);
    const small = barOf(scene, gf.small);
    if (!big || !small || big.parts.length !== 2 || small.parts.length !== 1) out.push('sum and gap: the bars must be a share with the gap, and a share');
    else {
      const pu = perUnitOf(scene, big.id);
      if (!R.eq(big.parts[0].units, small.parts[0].units)) out.push('sum and gap: the two shares are not the same');
      if (!R.eq(R.mul(big.parts[1].units, pu), gf.gap)) out.push('sum and gap: the extra piece is not the gap');
      if (!R.eq(R.add(value(scene, big), value(scene, small)), gf.total)) out.push('sum and gap: the bars do not make the total');
    }
  }

  // ── One share given and how many more the other has ─────────────────────
  const mf = f.moreTotal;
  if (mf) {
    const big = barOf(scene, mf.big);
    const small = barOf(scene, mf.small);
    if (!big || !small || big.parts.length !== 2 || small.parts.length !== 1) out.push('more and total: the bars must be a share with the gap, and a share');
    else {
      const pu = perUnitOf(scene, big.id);
      if (!R.eq(big.parts[0].units, small.parts[0].units)) out.push('more and total: the two shares are not the same');
      if (!R.eq(R.mul(big.parts[1].units, pu), mf.gap)) out.push('more and total: the extra piece is not the gap');
      const given = value(scene, mf.known === 'big' ? big : small);
      if (!R.eq(given, mf.value)) out.push(`more and total: the ${mf.known === 'big' ? 'bigger' : 'smaller'} share is not the ${R.toNumber(mf.value)} the story gives`);
      const both = R.add(value(scene, big), value(scene, small));
      const chip = frames.filter((fr) => fr.chip?.id === mf.chip).pop()?.chip;
      if (!chip || !R.eq(chip.value, both)) out.push('more and total: the chip does not say the two shares together');
      if (!R.eq(scene.answer.value, both)) out.push('more and total: the ring is not both shares together');
    }
  }

  // ── Steps: one tape, an equal piece for every person at every step ───────
  const sf = f.steps;
  if (sf) {
    const moved = sf.steps.reduce((t, x) => R.add(t, x), R.ZERO);
    if (!Number.isInteger(sf.per) || sf.per < 1 || sf.per > 3) out.push('steps: one to three people move');
    if (!(sf.names.length === sf.per || (sf.per === 1 && sf.names.length === 0))) out.push('steps: every person who moves must be named');
    for (const name of sf.names) if (!frames.some((fr) => fr.say.includes(name))) out.push(`steps: ${name} is never named`);
    if (sf.steps.length === 0 || sf.steps.some((x) => x.d !== 1 || R.sign(x) <= 0)) out.push('steps: every step is a whole number');
    if (!R.eq(R.add(sf.known, R.mul(R.q(sf.dir * sf.per), moved)), sf.asked)) out.push('steps: the total asked is not the known total moved by every piece');
    if (R.sign(sf.asked) <= 0 || R.sign(sf.known) <= 0) out.push('steps: a total must be more than nothing');
    if (!R.eq(scene.answer.value, sf.asked)) out.push('steps: the ring is not the total asked');
    const bar = barOf(scene, sf.bar);
    if (!bar || bar.parts.length !== 1 + sf.per * sf.steps.length) out.push('steps: the tape must be the smaller total, then a piece per person for every step');
    else {
      const pu = perUnitOf(scene, bar.id);
      const [small, big] = sf.dir < 0 ? [sf.asked, sf.known] : [sf.known, sf.asked];
      if (!R.eq(R.mul(bar.parts[0].units, pu), small)) out.push('steps: the first part is not the smaller total');
      // Pieces in the order they sit on the tape: from the smaller total outwards.
      const order = sf.dir < 0 ? [...sf.steps].reverse() : sf.steps;
      order.forEach((size, i) => {
        for (let k = 0; k < sf.per; k++) {
          const part = bar.parts[1 + i * sf.per + k];
          if (part && !R.eq(R.mul(part.units, pu), size)) out.push(`steps: piece ${part.id} is not ${R.toNumber(size)}`);
        }
      });
      if (!R.eq(value(scene, bar), big)) out.push('steps: the tape is not the larger total');
    }
  }

  // ── An average with a newcomer: two tapes of one length ───────────────────
  const jf = f.averageJoin;
  if (jf) {
    const before = barOf(scene, jf.before);
    const after = barOf(scene, jf.after);
    if (!before || !after) out.push('average with a newcomer: a tape is missing');
    else {
      const pb = perUnitOf(scene, before.id);
      const pa = perUnitOf(scene, after.id);
      if (before.parts.length !== jf.count + 1 || before.parts.slice(0, jf.count).some((p) => !R.eq(R.mul(p.units, pb), jf.mean))) {
        out.push(`average with a newcomer: the old level is not ${jf.count} parts of ${R.toNumber(jf.mean)}`);
      }
      const last = before.parts[before.parts.length - 1];
      if (!last || !R.eq(R.mul(last.units, pb), jf.added)) out.push('average with a newcomer: the last piece is not the newcomer');
      if (partCount(after) !== jf.count + 1 || !equalParts(after) || !R.eq(R.mul(after.parts[0]?.units ?? R.ZERO, pa), jf.newMean)) {
        out.push(`average with a newcomer: the new level is not ${jf.count + 1} parts of the new average`);
      }
      if (!R.eq(units(before), units(after)) || !R.eq(value(scene, before), value(scene, after))) out.push('average with a newcomer: the two tapes are not the same length');
      if (!R.eq(R.add(R.mul(jf.mean, R.q(jf.count)), jf.added), R.mul(jf.newMean, R.q(jf.count + 1)))) out.push('average with a newcomer: the old total and the newcomer do not make the new total');
      if (!R.eq(scene.answer.value, jf.newMean)) out.push('average with a newcomer: the ring is not the new average');
    }
  }

  // ── A queue or a staircase: two counts from the two ends on one tape ───────
  const lf = f.line;
  if (lf) {
    const bar = barOf(scene, lf.bar);
    const braceParts = (id: string) => scene.braces.find((b) => b.id === id && b.bar === lf.bar)?.parts.join(',') ?? '';
    const whole = (x: number | undefined) => x !== undefined && Number.isInteger(x) && x >= 1;
    if (!whole(lf.front) || !whole(lf.back) || (lf.kind === 'between' && !(lf.between !== undefined && Number.isInteger(lf.between) && lf.between >= 0))) {
      out.push('line: a place in a line is a whole number from 1');
    }
    if (!bar || bar.parts.length !== 3) out.push('line: the tape must be three stretches');
    else {
      const pu = perUnitOf(scene, bar.id);
      const [a, m, b] = bar.parts.map((p) => R.toNumber(R.mul(p.units, pu)));
      const ids = bar.parts.map((p) => p.id);
      if (lf.kind === 'between') {
        if (a !== lf.front || m !== lf.between || b !== lf.back) out.push('line: the stretches are not the front count, the people between and the back count');
        if (braceParts(lf.frontBrace) !== ids[0] || braceParts(lf.backBrace) !== ids[2]) out.push('line: a count from one end does not cover its own stretch');
      } else {
        if (m !== 1) out.push('line: the person counted from both ends is one place');
        if (a + m !== lf.front || m + b !== lf.back) out.push('line: the two counts do not both include the person');
        if (braceParts(lf.frontBrace) !== ids.slice(0, 2).join(',') || braceParts(lf.backBrace) !== ids.slice(1).join(',')) out.push('line: a count from one end does not reach the person');
      }
      if (braceParts(lf.allBrace) !== ids.join(',')) out.push('line: the whole line brace does not cover every stretch');
      const total = lf.kind === 'between' ? lf.front + (lf.between ?? 0) + lf.back : lf.front + lf.back - 1;
      if (R.toNumber(value(scene, bar)) !== total) out.push('line: the tape is not the whole line');
      const all = frames.flatMap((fr) => fr.write ?? []).filter((w) => w.at === 'brace:' + lf.allBrace).pop();
      if (!all?.value || R.toNumber(all.value) !== total) out.push(`line: the whole line is not ${total}`);
    }
  }

  // ── Two groups that overlap, on one tape of everyone ──────────────────────
  const tf = f.sets;
  if (tf) {
    const bar = barOf(scene, tf.bar);
    const braceParts = (id: string | undefined) => scene.braces.find((b) => b.id === id && b.bar === tf.bar)?.parts.join(',') ?? '';
    const P = tf.parts;
    const order = [P.onlyFirst, P.both, P.onlySecond, P.neither].filter((x): x is string => x !== undefined);
    if (!bar || bar.parts.map((p) => p.id).join(',') !== order.join(',')) out.push('sets: the tape must be only the first, both, then only the second and neither');
    else {
      const pu = perUnitOf(scene, bar.id);
      const v = (id: string | undefined) => {
        const part = bar.parts.find((p) => p.id === id);
        return part ? R.mul(part.units, pu) : R.ZERO;
      };
      if ([tf.total, tf.first, tf.both, ...(tf.second ? [tf.second] : [])].some((x) => x.d !== 1 || R.sign(x) < 0)) out.push('sets: every count is a whole number');
      if (!R.eq(v(P.both), tf.both)) out.push('sets: the overlap is not the number in both');
      if (!R.eq(R.add(v(P.onlyFirst), v(P.both)), tf.first)) out.push('sets: only the first and both do not make the first group');
      if (braceParts(tf.firstBrace) !== [P.onlyFirst, P.both].join(',')) out.push('sets: the first brace does not cover only the first and both');
      if (tf.second !== undefined) {
        if (!P.onlySecond || !R.eq(R.add(v(P.both), v(P.onlySecond)), tf.second)) out.push('sets: both and only the second do not make the second group');
        if (braceParts(tf.secondBrace) !== [P.both, P.onlySecond].join(',')) out.push('sets: the second brace does not cover both and only the second');
      }
      if (!R.eq(value(scene, bar), tf.total)) out.push('sets: the tape is not everyone');
      const chip = frames.filter((fr) => fr.chip?.id === tf.chip).pop()?.chip;
      if (!chip || !R.eq(chip.value, tf.total)) out.push('sets: the chip does not say everyone');
    }
  }

  // ── Two neighbours: the bigger is one step more ───────────────────────────
  const cf = f.consecutive;
  if (cf) {
    const g = f.sumGap;
    if (!g) out.push('neighbours: two neighbours are a sum with a gap');
    else {
      const small = R.div(R.sub(g.total, g.gap), R.q(2));
      const big = R.add(small, g.gap);
      const fits = (x: Q) => x.d === 1 && (cf.kind === 'multiple' ? x.n % cf.step === 0 : Math.abs(x.n % 2) === (cf.kind === 'odd' ? 1 : 0));
      if (!R.eq(g.gap, R.q(cf.step)) || (cf.kind !== 'multiple' && cf.step !== 2)) out.push(`neighbours: the gap between two neighbours is ${cf.kind === 'multiple' ? cf.step : 2}`);
      if (!fits(small) || !fits(big)) out.push(`neighbours: ${R.toNumber(small)} and ${R.toNumber(big)} are not both ${cf.kind === 'multiple' ? `multiples of ${cf.step}` : `${cf.kind} numbers`}`);
    }
  }

  // ── The lesson's own bar: a whole, the parts we know, the equal parts we find ──
  const pw = f.partWhole;
  if (pw) {
    const bar = barOf(scene, pw.bar);
    const braceParts = (id: string | undefined) => scene.braces.find((b) => b.id === id && b.bar === pw.bar)?.parts.join(',') ?? '';
    const ids = bar ? bar.parts.map((p) => p.id) : [];
    const mine = [...pw.known, ...pw.unknown];
    if (!bar) out.push(`picture: no bar ${pw.bar}`);
    else if (pw.known.length === 0 || pw.unknown.length === 0) out.push('picture: a whole needs parts we know and parts we find');
    else if (new Set(mine).size !== mine.length || mine.length !== ids.length || !ids.every((id) => mine.includes(id))) {
      out.push('picture: every part is either known or found, once');
    } else {
      const pu = perUnitOf(scene, bar.id);
      const v = (id: string) => R.mul((bar.parts.find((p) => p.id === id) as { units: Q }).units, pu);
      const kv = pw.known.map(v);
      const uv = pw.unknown.map(v);
      if (kv.some((x) => !R.eq(x, kv[0]))) out.push('picture: the parts we know are not all one value');
      if (uv.some((x) => !R.eq(x, uv[0]))) out.push('picture: the parts we find are not equal');
      // The unknown parts sit together, and so do the known ones (as the lesson draws them).
      const at = pw.unknown.map((id) => ids.indexOf(id));
      if (at.some((x, i) => i > 0 && x !== at[i - 1] + 1)) out.push('picture: the parts we find are not side by side');
      if (braceParts(pw.wholeBrace) !== ids.join(',')) out.push('picture: the whole brace does not cover every part');
      if (!R.eq(value(scene, bar), pw.total)) out.push('picture: the bar is not the whole');
      const knownSum = kv.reduce((t, x) => R.add(t, x), R.ZERO);
      const each = R.div(R.sub(pw.total, knownSum), R.q(pw.unknown.length));
      if (braceParts(pw.ansBrace) !== pw.unknown[0] || scene.answer.brace !== pw.ansBrace) out.push('picture: the ring is not on one part we find');
      if (!R.eq(scene.answer.value, each)) out.push('picture: the answer is not the whole less the known parts, shared equally');
      if (pw.unknown.length > 1) {
        if (braceParts(pw.restBrace) !== pw.unknown.join(',')) out.push('picture: the brace for what is left does not cover the parts we find');
        if (braceParts(pw.knownBrace) !== pw.known.join(',')) out.push('picture: the brace for the known parts does not cover them');
      } else if (pw.restBrace || pw.knownBrace) out.push('picture: one part to find needs no brace for what is left');
      // Known parts carry the story's own value, written before any working; found parts only from the ring on.
      let ringAt = -1;
      frames.forEach((fr, i) => { if (fr.ring === pw.ansBrace && ringAt < 0) ringAt = i; });
      frames.forEach((fr, i) => (fr.write ?? []).forEach((w) => {
        const id = w.at.startsWith('part:') ? w.at.slice(5) : '';
        if (pw.known.includes(id) && (fr.note || !scene.givens.some((g) => w.value && g === R.toNumber(w.value)))) out.push(`picture: the known part ${id} is not the story's own value`);
        if (pw.unknown.includes(id) && (ringAt < 0 || i < ringAt)) out.push(`picture: the part ${id} is written before it is worked out`);
      }));
      if (!scene.givens.some((g) => g === R.toNumber(pw.total))) out.push('picture: the whole is not a number the story gives');
      // The working, in order: the known parts taken from the whole, then (several parts) shared.
      const rest = R.sub(pw.total, knownSum);
      const ledgers = frames.map((fr) => fr.ledger ?? '');
      const take = ledgers.findIndex((l) => l.replace(/\s+/g, ' ') === `${num(pw.total)} − ${num(knownSum)} = ${num(rest)}`);
      if (take < 0 || (ringAt >= 0 && take > ringAt)) out.push('picture: the known parts are never taken away from the whole before the ring');
      if (pw.unknown.length > 1) {
        const share = ledgers.findIndex((l) => l.replace(/\s+/g, ' ') === `${num(rest)} ÷ ${pw.unknown.length} = ${num(each)}`);
        if (share < 0 || share < take || share !== ringAt) out.push('picture: what is left is not shared equally on the ringed move');
      }
    }
  }

  // ── Equal numbers of notes or stamps: one of each makes a set ─────────────
  const bf = f.bundles;
  if (bf) {
    const sb = barOf(scene, bf.set);
    const ab = barOf(scene, bf.all);
    const braceParts = (id: string, bar: string) => scene.braces.find((b) => b.id === id && b.bar === bar)?.parts.join(',') ?? '';
    if (!sb || !ab) out.push('bundles: needs the set bar and the bar of everything');
    else {
      const set = bf.items.reduce((t, x) => R.add(t, x), R.ZERO);
      if (bf.items.length < 2 || new Set(bf.items.map((x) => `${x.n}/${x.d}`)).size !== bf.items.length || bf.items.some((x) => x.d !== 1 || R.sign(x) <= 0)) {
        out.push('bundles: the values are two or more different whole numbers');
      }
      const spu = perUnitOf(scene, sb.id);
      if (sb.parts.length !== bf.items.length || sb.parts.some((p, i) => p.gap !== undefined || !R.eq(R.mul(p.units, spu), bf.items[i]))) {
        out.push('bundles: the set is not one of each value, in order');
      }
      if (braceParts(bf.setBrace, sb.id) !== sb.parts.map((p) => p.id).join(',')) out.push('bundles: the set brace does not cover the set');
      if (!R.eq(value(scene, sb), set)) out.push('bundles: the set is not the values together');
      // Every part of the whole is one set; the count is how many there are.
      const apu = perUnitOf(scene, ab.id);
      const plain = ab.parts.filter((p) => p.gap === undefined);
      if (plain.length === 0 || plain.some((p) => !R.eq(R.mul(p.units, apu), set))) out.push('bundles: a part of the whole is not one set');
      if (ab.parts.some((p) => p.gap !== undefined && !R.eq(R.mul(p.units, apu), R.mul(set, R.q(p.gap))))) out.push('bundles: a run drawn short is not whole sets');
      if (braceParts(bf.allBrace, ab.id) !== ab.parts.map((p) => p.id).join(',')) out.push('bundles: the brace for everything does not cover it');
      if ((sb.scale ?? '') === (ab.scale ?? '')) out.push('bundles: one set and everything are drawn to different scales');
      const chip = frames.filter((fr) => fr.chip?.id === bf.chip).pop()?.chip;
      const count = partCount(ab);
      if (!chip || !R.eq(chip.value, R.q(count))) out.push('bundles: the chip does not say how many sets are drawn');
      if (!R.eq(value(scene, ab), R.mul(set, R.q(count)))) out.push('bundles: everything is not that many sets');
      if (scene.answer.brace !== 'chip:' + bf.chip || !R.eq(scene.answer.value, R.q(count))) out.push('bundles: the ring is not the number of sets');
      // The whole is cut into sets only when the count is worked out.
      const cutAt = frames.findIndex((fr) => (fr.cut ?? []).includes(ab.id));
      const chipAt = frames.findIndex((fr) => fr.chip?.id === bf.chip);
      if (cutAt < 0 || chipAt < 0 || cutAt < chipAt) out.push('bundles: everything is cut into sets before the sets are counted');
    }
  }

  // Every number the facts claim that a child hears is one the scene can say (checked in barProblems);
  // here only that no fact contradicts a ledger line it names.
  for (const fr of frames) if (fr.ledger && numbersOf(fr.ledger).length === 0) out.push(`the ledger line "${fr.ledger}" has no numbers`);
  return out;
}

/**
 * The pair rules (number-round3.md). same: S1 the same interest in the same years; S2 one year of
 * each drawn side by side, first then second, before the rate; S3 the second deposit is the rest
 * of the savings, worked as "whole − first = second"; S4 the ring is the second account's rate,
 * worked as "one year ÷ its hundreds". rest: Q1 the whole is both interests; Q2 the bar is the
 * first account's years then the second's interest; Q3 the second's interest is worked as
 * "whole − first", and each of its hundreds earns rate × years, then "interest ÷ that = hundreds";
 * Q4 the ring is the second deposit, worked as "hundreds × 100", on its own hundreds bar.
 */
function pairProblems(scene: BarScene, pf: PairFact, frames: BarFrame[]): string[] {
  const out: string[] = [];
  const accs = scene.facts?.interest ?? [];
  const [a, b] = accs;
  if (accs.length !== 2 || !a.interest || !b.interest || a.years === undefined || b.years === undefined) {
    return ['two accounts read together need two accounts with their years and interest'];
  }
  const T = a.years;
  const ya = R.div(R.mul(a.deposit, a.rate), R.q(100));
  const yb = R.div(R.mul(b.deposit, b.rate), R.q(100));
  const hb = R.div(b.deposit, R.q(100));
  const bar = barOf(scene, pf.bar);
  const ledgerAt = (text: string) => frames.findIndex((fr) => fr.ledger === text);
  const ringAt = frames.findIndex((fr) => fr.ring === scene.answer.brace);
  const hbBar = barOf(scene, b.hundreds);
  if (!hbBar) out.push('the second account is not drawn as hundreds');
  if (pf.kind === 'same') {
    // S1
    if (a.years !== b.years || !R.eq(a.interest, b.interest)) out.push('the two accounts do not earn the same interest in the same years');
    // S2
    const parts = bar?.parts ?? [];
    const per = bar ? perUnitOf(scene, bar.id) : R.ZERO;
    const writeAt = (id: string) => frames.findIndex((fr) => (fr.write ?? []).some((w) => w.at === 'part:' + id && w.value));
    if (!bar || parts.length !== 2 || parts.some((p) => p.gap !== undefined) || !R.eq(R.mul(parts[0].units, per), ya) || !R.eq(R.mul(parts[1].units, per), yb)) {
      out.push('one year of each account is not drawn side by side, first then second');
    } else {
      const [w0, w1] = [writeAt(parts[0].id), writeAt(parts[1].id)];
      if (w0 < 0 || w1 < 0 || w1 < w0 || (ringAt >= 0 && w1 > ringAt)) out.push('one year of the second account is not written after the first and before the rate');
    }
    // S3
    const rest = `${num(pf.whole)} − ${num(a.deposit)} = ${num(b.deposit)}`;
    if (!R.eq(pf.whole, R.add(a.deposit, b.deposit))) out.push('the savings are not the two deposits together');
    else if (ledgerAt(rest) < 0 || (ringAt >= 0 && ledgerAt(rest) > ringAt)) out.push(`the second deposit is never worked out as the rest ("${rest}")`);
    // S4
    const share = `${num(yb)} ÷ ${num(hb)} = ${num(b.rate)}`;
    if (!scene.answer.brace.startsWith('chip:') || !R.eq(scene.answer.value, b.rate)) out.push('the scene does not ring the second account\'s rate');
    else if (ringAt < 0 || frames[ringAt].ledger !== share) out.push(`the rate is not one year shared over the hundreds ("${share}")`);
  } else {
    // Q1
    if (a.years !== b.years || !R.eq(pf.whole, R.add(a.interest, b.interest))) out.push('the interest together is not the two accounts\' interest');
    // Q2
    const parts = bar?.parts ?? [];
    const per = bar ? perUnitOf(scene, bar.id) : R.ZERO;
    const years = parts.slice(0, -1);
    const lastPart = parts[parts.length - 1];
    if (!bar || years.length !== T || parts.some((p) => p.gap !== undefined) || years.some((p) => !R.eq(R.mul(p.units, per), ya))
      || !lastPart || !R.eq(R.mul(lastPart.units, per), b.interest)) {
      out.push('the interest bar is not the first account\'s years and then the second account\'s interest');
    }
    // Q3
    const rest = `${num(pf.whole)} − ${num(a.interest)} = ${num(b.interest)}`;
    const each = R.mul(b.rate, R.q(T));
    const eachLine = `${num(b.rate)} × ${T} = ${num(each)}`;
    const countLine = `${num(b.interest)} ÷ ${num(each)} = ${num(hb)}`;
    const [r0, e0, c0] = [ledgerAt(rest), ledgerAt(eachLine), ledgerAt(countLine)];
    if (r0 < 0) out.push(`the second account's interest is never worked out as the rest ("${rest}")`);
    if (e0 < 0) out.push(`each hundred's interest over the years is never worked out ("${eachLine}")`);
    if (c0 < 0 || hb.d !== 1) out.push(`the hundreds are never worked out from the interest ("${countLine}")`);
    if (r0 >= 0 && e0 >= 0 && c0 >= 0 && !(r0 < c0 && e0 < c0)) out.push('the hundreds are worked out before the interest they share');
    // Q4
    const back = `${num(hb)} × 100 = ${num(b.deposit)}`;
    const ring = scene.braces.find((br) => br.id === scene.answer.brace);
    if (!ring || !hbBar || ring.bar !== hbBar.id || ring.parts.length !== hbBar.parts.length || !R.eq(scene.answer.value, b.deposit)) {
      out.push('the scene does not ring the second account\'s deposit on its hundreds');
    } else if (ringAt < 0 || frames[ringAt].ledger !== back || (c0 >= 0 && ringAt < c0)) out.push(`the deposit is not the hundreds made back into rupees ("${back}")`);
  }
  return out;
}

/**
 * The two-times rules (number-round3.md). W1 each amount is the deposit and that many years of
 * one year's interest, the late years more than the early; W2 each bar is the deposit and then
 * its year blocks; W3 the years between are worked from the two amounts ("late − early"), then
 * shared into one year; W4 the deposit is the early amount with its years taken off, after W3;
 * W5 a ringed brace is the early bar's deposit.
 */
/**
 * Deposit and interest taken out, then some spent (number round three):
 * M1 the interest is a whole number of years at the rate (the story holds together);
 * M2 the amount bar is the deposit and then the interest, with the amount brace under both;
 * M3 the spending bar is the same money: the spent part, then what is left, on the same scale;
 * M4 the money taken out is written as deposit + interest before the spending comes off it, and
 *    what is left is the money taken out less the spending;
 * M5 the ring is on what is left.
 */
function spendProblems(scene: BarScene, sf: SpendFact, frames: BarFrame[]): string[] {
  const out: string[] = [];
  const A = R.add(sf.deposit, sf.interest);
  const L = R.sub(A, sf.spend);
  // M1
  const year = R.div(R.mul(sf.deposit, sf.rate), R.q(100));
  const T = R.sign(year) > 0 ? R.div(sf.interest, year) : R.ZERO;
  if (T.d !== 1 || T.n < 1) out.push('the interest is not a whole number of years at the rate');
  // M2
  const amt = barOf(scene, sf.amountBar);
  const ap = amt?.parts ?? [];
  const aPer = amt ? perUnitOf(scene, amt.id) : R.ZERO;
  const amtBrace = scene.braces.find((b) => b.id === sf.amountBrace);
  if (!amt || ap.length !== 2 || ap.some((p) => p.gap !== undefined || p.drawn !== undefined)
    || !R.eq(R.mul(ap[0].units, aPer), sf.deposit) || !R.eq(R.mul(ap[1].units, aPer), sf.interest)
    || !amtBrace || amtBrace.bar !== amt.id || amtBrace.parts.join() !== ap.map((p) => p.id).join()) out.push('the amount bar is not the deposit and then the interest');
  // M3
  const sp = barOf(scene, sf.spendBar);
  const sps = sp?.parts ?? [];
  const leftBrace = scene.braces.find((b) => b.id === sf.leftBrace);
  if (!sp || !amt || (sp.scale ?? '') !== (amt.scale ?? '') || sps.length !== 2 || sps.some((p) => p.gap !== undefined || p.drawn !== undefined)
    || !R.eq(value(scene, sp), A) || !R.eq(R.mul(sps[0].units, aPer), sf.spend) || R.sign(L) <= 0
    || !leftBrace || leftBrace.bar !== sp.id || leftBrace.parts.join() !== sps[1].id) out.push('the spending bar is not the same money: the spent part, then what is left');
  // M4
  const at = (text: string) => frames.findIndex((fr) => fr.ledger === text);
  const sum = at(`${num(sf.deposit)} + ${num(sf.interest)} = ${num(A)}`);
  const take = at(`${num(A)} − ${num(sf.spend)} = ${num(L)}`);
  if (sum < 0) out.push('the money taken out is never worked out as the deposit and the interest together');
  if (take < 0) out.push('what is left is not the money taken out less the spending');
  if (sum >= 0 && take >= 0 && take < sum) out.push('the spending comes off before the money taken out is worked out');
  // M5
  if (scene.answer.brace !== sf.leftBrace || !R.eq(scene.answer.value, L)) out.push('the scene does not ring what is left');
  return out;
}

function twoTimesProblems(scene: BarScene, tf: TwoTimesFact, frames: BarFrame[]): string[] {
  const out: string[] = [];
  const acc = scene.facts?.interest?.[0];
  if (!acc || (scene.facts?.interest ?? []).length !== 1) return ['one deposit at two times needs its one account'];
  const Y = R.div(R.mul(acc.deposit, acc.rate), R.q(100));
  const { early, late } = tf;
  // W1
  if (!Number.isInteger(early.years) || early.years < 1 || !(late.years > early.years) || acc.years !== late.years) out.push('the late years are not more than the early years');
  for (const t of [early, late]) {
    if (!R.eq(t.amount, R.add(acc.deposit, R.mul(Y, R.q(t.years))))) out.push(`the amount after ${t.years} years is not the deposit and ${t.years} years of interest`);
  }
  // W2
  for (const t of [early, late]) {
    const bar = barOf(scene, t.bar);
    const per = bar ? perUnitOf(scene, bar.id) : R.ZERO;
    const parts = bar?.parts ?? [];
    if (!bar || parts.length !== t.years + 1 || parts.some((p) => p.gap !== undefined) || !R.eq(R.mul(parts[0].units, per), acc.deposit)
      || parts.slice(1).some((p) => !R.eq(R.mul(p.units, per), Y))) out.push(`bar ${t.bar} is not the deposit and then its ${t.years} years`);
  }
  // W3
  const G = late.years - early.years;
  const D = R.mul(Y, R.q(G));
  const at = (text: string) => frames.findIndex((fr) => fr.ledger === text);
  const diff = at(`${num(late.amount)} − ${num(early.amount)} = ${num(D)}`);
  const share = at(`${num(D)} ÷ ${G} = ${num(Y)}`);
  if (diff < 0 || share < 0 || share < diff) out.push('the years between are not worked out from the two amounts, then shared into one year');
  // W4
  const I1 = R.mul(Y, R.q(early.years));
  const back = at(`${num(early.amount)} − ${num(I1)} = ${num(acc.deposit)}`);
  if (back < 0 || (share >= 0 && back < share)) out.push('the deposit is not the early amount with its interest taken off');
  // W5
  if (!scene.answer.brace.startsWith('chip:')) {
    const br = scene.braces.find((b) => b.id === scene.answer.brace);
    const bar = barOf(scene, early.bar);
    if (!br || !bar || br.bar !== bar.id || br.parts.length !== 1 || br.parts[0] !== bar.parts[0]?.id || !R.eq(scene.answer.value, acc.deposit)) out.push('the scene does not ring the deposit');
  }
  return out;
}
