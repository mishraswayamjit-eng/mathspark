/**
 * Truth rules for a bar scene. Empty means the scene may be shown. They run in the
 * unit tests over every question the board accepts, and again in the registry before
 * a child sees a scene (src/lib/living/registry.ts).
 *
 * Geometry: one scale; parts positive and adding up; a run drawn short stands for
 * exactly its hidden parts; every part drawn true to the scale, except a part drawn
 * short (shorter than it is, on a bar drawn alone, still at least the rest of its bar,
 * with room for its break mark); no part thinner than a phone can show; labels fit;
 * braces on one level never overlap; the note, card and ledger fit the board.
 * Values: every part and brace value is its size times the scale's one value per unit;
 * the card likewise; every note works out exactly to what it becomes; every ledger line
 * is a true sum that records its move; everything that flies exists at that moment.
 * Story: only the lesson's own numbers are written before any working; every number
 * said is on the board, in the lesson before the scene, or a count of what is drawn;
 * the ring is the answer; the scene ends on a ticked check that comes back to a given
 * or to a value on the board; at most two turns; a one-sided choice really disagrees.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { MIN_PART_PX, tapeProblems } from '../tape/layout';
import { evalExpr, ledgerValue, num, numbersOf, withUnit } from './arith';
import {
  BOARD_W, FIRST_TYPE, STRIP_PAD, applyFrame, barLayout, braceLabelXIn, breakMarkXIn, cardPerUnit, drawnUnits, emptyState, fitsPartIn, gapLabelIn, labelWidthIn,
  ledgerWidthIn, nameFits, noteBesideCard, perUnitOf, stripWidthIn, tagSpots, typeOf, unitOf,
  type BarBoardState,
} from './board';
import { factProblems } from './facts';
import type { BarFrame, BarScene } from './types';

const FORBIDDEN = /\b(wrong|incorrect|failed|fail|error)\b/i;

/** Structural numbers a scene may say without writing them: per cent, grams in a kilogram, tenths. */
const ALWAYS_SAYABLE = [1, 2, 10, 100, 1000];

function sumUnits(scene: BarScene, braceId: string): Q | null {
  const br = scene.braces.find((b) => b.id === braceId);
  const bar = br && scene.bars.find((b) => b.id === br.bar);
  if (!br || !bar) return null;
  let s = R.ZERO;
  for (const id of br.parts) {
    const p = bar.parts.find((x) => x.id === id);
    if (!p) return null;
    s = R.add(s, p.units);
  }
  return s;
}

function partOf(scene: BarScene, id: string) {
  for (const bar of scene.bars) {
    const p = bar.parts.find((x) => x.id === id);
    if (p) return { bar, part: p };
  }
  return undefined;
}

