/**
 * Truth rules for the 'rule' digit-test scene (digitRule.ts), written apart from its
 * generator: everything is worked out again from the tiles and from Euclid. digitChecks.ts
 * walks the frames first (what is on the board when, where every number comes from) and hands
 * over what it saw.
 *
 *   - two numbers on the board, the HCF and the LCM given (in either order); the number we know
 *     is the scene's divisor; the other number is whole, and the two numbers' HCF and LCM, by
 *     Euclid, are exactly the ones given (so the three numbers really belong to two numbers);
 *   - the rows, in order: the rule "HCF × LCM = a × ?" (its words in the tiles' order, a the
 *     number we know), "h × l = P" from the two tiles, "P ÷ a = b" from that product and the
 *     rule's a, "other number = b" from the division, ringed, and the check "a × b = P",
 *     ticked last; every sum written is exactly true;
 *   - the answer is b; lines: number, result, check.
 */

import { numOf, rowTrue, type WalkSeen } from './digitSolveChecks';
import type { DigitScene } from './digitTypes';

type Bad = (msg: string) => void;

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export function ruleChecks(scene: DigitScene, seen: WalkSeen, bad: Bad): void {
  const { rows, src, frames } = seen;
  const rule = scene.rule;
  if (!rule) { bad('the HCF and the LCM are missing'); return; }
  const [n0, n1] = scene.numbers;
  if (scene.numbers.length !== 2 || !n0 || !n1) { bad('a rule scene shows two numbers'); return; }
  for (const n of scene.numbers) if (n.digits.some((c) => !/^\d$/.test(c)) || n.digits[0] === '0') { bad(`${n.digits.join('')} is not a whole number`); return; }
  const first = Number(n0.digits.join(''));
  const second = Number(n1.digits.join(''));
  const h = rule.hcf;
  const l = rule.lcm;
  if ((rule.lcmFirst ? [l, h] : [h, l]).join() !== [first, second].join()) bad('the tiles are not the HCF and the LCM');
  const a = scene.divisor;
  const P = h * l;
  if (!(a >= 1) || P % a !== 0) { bad(`the other number is not whole`); return; }
  const b = P / a;
  if (gcd(a, b) !== h || (a / gcd(a, b)) * b !== l) bad(`${a} and ${b} do not have HCF ${h} and LCM ${l}`);
  if (scene.answer !== b) bad(`the answer is ${b}, not ${scene.answer}`);

  const shown = seen.shownRows.map((id) => rows.get(id)!).filter(Boolean);
  if (shown.map((r) => r.kind).join() !== 'rule,prod,divide,result,check') bad('the rows are not: rule, product, division, answer, check');
  for (const r of shown) if (['prod', 'divide', 'check'].includes(r.kind) && rowTrue(r.tokens) !== true) bad(`row ${r.text} is not true`);
  const [ru, pr, dv, res, c] = shown;
  const key = (id: string, t: string) => `r:${id}:${t}`;

  if (ru) {
    const words = rule.lcmFirst ? 'LCM,×,HCF,=' : 'HCF,×,LCM,=';
    const t = ru.tokens;
    if (t.length !== 7 || t.slice(0, 4).map((x) => x.text).join() !== words || numOf(t[4]) !== a || t[5].text !== '×' || t[6].text !== '?') bad(`the rule row is not "${words.replace(/,/g, ' ')} ${a} × ?"`);
    else if (src(ru.id, t[4].id).join() !== 'given') bad('the number we know is not the question\'s own');
  }
  if (pr && ru) {
    const t = pr.tokens;
    if (t.length !== 5 || t[1].text !== '×' || numOf(t[0]) !== first || numOf(t[2]) !== second || numOf(t[4]) !== P) bad(`the product is not ${first} × ${second} = ${P}`);
    else if (src(pr.id, t[0].id).join() !== `n:${n0.id}` || src(pr.id, t[2].id).join() !== `n:${n1.id}`) bad('the product does not multiply the two tiles');
  }
  if (dv && pr && ru) {
    const t = dv.tokens;
    if (t.length !== 5 || t[1].text !== '÷' || numOf(t[0]) !== P || numOf(t[2]) !== a || numOf(t[4]) !== b) bad(`the division is not ${P} ÷ ${a} = ${b}`);
    else {
      if (src(dv.id, t[0].id).join() !== key(pr.id, pr.tokens[4].id)) bad('the division does not start from the product');
      if (src(dv.id, t[2].id).join() !== key(ru.id, ru.tokens[4]?.id ?? '')) bad('the division does not divide by the number we know');
    }
  }
  if (res && dv) {
    const t = res.tokens;
    if (t.length !== 3 || t[0].text !== 'other number' || t[1].text !== '=' || numOf(t[2]) !== b) bad(`the answer row is not "other number = ${b}"`);
    else if (src(res.id, t[2].id).join() !== key(dv.id, dv.tokens[4].id)) bad('the answer does not come from the division');
  }
  const rings = frames.map((f) => f.ringRow).filter(Boolean);
  if (!res || rings.length !== 1 || rings[0] !== res.id) bad('the answer row is not ringed, once');
  if (c && res && ru) {
    const t = c.tokens;
    if (t.length !== 5 || t[1].text !== '×' || numOf(t[0]) !== a || numOf(t[2]) !== b || numOf(t[4]) !== P) bad(`the check is not ${a} × ${b} = ${P}`);
    else if (src(c.id, t[0].id).join() !== key(ru.id, ru.tokens[4]?.id ?? '') || src(c.id, t[2].id).join() !== key(res.id, res.tokens[2]?.id ?? '')) bad('the check does not multiply the two numbers on the board');
    const lastLine = scene.lines[scene.lines.length - 1];
    if (lastLine?.kind !== 'check' || frames[frames.length - 1]?.tick !== c.id) bad('the scene does not end on the check, ticked');
  }
  if (scene.lines.map((x) => x.kind).join() !== 'number,result,check') bad('the lines are not: numbers, answer, check');
}
