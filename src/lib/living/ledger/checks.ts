/**
 * The ledger board's truth rules (design/living-maths/boards/money.md A4): everything untrue
 * or broken about a scene. Empty means it may be shown. Checked in the unit tests and again
 * at runtime before a child sees a scene (src/lib/living/registry.ts). Pure, client-safe.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { isMoney, money, numbersOf, percentText, readLine, tidy } from './money';
import { noun } from './narrate';
import { chipsDrawn, everyCursor, layoutState, ledgerStateAt, type LedgerState } from './board';
import { CALLOUT_GAP, crossesDrop, INSIDE_PAD, PLAIN_PAD, MIN_PART, MIN_READ, PHONE, QUIET, SIZES, layoutFor, pxPer, textWidth, type LedgerLayout } from './layout';
import type { LedgerBar, LedgerItem, LedgerScene } from './types';

const FORBIDDEN = /\b(wrong|incorrect|fail|failed|failure|error)\b/i;

/** Numbers any narration may say without them being on the board: "out of 100", "one per cent". */
const TEMPLATE_NUMBERS = new Set([1, 100]);

function isQ(v: unknown): v is Q {
  return !!v && typeof v === 'object' && Number.isSafeInteger((v as Q).n) && Number.isSafeInteger((v as Q).d) && (v as Q).d > 0;
}