export function barProblems(scene: BarScene): string[] {
  const out: string[] = [];
  const t = typeOf(scene);
  if (scene.board !== 'bar') out.push('not a bar scene');
  if (scene.bars.length === 0 || scene.bars.length > 3) out.push('a bar scene has one to three bars');
  if (R.sign(scene.perUnit) <= 0) out.push('the value per unit must be positive');
  out.push(...scaleProblems(scene));

  // ── Geometry ───────────────────────────────────────────────────────────────
  const ids = new Set<string>();
  const seen = (id: string, what: string) => {
    if (ids.has(id)) out.push(`${what} id ${id} is used twice`);
    ids.add(id);
  };
  for (const bar of scene.bars) {
    seen('bar:' + bar.id, 'bar');
    for (const p of bar.parts) seen('part:' + p.id, 'part');
    out.push(...tapeProblems({ id: bar.id, parts: bar.parts.map((p) => ({ id: p.id, units: p.units })) }));
    if (!nameFits(scene, bar.name)) out.push(`bar ${bar.id}: its name is too long for a phone`);
    const gaps = bar.parts.filter((p) => p.gap !== undefined);
    if (gaps.length > 0) {
      const plain = bar.parts.filter((p) => p.gap === undefined);
      const size = plain[0]?.units;
      if (!size || plain.some((p) => !R.eq(p.units, size))) out.push(`bar ${bar.id}: a run drawn short must be of equal parts`);
      for (const g of gaps) {
        if (!g.gap || !Number.isInteger(g.gap) || g.gap < 1 || !size || !R.eq(g.units, R.mul(size, R.q(g.gap)))) {
          out.push(`bar ${bar.id}: the gap ${g.id} is not the size of the parts it stands for`);
        }
      }
    }
    // A part drawn short: shorter than it is, on a bar drawn alone, and still the biggest thing on it.
    for (const p of bar.parts) {
      if (!p.drawn) continue;
      if (R.sign(p.drawn) <= 0 || R.cmp(p.drawn, p.units) >= 0) out.push(`bar ${bar.id}: part ${p.id} is drawn short but not shorter than it is`);
      // Alone on its scale: a bar in another scale group is never compared with it.
      if (scene.bars.filter((b) => (b.scale ?? '') === (bar.scale ?? '')).length !== 1) out.push(`bar ${bar.id}: part ${p.id} is drawn short on a scene that compares bars`);
      const rest = bar.parts.filter((x) => x !== p).reduce((t, x) => R.add(t, drawnUnits(x)), R.ZERO);
      if (R.cmp(p.drawn, rest) < 0) out.push(`bar ${bar.id}: part ${p.id} is drawn shorter than the rest of its bar`);
    }
  }
  for (const br of scene.braces) {
    seen('brace:' + br.id, 'brace');
    const bar = scene.bars.find((b) => b.id === br.bar);
    if (!bar) { out.push(`brace ${br.id}: no bar ${br.bar}`); continue; }
    const idx = br.parts.map((id) => bar.parts.findIndex((p) => p.id === id));
    if (idx.length === 0 || idx.some((i) => i < 0)) out.push(`brace ${br.id}: a part is not on bar ${br.bar}`);
    else if (idx.some((v, i) => i > 0 && v !== idx[i - 1] + 1)) out.push(`brace ${br.id}: its parts are not side by side`);
  }
  if (out.length > 0) return out;

  const layout = barLayout(scene);
  for (const bg of layout.bars) {
    for (const p of bg.parts) if (p.w < MIN_PART_PX) out.push(`bar ${bg.id}: part ${p.id} is too thin to see (${p.w} px)`);
  }
  for (const l of layout.bars) for (const p of l.parts) if (p.x + p.w > BOARD_W) out.push(`part ${p.id} runs off the board`);
  // Every part is drawn true to the one scale, except a part drawn short, which is drawn shorter.
  for (const bar of scene.bars) {
    const bg = layout.bars.find((b) => b.id === bar.id);
    for (const p of bar.parts) {
      const g = bg?.parts.find((x) => x.id === p.id);
      if (!g) { out.push(`part ${p.id} has no place on the board`); continue; }
      const truePx = R.toNumber(p.units) * (bg?.pxPerUnit ?? layout.pxPerUnit);
      if (!!p.drawn !== !!g.short) out.push(`part ${p.id}: drawn short or not, the layout disagrees`);
      if (p.drawn ? g.w >= truePx : Math.abs(g.w - truePx) > 1) out.push(`part ${p.id} is not drawn to the scale`);
    }
  }

  // ── Moves ──────────────────────────────────────────────────────────────────
  const s: BarBoardState = emptyState();
  const values = new Map<string, Q>(); // 'part:<id>' | 'brace:<id>' → value written
  const known = new Set<number>([...scene.givens, ...ALWAYS_SAYABLE]);
  // A part cut in half is 5 per cent of a bar of ten.
  if (scene.bars.some((b) => b.parts.some((p) => R.eq(p.units, R.q(1, 2))))) known.add(5);
  const knownQ = (v: Q) => known.add(R.toNumber(v));
  const ledgers: string[] = [];
  let noteSeen = false;
  let asks = 0;
  let rung: string | null = null;
  let ticked = false;
  const frames: Array<{ f: BarFrame; stage: number }> = [];
  scene.lines.forEach((line, stage) => line.frames.forEach((f) => frames.push({ f, stage })));
  if (frames.length === 0) out.push('the scene has no moves');

  frames.forEach(({ f, stage }, i) => {
    const at = `move ${i + 1}`;
    const onBoard = (ref: string): boolean => {
      if (ref === 'card') return s.card !== null;
      if (ref.startsWith('part:')) return s.partText.has(ref.slice(5));
      if (ref.startsWith('brace:')) return s.braceText.has(ref.slice(6));
      if (ref.startsWith('chip:')) return s.chipText.has(ref.slice(5));
      return false;
    };
    // What flies must already be on the board.
    for (const ref of [...(f.note?.from ?? []), ...(f.card?.from ?? []), ...(f.write ?? []).flatMap((w) => w.from ?? [])]) {
      if (!onBoard(ref)) out.push(`${at}: ${ref} flies but is not on the board`);
    }
    for (const id of f.show ?? []) {
      if (!scene.bars.some((b) => b.id === id)) out.push(`${at}: no bar ${id}`);
      if (s.shown.has(id)) out.push(`${at}: bar ${id} is shown twice`);
    }
    const shownNow = new Set([...Array.from(s.shown), ...(f.show ?? [])]);
    for (const id of f.cut ?? []) {
      const bar = scene.bars.find((b) => b.id === id);
      if (!bar || !shownNow.has(id)) out.push(`${at}: bar ${id} is cut before it is shown`);
      else if (bar.parts.length < 2) out.push(`${at}: bar ${id} has nothing to cut`);
      if (s.cut.has(id)) out.push(`${at}: bar ${id} is cut twice`);
    }
    const cutNow = new Set([...Array.from(s.cut), ...(f.cut ?? [])]);
    const barShown = (partId: string) => {
      const found = partOf(scene, partId);
      return !!found && shownNow.has(found.bar.id);
    };
    for (const sh of f.shade ?? []) {
      for (const p of sh.parts) if (!barShown(p)) out.push(`${at}: part ${p} is shaded on a bar not shown`);
      known.add(sh.parts.length);
      // "7 parts and a half": how many of each size are shaded.
      const bySize = new Map<string, number>();
      for (const id of sh.parts) {
        const u = partOf(scene, id)?.part.units;
        if (u) bySize.set(u.n + '/' + u.d, (bySize.get(u.n + '/' + u.d) ?? 0) + 1);
      }
      bySize.forEach((n) => known.add(n));
    }

    // Values written.
    const written: Q[] = [];
    for (const w of f.write ?? []) {
      if (w.at.startsWith('part:')) {
        const found = partOf(scene, w.at.slice(5));
        if (!found) { out.push(`${at}: no part ${w.at}`); continue; }
        if (!shownNow.has(found.bar.id)) out.push(`${at}: ${w.at} is written on a bar not shown`);
        if (found.bar.parts.length > 1 && !cutNow.has(found.bar.id)) out.push(`${at}: ${w.at} is written before its bar is cut`);
        if (found.part.gap !== undefined) out.push(`${at}: a gap is never labelled`);
        if (!w.value) { out.push(`${at}: a part is labelled with no value`); continue; }
        const want = R.mul(found.part.units, perUnitOf(scene, found.bar.id));
        if (!R.eq(w.value, want)) out.push(`${at}: ${w.at} says ${num(w.value)} but its size makes ${num(want)}`);
        if (w.text !== num(w.value)) out.push(`${at}: ${w.at} is written "${w.text}", not ${num(w.value)}`);
        const g = layout.bars.flatMap((b) => b.parts).find((p) => p.id === found.part.id);
        if (g && !fitsPartIn(w.text, g.w, t)) out.push(`${at}: "${w.text}" does not fit in part ${found.part.id}`);
        values.set(w.at, w.value);
        written.push(w.value);
      } else if (w.at.startsWith('brace:')) {
        const id = w.at.slice(6);
        const units = sumUnits(scene, id);
        if (!units) { out.push(`${at}: no brace ${id}`); continue; }
        const br = scene.braces.find((b) => b.id === id);
        if (br && !shownNow.has(br.bar)) out.push(`${at}: brace ${id} is written on a bar not shown`);
        if (br && br.parts.length < (scene.bars.find((b) => b.id === br.bar)?.parts.length ?? 0) && !cutNow.has(br.bar)) {
          out.push(`${at}: brace ${id} spans part of a bar that is not cut yet`);
        }
        if (!w.value) {
          if (w.text !== '?') out.push(`${at}: brace ${id} has no value but says "${w.text}"`);
          if (values.has(w.at)) out.push(`${at}: brace ${id} goes back to "?"`);
          continue;
        }
        const want = R.mul(units, br ? perUnitOf(scene, br.bar) : scene.perUnit);
        if (!R.eq(w.value, want)) out.push(`${at}: brace ${id} says ${num(w.value)} but its parts make ${num(want)}`);
        if (w.text !== withUnit(w.value, br ? unitOf(scene, br.bar) : scene.unit)) out.push(`${at}: brace ${id} is written "${w.text}"`);
        values.set(w.at, w.value);
        written.push(w.value);
      } else {
        out.push(`${at}: cannot write at ${w.at}`);
      }
      if (!noteSeen && !f.note && w.value && !w.from?.length && !scene.givens.some((g) => g === R.toNumber(w.value as Q))) {
        out.push(`${at}: ${num(w.value)} is written before any working, but the lesson never gave it`);
      }
    }
    if (f.card) {
      if (f.card.scale !== undefined && !scene.scales?.some((g) => g.id === f.card?.scale)) out.push(`${at}: the card is on no scale group ${f.card.scale}`);
      const want = R.mul(f.card.units, cardPerUnit(scene, f.card.scale));
      if (!R.eq(f.card.value, want)) out.push(`${at}: the card says ${num(f.card.value)} but ${f.card.label} makes ${num(want)}`);
      const cardUnit = (f.card.scale !== undefined ? scene.scales?.find((g) => g.id === f.card?.scale)?.unit : undefined) ?? scene.unit;
      const v = withUnit(f.card.value, cardUnit);
      if (f.card.text !== f.card.label + ' = ' + v) out.push(`${at}: the card is written "${f.card.text}"`);
      if (stripWidthIn(f.card.text, t) > (t === FIRST_TYPE ? BOARD_W / 2 - 6 : BOARD_W - 2 * STRIP_PAD)) out.push(`${at}: the card is too wide`);
      if (!noteSeen && !f.note && !f.card.from?.length && !scene.givens.some((g) => g === R.toNumber(f.card?.value as Q))) {
        out.push(`${at}: the card shows ${num(f.card.value)} before any working, but the lesson never gave it`);
      }
      written.push(f.card.value);
      known.add(R.toNumber(f.card.units));
      numbersOf(f.card.label).forEach((n) => known.add(n));
    }
    if (f.chip) {
      const c = f.chip;
      const def = scene.chips?.find((x) => x.id === c.id);
      if (!def) out.push(`${at}: no chip ${c.id}`);
      else {
        const v = num(c.value);
        if (v === null || c.text !== def.prefix + v + def.suffix) out.push(`${at}: chip ${c.id} is written "${c.text}"`);
      }
      if (c.count) {
        const bars = new Set(c.count.map((id) => partOf(scene, id)?.bar.id));
        if (bars.size !== 1 || bars.has(undefined)) out.push(`${at}: chip ${c.id} counts parts that are not on one bar`);
        const barId = Array.from(bars)[0];
        if (barId && (!shownNow.has(barId) || !cutNow.has(barId))) out.push(`${at}: chip ${c.id} counts parts of a bar not shown and cut`);
        if (c.count.some((id) => partOf(scene, id)?.part.gap !== undefined)) out.push(`${at}: chip ${c.id} counts a gap`);
        if (!R.eq(c.value, R.q(c.count.length))) out.push(`${at}: chip ${c.id} says ${num(c.value)} but counts ${c.count.length} parts`);
        // Counting them one by one: 1, 2, 3, …
        for (let k = 1; k <= c.count.length; k++) known.add(k);
      }
      if (!noteSeen && !f.note && !c.from?.length && !c.count && !scene.givens.some((g) => g === R.toNumber(c.value))) {
        out.push(`${at}: chip ${c.id} shows ${num(c.value)} before any working, but the lesson never gave it`);
      }
      written.push(c.value);
      values.set('chip:' + c.id, c.value);
    }
    for (const id of f.tags ?? []) {
      const bar = scene.bars.find((b) => b.id === id);
      if (!bar?.tags) { out.push(`${at}: bar ${id} has no tags to show`); continue; }
      if (!shownNow.has(id) || (bar.parts.length > 1 && !cutNow.has(id))) out.push(`${at}: the tags of bar ${id} show before it is shown and cut`);
      if (s.tagged.has(id)) out.push(`${at}: the tags of bar ${id} show twice`);
      known.add(R.toNumber(bar.tags.value));
    }
    if (f.note) {
      noteSeen = true;
      const v = evalExpr(f.note.text);
      if (!v) out.push(`${at}: the note "${f.note.text}" is not a sum`);
      else {
        if (written.length === 0) out.push(`${at}: the note "${f.note.text}" becomes nothing`);
        for (const w of written) if (!R.eq(w, v)) out.push(`${at}: the note "${f.note.text}" is ${num(v)}, not ${num(w)}`);
      }
      if (stripWidthIn(f.note.text, t) > (t === FIRST_TYPE ? BOARD_W / 2 - 6 : BOARD_W - 2 * STRIP_PAD)) out.push(`${at}: the note is too wide`);
      numbersOf(f.note.text).forEach((n) => known.add(n));
    }
    if (f.ledger) {
      const v = ledgerValue(f.ledger);
      if (!v) out.push(`${at}: the ledger line "${f.ledger}" is not true`);
      // The tick, and any check line before it once the answer is ringed, comes back to a value the child knows.
      else if (f.tick || (scene.lines[stage].kind === 'check' && rung !== null)) {
        const onBoardValues = Array.from(values.values());
        const comesBack = scene.givens.some((g) => g === R.toNumber(v)) || onBoardValues.some((w) => R.eq(w, v));
        if (!comesBack) out.push(`${at}: the check comes to ${num(v)}, which is neither given nor on the board`);
      } else if (!written.some((w) => R.eq(w, v)) && !(f.card && R.eq(f.card.units, v))) {
        out.push(`${at}: the ledger line "${f.ledger}" does not record this move`);
      }
      if (f.note && v) {
        const lhs = f.ledger.split('=')[0].trim();
        if (lhs !== f.note.text.trim()) out.push(`${at}: the ledger line does not match the note`);
      }
      if (ledgers.includes(f.ledger)) out.push(`${at}: the ledger line "${f.ledger}" is written twice`);
      if (ledgerWidthIn(f.ledger, t) > BOARD_W - 8) out.push(`${at}: the ledger line is too long`);
      ledgers.push(f.ledger);
      numbersOf(f.ledger).forEach((n) => known.add(n));
    }
    // Counts of what is drawn may be said.
    for (const b of scene.bars) {
      if (!shownNow.has(b.id)) continue;
      const count = b.parts.reduce((n, p) => n + (p.gap ?? 1), 0);
      known.add(count);
      // And how many parts of each size it has ("11 parts of 12 and a half part").
      const bySize = new Map<string, number>();
      for (const p of b.parts) if (p.gap === undefined) bySize.set(p.units.n + '/' + p.units.d, (bySize.get(p.units.n + '/' + p.units.d) ?? 0) + 1);
      bySize.forEach((n) => known.add(n));
    }
    for (const w of f.write ?? []) {
      if (!w.at.startsWith('brace:')) continue;
      const br = scene.braces.find((b) => b.id === w.at.slice(6));
      if (br) {
        const bar = scene.bars.find((b) => b.id === br.bar);
        known.add(br.parts.reduce((n, id) => n + (bar?.parts.find((p) => p.id === id)?.gap ?? 1), 0));
      }
    }
    written.forEach(knownQ);

    // Words.
    const texts = [f.say, f.ask?.prompt, f.ask?.ifNot, ...Object.values(f.ask?.replies ?? {}), ...(f.ask?.choices ?? [])];
    for (const t of texts) if (t && FORBIDDEN.test(t)) out.push(`${at}: "${t}" uses a word we never say to a child`);
    for (const n of numbersOf(f.say)) if (!known.has(n)) out.push(`${at}: says ${n}, which is not on the board or in the lesson`);
    if (f.say.trim().length === 0) out.push(`${at}: says nothing`);

    // The child's turn.
    if (f.ask) {
      asks++;
      const a = f.ask;
      if (a.choices.length < 2 || a.choices.length > 4) out.push(`${at}: a turn has two to four choices`);
      if (!(a.answer >= 0 && a.answer < a.choices.length)) out.push(`${at}: the turn's answer is not a choice`);
      if (new Set(a.choices).size !== a.choices.length) out.push(`${at}: two choices are the same`);
      if (!a.ifNot.trim()) out.push(`${at}: a turn needs a kind line for a miss`);
      for (const [k, lop] of Object.entries(a.lopsided ?? {})) {
        const c = Number(k);
        if (c === a.answer) out.push(`${at}: the right choice cannot be one-sided`);
        const shown = s.braceText.get(lop.brace);
        const truth = values.get('brace:' + lop.brace);
        const units = sumUnits(scene, lop.brace);
        if (!shown || !truth || !units) { out.push(`${at}: a one-sided choice points at brace ${lop.brace}, not written yet`); continue; }
        const picked = evalExpr(a.choices[c] ?? '');
        if (!picked || !R.eq(picked, lop.perUnit)) out.push(`${at}: the one-sided choice "${a.choices[c]}" is not ${num(lop.perUnit)} a part`);
        const broken = R.mul(units, lop.perUnit);
        if (R.eq(broken, truth)) out.push(`${at}: the one-sided choice does not break anything`);
        if (num(broken) === null) out.push(`${at}: the one-sided choice makes a value we cannot write`);
      }
    }

    // The ring and the tick.
    if (f.ring) {
      if (rung) out.push(`${at}: a second ring`);
      rung = f.ring;
      const key = f.ring.startsWith('chip:') ? f.ring : 'brace:' + f.ring;
      const v = values.get(key);
      if (!v && !(f.write ?? []).some((w) => w.at === key)) out.push(`${at}: the ring is on a brace with no value`);
      if (f.ring !== scene.answer.brace) out.push(`${at}: the ring is not on the answer`);
      if (v && !R.eq(v, scene.answer.value)) out.push(`${at}: the ring shows ${num(v)}, not the answer ${num(scene.answer.value)}`);
    }
    if (f.tick) {
      if (!f.ledger) out.push(`${at}: a tick needs a ledger line to tick`);
      if (i !== frames.length - 1) out.push(`${at}: the tick must be the last move`);
      ticked = true;
    }
    applyFrame(s, f);
  });

  if (asks > 2) out.push(`${asks} turns: at most two`);
  if (!rung) out.push('nothing is ringed');
  if (!ticked) out.push('the scene does not end on a ticked check');
  if (scene.lines[scene.lines.length - 1]?.kind !== 'check') out.push('the last stage must be the check');
  const answerValue = values.get(scene.answer.brace.startsWith('chip:') ? scene.answer.brace : 'brace:' + scene.answer.brace);
  if (!answerValue || !R.eq(answerValue, scene.answer.value)) out.push('the answer brace does not show the answer');
  if (num(scene.answer.value) === null) out.push('the answer is not a tidy number');

  // Labels that end up on the board fit and do not collide.
  for (const [id, text] of Array.from(s.partText.entries())) {
    const g = layout.bars.flatMap((b) => b.parts).find((p) => p.id === id);
    if (g && !fitsPartIn(text, g.w, t)) out.push(`part ${id}: "${text}" does not fit`);
  }
  for (const bar of scene.bars) {
    for (const p of bar.parts) {
      const g = layout.bars.flatMap((b) => b.parts).find((x) => x.id === p.id);
      if (!g) continue;
      const label = p.gap !== undefined ? gapLabelIn(p, g.w, t) : s.partText.get(p.id);
      if (p.gap !== undefined && !fitsPartIn(label as string, g.w, t)) out.push(`gap ${p.id}: "${label}" does not fit`);
      if (p.drawn && breakMarkXIn(g.w, label, t) === null) out.push(`part ${p.id}: no room for its break mark beside "${label ?? ''}"`);
    }
  }
  const placed = layout.braces.map((g) => ({ g, text: s.braceText.get(g.id) ?? '?' }));
  placed.forEach((a, i) => placed.slice(i + 1).forEach((b) => {
    if (a.g.y !== b.g.y) return;
    const ax = braceLabelXIn(a.g, a.text, t);
    const bx = braceLabelXIn(b.g, b.text, t);
    const overlapLabels = ax < bx + labelWidthIn(b.text, t) + 4 && bx < ax + labelWidthIn(a.text, t) + 4;
    const overlapBraces = a.g.x < b.g.x + b.g.w && b.g.x < a.g.x + a.g.w;
    if (overlapLabels || overlapBraces) out.push(`braces ${a.g.id} and ${b.g.id} collide`);
  }));
  if (scene.large || scene.scales) out.push(...groupedLayoutProblems(scene, s));
  if (scene.facts) out.push(...factProblems(scene));
  return out;
}