/** Everything untrue or broken about a ledger scene. */
export function ledgerProblems(scene: LedgerScene): string[] {
  const out: string[] = [];
  const say = (m: string) => out.push(m);
  const bars = new Map(scene.bars.map((b) => [b.id, b]));
  const items = new Map(scene.bars.flatMap((b) => b.items.map((it) => [it.id, it] as const)));
  const entries = new Map(scene.book.map((e) => [e.id, e]));
  const chips = new Map(scene.chips.map((c) => [c.id, c]));

  if (scene.board !== 'ledger') say('not a ledger scene');
  if (scene.bars.length < 2 || scene.bars.length > 3) say('a ledger has two bars (or three)');
  const outBar = scene.bars.find((b) => b.side === 'out');
  const inBar = scene.bars.find((b) => b.side === 'in');
  if (!outBar || !inBar) { say('a bar for money out and a bar for money in'); return out; }

  // 1. Exact values, money in whole paise.
  const moneyValues: Array<[string, unknown]> = [];
  for (const b of scene.bars) {
    moneyValues.push([`bar ${b.id} total`, b.total]);
    for (const it of b.items) {
      moneyValues.push([`item ${it.id}`, it.value]);
      if (it.count) moneyValues.push([`item ${it.id} price`, it.count.each]);
      for (const m of it.merged ?? []) moneyValues.push([`item ${it.id} merged`, m]);
    }
  }
  moneyValues.push(['gap', scene.gap.value]);
  if (scene.percent?.route === 'onePercent') moneyValues.push(['1% card', scene.percent.card]);
  if (scene.perItem) { moneyValues.push(['per-item margin', scene.perItem.margin]); moneyValues.push(['per-item total', scene.perItem.total]); }
  for (const [what, v] of moneyValues) {
    if (!isQ(v)) { say(`${what} is not an exact value`); continue; }
    if (!isMoney(v)) say(`${what} is not whole paise`);
    if (R.sign(v) <= 0) say(`${what} is not more than nothing`);
  }
  if (out.length > 0) return out;

  for (const b of scene.bars) {
    // 2. Totals are the sum of their parts.
    if (b.items.length > 0) {
      const sum = b.items.reduce((s, it) => R.add(s, it.value), R.ZERO);
      if (!R.eq(sum, b.total)) say(`bar ${b.id}: its parts do not add up to its total`);
    }
    for (const it of b.items) {
      // 3. Count × price.
      if (it.count) {
        if (!Number.isInteger(it.count.n) || it.count.n <= 0) say(`item ${it.id}: the count is not a whole number`);
        else if (!R.eq(R.mul(R.q(it.count.n), it.count.each), it.value)) say(`item ${it.id}: count × price is not its value`);
      }
      if (it.merged) {
        const sum = it.merged.reduce((s, v) => R.add(s, v), R.ZERO);
        if (!R.eq(sum, it.value)) say(`item ${it.id}: the merged amounts do not add up`);
      }
    }
  }

  // 4, 5. One scale; no part under 6px on a phone.
  const scale = pxPer(scene, PHONE.w);
  for (const b of scene.bars) for (const it of b.items) {
    if (R.toNumber(it.value) * scale < MIN_PART - 1e-9) say(`item ${it.id} is under ${MIN_PART}px on a phone`);
  }

  // 6, 7, 8. The gap.
  const short = bars.get(scene.gap.short);
  const long = bars.get(scene.gap.long);
  if (!short || !long || short === long) say('the gap needs a shorter and a longer bar');
  else {
    if (R.cmp(long.total, short.total) <= 0) say('the gap: the longer bar is not longer');
    if (!R.eq(R.sub(long.total, short.total), scene.gap.value)) say('the gap is not the difference of the two totals');
    if (R.toNumber(scene.gap.value) * scale < MIN_PART - 1e-9) say(`the gap is under ${MIN_PART}px on a phone`);
    if (scene.gap.kind === 'profit' && long.side !== 'in') say('a profit, but the money in is not longer');
    if (scene.gap.kind === 'loss' && long.side !== 'out') say('a loss, but the money out is not longer');
    if (scene.gap.kind === 'discount' && (long.side !== 'out' || long.role !== 'marked')) say('a discount is drawn on the marked price');
    if (![outBar.id, inBar.id].includes(short.id) || ![outBar.id, inBar.id].includes(long.id)) say('the gap is between the money out and the money in');
  }

  // 9, 10, 11, 11a. The per cent.
  const p = scene.percent;
  if (p) {
    const base = bars.get(p.base);
    if (!base) say('the per cent names a base bar the scene does not have');
    else {
      if (base.side !== 'out') say('a per cent is out of the cost price (or the marked price)');
      const want = R.mul(R.div(scene.gap.value, base.total), R.q(100));
      if (!R.eq(p.value, want)) say('the per cent is not the gap over its base');
      if (p.route === 'fraction') {
        if (p.k < 2 || p.k > 12) say('the fraction route cuts into at most 12 parts');
        if (!R.eq(R.q(p.m, p.k), R.div(scene.gap.value, base.total))) say('the parts covered are not the gap over the base');
        if (p.m > p.k) say('the gap covers more than the base');
      }
      if (p.route === 'onePercent') {
        if (!R.eq(p.card, R.div(base.total, R.q(100)))) say('the 1% card is not the base ÷ 100');
        if (!R.eq(p.value, R.div(scene.gap.value, p.card))) say('the per cent is not the gap ÷ the 1% card');
      }
      if (p.route === 'chain') {
        for (const [a, b] of p.chain) if (b === 0 || !R.eq(R.q(a, b), R.div(scene.gap.value, base.total))) say(`the chain's ${a}/${b} is not the gap over the base`);
        if (p.chain[p.chain.length - 1][1] !== 100) say('the chain does not end out of 100');
      }
      const ringed = scene.lines.flatMap((s) => s.frames).find((f) => f.ring);
      if (!ringed || !ringed.say.includes(noun(base))) say('the per cent is said without its base');
      if (!percentText(p.value)) say('a per cent the board cannot write');
    }
  }
  if (scene.perItem) {
    const pi = scene.perItem;
    if (!R.eq(pi.margin, scene.gap.value)) say('the per-item card does not use the gap');
    if (!R.eq(R.mul(pi.margin, R.q(pi.n)), pi.total)) say('the per-item card is not count × gap');
  }

  // The answer is what the scene works out.
  const a = scene.answer;
  if (a.kind === 'gap' && !R.eq(a.value, scene.gap.value)) say('the ringed gap is not the gap');
  if (a.kind === 'total' && (!a.bar || !bars.has(a.bar) || !R.eq(a.value, (bars.get(a.bar) as LedgerBar).total))) say('the ringed total is not the bar total');
  if (a.kind === 'percent' && (!p || !R.eq(a.value, p.value) || a.text !== percentText(p.value))) say('the ringed per cent is not the per cent');
  if (a.kind === 'card' && (!scene.perItem || !R.eq(a.value, scene.perItem.total))) say('the ringed card is not the per-item total');
  if (a.kind === 'card') {
    const e = a.entry ? entries.get(a.entry) : undefined;
    const sh = e ? readLine(e.text) : null;
    if (!sh || sh.k !== 'bin' || !R.eq(sh.r, a.value)) say('the ringed card line does not end on the answer');
  }
  const rings = scene.lines.flatMap((s) => s.frames).filter((f) => f.ring).length;
  if (rings > 1) say('more than one ring');

  // Every book line with "=" is true.
  for (const e of scene.book) {
    if (e.text.includes('=') && !readLine(e.text)) say(`book line "${e.text}" is not true`);
  }
  if (scene.card && scene.card.includes('=') && !readLine(scene.card)) say(`the card "${scene.card}" is not true`);

  // References, and each thing happens once.
  const seenBook = new Set<string>();
  const seenAdd = new Set<string>();
  const frames = scene.lines.flatMap((s) => s.frames);
  for (const f of frames) {
    for (const id of f.add ?? []) {
      if (!items.has(id)) say(`frame adds unknown item ${id}`);
      if (seenAdd.has(id)) say(`item ${id} is added twice`);
      seenAdd.add(id);
    }
    for (const id of [...(f.show ?? []), ...(f.total ?? [])]) if (!bars.has(id)) say(`frame names unknown bar ${id}`);
    for (const id of f.chip ?? []) if (!chips.has(id)) say(`frame names unknown chip ${id}`);
    for (const id of f.book ?? []) {
      if (!entries.has(id)) say(`frame writes unknown book line ${id}`);
      if (seenBook.has(id)) say(`book line ${id} is written twice`);
      seenBook.add(id);
    }
    if (f.tick && !entries.has(f.tick)) say(`frame ticks unknown book line ${f.tick}`);
  }
  for (const b of scene.bars) for (const it of b.items) if (!seenAdd.has(it.id)) say(`item ${it.id} never slides in`);
  const end = ledgerStateAt(scene, { line: scene.lines.length - 1, frame: scene.lines[scene.lines.length - 1].frames.length - 1 });
  for (const b of scene.bars) if (!end.totals.has(b.id)) say(`bar ${b.id}'s total is never written`);
  if (!end.gap) say('the gap is never drawn');

  // 12, 13. Chips and said numbers: givens, or already on the board.
  const givens = new Set(scene.givens);
  for (const c of scene.chips) {
    if (c.entry) {
      const e = entries.get(c.entry);
      if (!e || !e.value || !R.eq(e.value, R.q(c.n))) say(`chip ${c.text} does not match its line`);
    } else if (!givens.has(c.n)) say(`chip ${c.text} is not a given or a written line`);
    if (!c.text.startsWith(`${c.n} `)) say(`chip ${c.text} does not show its count`);
    if (!bars.has(c.bar)) say(`chip ${c.text} names an unknown bar`);
    // 18. A chip is the count of the part it sits over: that part's own line is this count × a price.
    const it = (bars.get(c.bar)?.items ?? []).find((x) => x.id === c.item);
    if (!it) say(`chip ${c.text} counts no part of its bar`);
    else {
      const line = scene.book.find((e) => e.kind === 'item' && e.item === it.id);
      const sh = line ? readLine(line.text) : null;
      const usesCount = !!sh && sh.k === 'bin' && sh.op === '×' && R.eq(sh.r, it.value) && (R.eq(sh.a, R.q(c.n)) || R.eq(sh.b, R.q(c.n)));
      if (!it.count || it.count.n !== c.n || !usesCount) say(`chip ${c.text} is not the count of the part it sits over`);
    }
  }
  const on = new Set<number>([...Array.from(givens), ...Array.from(TEMPLATE_NUMBERS)]);
  const addText = (t: string) => { for (const n of numbersOf(tidy(t))) on.add(n); };
  const addQ = (v: Q) => on.add(R.toNumber(v));
  scene.lines.forEach((stage, l) => stage.frames.forEach((f, i) => {
    for (const id of f.book ?? []) { const e = entries.get(id); if (e) addText(e.text); }
    for (const id of f.chip ?? []) { const c = chips.get(id); if (c) on.add(c.n); }
    for (const id of f.total ?? []) { const b = bars.get(id); if (b) addQ(b.total); }
    for (const id of f.add ?? []) { const it = items.get(id); if (it) { addQ(it.value); if (it.count) { on.add(it.count.n); addQ(it.count.each); } } }
    if (f.gap) addQ(scene.gap.value);
    if (f.card && scene.card) addText(scene.card);
    if (f.card && scene.percent?.route === 'onePercent') addQ(scene.percent.card);
    if (f.ring) addText(scene.answer.text);
    if (f.cut && scene.percent?.route === 'fraction') { on.add(scene.percent.k); on.add(scene.percent.m); }
    const texts = [f.say, f.note ?? ''];
    for (const t of texts) {
      if (FORBIDDEN.test(t)) say(`frame ${l}.${i} uses a word children never hear: "${t}"`);
      for (const n of numbersOf(t)) if (!on.has(n)) say(`frame ${l}.${i} says ${n}, which is not a given or on the board yet`);
    }
  }));
  for (const t of [scene.card ?? '', ...scene.chips.map((c) => c.text), ...scene.bars.map((b) => b.name), scene.title]) {
    if (FORBIDDEN.test(t)) say(`"${t}" uses a word children never hear`);
  }

  // 14. The check stage is last, ticked, and says spent + profit = earned (or the other way round).
  const last = scene.lines[scene.lines.length - 1];
  if (!last || last.kind !== 'check') say('the check stage is not last');
  else {
    const ticked = last.frames[last.frames.length - 1]?.tick;
    const e = ticked ? entries.get(ticked) : undefined;
    const s = e ? readLine(e.text) : null;
    if (!e || !s || s.k !== 'bin') say('the check is not ticked on a true line');
    else if (short && long) {
      const g = scene.gap.value;
      const okAdd = s.op === '+' && R.eq(s.r, long.total) && ((R.eq(s.a, short.total) && R.eq(s.b, g)) || (R.eq(s.a, g) && R.eq(s.b, short.total)));
      const okSub = s.op === '−' && R.eq(s.a, long.total) && R.eq(s.b, short.total) && R.eq(s.r, g);
      if (!okAdd && !okSub) say('the check does not say spent + profit = earned (or earned + loss = spent)');
    }
  }
  if (scene.lines.slice(0, -1).some((s) => s.kind === 'check')) say('a check stage before the end');

  // 16. Phone, tablet and laptop: everything fits, and every number a child reads is 20px or more.
  for (const size of SIZES) {
    for (const c of everyCursor(scene)) {
      const st = ledgerStateAt(scene, c);
      const lay = layoutFor(scene, size.w, size.h, layoutState(scene, st));
      if (lay.big < MIN_READ || lay.row < MIN_READ) say(`text under ${MIN_READ}px at ${size.w}×${size.h}`);
      for (const pr of lay.problems) say(pr);
      if (lay.problems.length > 0) break;
      const drawn = drawingProblems(scene, st, lay);
      for (const pr of drawn) say(pr);
      if (drawn.length > 0) break;
    }
  }
  return Array.from(new Set(out));
}