/** Scale groups: every bar on one that exists, groups drawn together and in their order. */
function scaleProblems(scene: BarScene): string[] {
  const out: string[] = [];
  if (!scene.scales) {
    if (scene.bars.some((b) => b.scale !== undefined)) out.push('a bar names a scale group, but the scene has none');
    return out;
  }
  const ids = scene.scales.map((g) => g.id);
  if (new Set(ids).size !== ids.length) out.push('two scale groups share an id');
  for (const g of scene.scales) if (R.sign(g.perUnit) <= 0) out.push(`scale ${g.id}: the value per unit must be positive`);
  const order: string[] = [];
  for (const b of scene.bars) {
    if (b.scale === undefined || !ids.includes(b.scale)) { out.push(`bar ${b.id} is on no scale group`); continue; }
    if (order[order.length - 1] !== b.scale) {
      if (order.includes(b.scale)) out.push(`scale ${b.scale}: its bars are not drawn together`);
      order.push(b.scale);
    }
  }
  if (order.some((g, i) => i > 0 && ids.indexOf(g) < ids.indexOf(order[i - 1]))) out.push('scale groups are drawn out of order');
  return out;
}

/** Where the large type and the scale groups put things: tags, chips and the rules fit the board. */
function groupedLayoutProblems(scene: BarScene, end: BarBoardState): string[] {
  const out: string[] = [];
  const t = typeOf(scene);
  const layout = barLayout(scene);
  if (layout.noteY === undefined && !noteBesideCard(scene, t)) out.push('a note and the card share one row but do not fit side by side');
  for (const b of scene.bars) {
    if (!b.tags) continue;
    if (b.tags.text !== '+' + (withUnit(b.tags.value, scene.unit) ?? '?')) out.push(`bar ${b.id}: its tag is written "${b.tags.text}"`);
    const spots = tagSpots(scene, layout, b.id);
    if (spots.length === 0) out.push(`bar ${b.id}: no room for its tags`);
    spots.forEach((a, i) => {
      if (a.x < 0 || a.x + a.w > BOARD_W) out.push(`bar ${b.id}: a tag runs off the board`);
      const next = spots[i + 1];
      if (next && a.x + a.w + 2 > next.x) out.push(`bar ${b.id}: two tags collide`);
    });
  }
  for (const c of layout.chips ?? []) if (c.x + c.w > BOARD_W) out.push(`chip ${c.id} runs off the board`);
  // Every chip that is written is drawn; every chip drawn is written.
  for (const c of scene.chips ?? []) if (!end.chipText.has(c.id)) out.push(`chip ${c.id} is never written`);
  // Nothing joins two scale groups: braces belong to one bar, and a ring or count to one bar's parts.
  if (scene.scales && (layout.rules ?? []).length !== new Set(scene.bars.map((b) => b.scale)).size - 1) out.push('a rule must sit between every two scale groups');
  void t;
  return out;
}