/**
 * 18, 19. What the picture says at one moment, at one size:
 *   - every part in a bar carries its own value (inside it, or under it with the value's
 *     middle over the part), so no part is left for a child to guess, and no value sits on
 *     another part, and the drop line never runs through a value written inside a part;
 *   - every chip drawn is the count of the part it sits over (its middle over that part), is
 *     drawn only once that part is in, and clears the bar's name and total.
 */
export function drawingProblems(scene: LedgerScene, st: LedgerState, lay: LedgerLayout): string[] {
  const out: string[] = [];
  const at = `at ${lay.w}×${lay.h}`;
  const short = scene.bars.find((b) => b.id === scene.gap.short);
  const long = scene.bars.find((b) => b.id === scene.gap.long);
  const cut = lay.x0 + R.toNumber(short?.total ?? R.ZERO) * lay.scale;
  const gapR = lay.x0 + R.toNumber(long?.total ?? R.ZERO) * lay.scale;
  for (const b of scene.bars) {
    const row = lay.bars.find((r) => r.bar === b.id);
    if (!row) { out.push(`bar ${b.id} has no row ${at}`); continue; }
    const items = new Map<string, LedgerItem>(b.items.map((it) => [it.id, it]));
    let x = lay.x0;
    const under: Array<{ l: number; r: number }> = [];
    for (const it of b.items) {
      const w = R.toNumber(it.value) * lay.scale;
      const pc = row.pieces.find((p) => p.item === it.id);
      const px = x;
      x += w;
      if (!st.added.has(it.id)) continue;
      if (!pc || Math.abs(pc.x - px) > 0.5 || Math.abs(pc.w - w) > 0.5) { out.push(`part ${it.id} is not drawn at its place on the scale ${at}`); continue; }
      const m = money(it.value) as string;
      const plain = m.replace('₹', '');
      if (pc.inside) {
        const ok = pc.text === m || pc.text === plain || (!!it.label && pc.text === `${it.label} ${m}`);
        if (!ok) out.push(`part ${it.id} is labelled "${pc.text}", not its value ${m} ${at}`);
        if (pc.roomX < px - 0.5 || pc.roomX + pc.roomW > px + w + 0.5 || textWidth(pc.text, lay.row) + (pc.text === plain ? PLAIN_PAD : INSIDE_PAD) > pc.roomW + 1e-9) out.push(`part ${it.id}: its value does not fit inside it ${at}`);
        // The drop line never runs through a value written inside a part.
        if (crossesDrop(pc.text, lay.row, pc.roomX, pc.roomW, cut)) out.push(`part ${it.id}: the drop line runs through its value ${at}`);
      } else {
        if (pc.text !== m) out.push(`part ${it.id} is labelled "${pc.text}" under the bar, not its value ${m} ${at}`);
        if (row.calloutY === null) out.push(`part ${it.id}: its value has no row under the bar ${at}`);
        const mid = px + w / 2;
        const l = pc.labelX;
        const r = pc.labelX + textWidth(pc.text, lay.row);
        if (mid < l + 3 - 1e-6 || mid > r - 3 + 1e-6) out.push(`part ${it.id}: its value is not written under it ${at}`);
        if (l < lay.x0 - 0.5 || r > lay.right + 0.5) out.push(`part ${it.id}: its value runs out of the picture ${at}`);
        for (const o of under) if (l < o.r + CALLOUT_GAP - 1e-6 && r > o.l - CALLOUT_GAP + 1e-6) out.push(`part ${it.id}: its value runs into another part's ${at}`);
        if (!row.ownRow && st.gap && l < Math.max(gapR, lay.gapX + lay.gapW) + 1e-6 && r > Math.min(cut, lay.gapX) - 1e-6) out.push(`part ${it.id}: its value runs into the gap's brace or value ${at}`);
        under.push({ l, r });
      }
    }
    const nameEnd = lay.x0 + textWidth(b.name, QUIET) + 8;
    let prevEnd = nameEnd;
    for (const g of chipsDrawn(st, row)) {
      const c = scene.chips.find((x2) => x2.id === g.chip);
      const it = items.get(g.item);
      const pc = row.pieces.find((p) => p.item === g.item);
      if (!c || !it || !pc || c.item !== g.item || c.bar !== b.id) { out.push(`chip ${g.chip} is drawn over a part it does not count ${at}`); continue; }
      const mid = g.x + g.w / 2;
      if (mid < pc.x || mid > pc.x + pc.w) out.push(`chip ${c.text} does not sit over the part it counts ${at}`);
      if (g.x < prevEnd - 1e-6) out.push(`chip ${c.text} runs into the bar's name or another chip ${at}`);
      if (st.totals.has(b.id) && g.x + g.w > row.totalX + 1e-6) out.push(`chip ${c.text} runs into the bar's total ${at}`);
      if (g.x + g.w > lay.right + 0.5) out.push(`chip ${c.text} runs out of the picture ${at}`);
      prevEnd = g.x + g.w;
    }
  }
  return out;
}
