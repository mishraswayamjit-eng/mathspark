/**
 * The expressions board's truth rules. Returns a list of problems; an empty list
 * means the scene may be shown. The unit tests run it over every scene the board
 * makes from the bank, and the registry runs it again before a child sees one.
 *
 * It reads the tokens on its own (a precedence parser, ./tokens.ts `evaluate`) and
 * compares each line with the one above; it does not reuse the generator's ladder.
 *
 *   1. each line is written exactly as its tokens;
 *   2. every solving line is worth exactly the scene's value, and so is the start
 *      line (with the given values put in for any letters);
 *   3. each solving line does exactly one job: one "number sign number" of the line
 *      above replaced by its exact result, and nothing else changes, except that a
 *      bracket holding only that job goes too;
 *   4. the job is the one the order allows: inside an innermost bracket (or the whole
 *      line, when there are no brackets), × and ÷ before + and −, leftmost first;
 *   5. every working note is worth exactly the token it becomes; every move points at
 *      something that is really there;
 *   6. every token of a line is shown exactly once, and nothing lights up before it is shown;
 *   7. the last solving line is one number, the scene's value, and it is ringed;
 *   8. every result is a decimal with at most three places; a result is negative only
 *      when the question has negative numbers, and never inside a bracket;
 *   9. nothing said uses words a child must never hear from us;
 *  10. a turn has exactly one choice that works, and each trap's line is worth
 *      something other than the scene's value;
 *  11. the check undoes the last step and ends, ticked, on the number the last step started from;
 *  12. phone budget: lines of at most 38 characters, at most 8 jobs, at most 8 tokens
 *      built at once.
 *  13. integer scenes (a number-line strip, design V3): plus and minus of whole numbers
 *      only; the marker starts on the start line's first number; every solving line
 *      and the check make exactly one hop, as the result drops in, starting where the
 *      last hop ended, its length and way matching the job (plus: right; minus: left;
 *      taking away a negative: right), landing on the number the ladder writes; the
 *      strip's ticks fit (at most 40, 0 among them) and every place the marker goes is
 *      on a tick; a "make zero" split line splits the start's number so its first part
 *      takes the start exactly to 0; a "which way?" turn has the two ways, the one that
 *      works is the hop's, and the other lands where hopping the other way would.
 *      Hops, markers, split lines and "which way?" turns appear only in integer scenes.
 *  14. a claim (what the keyed answer says the start line is) holds: an option is the start
 *      line as written; a statement's left side is the start line and its number the value;
 *      signs filled into the template's boxes, in order, give the start line (and the number
 *      after "=", when there is one, is the value); a bracket pair put round `inner` in
 *      `plain` gives the start line; values for the letters, put into the equation's left
 *      side, come to its right side; an equation's left side (with values put in for its
 *      letters) is the start line. The ring says the value.
 *  15. a run: each of the lesson's lines is true and starts from the one before; the ladder
 *      does exactly those steps, one per solving line, in order, with the same numbers.
 *  16. derived letters: each one's value is its expression worked out from the others.
 *  17. squares ("5²", "(3 + 2)²"): a square job replaces "n²" by n × n exactly, in an innermost
 *      group, the leftmost square there, before any sign in that group; no sign takes a number
 *      away from its "²"; a last step that is a square is checked by dividing by its number.
 *  18. gap scenes (the distance between a point below 0 and a point above it): the two ends are
 *      whole numbers on opposite sides of 0, pinned once, on the start line, at their own values,
 *      on ticks of the strip; the start line is exactly "A + B" with A the lower end's distance
 *      from 0 and B the higher end; the marker is put down once, at the lower end; there are
 *      exactly two hops, both on the start line, the first from the lower end to 0 as A appears,
 *      the second from 0 to the higher end as B appears, each as long as the number it shows and
 *      labelled with it; the answer is the higher end take away the lower end; the check works
 *      out exactly "higher − (lower)" and lands on the answer. No other line hops, and there is
 *      no "which way?" turn. Pins appear only in gap scenes.
 *  13 also holds on a strip whose marks go up in 5s or more (a scaled strip): every place the
 *      marker goes, and every pin, sits on a mark, and the tutor says once what each mark is worth.
 *  19. compare scenes (which is the greatest, the least, or is this statement true?): two to six
 *      different whole numbers, each on a tick of the strip; the start line is exactly the list,
 *      in the order given; on it the numbers are pinned one at a time, in that order, each pin
 *      as its own number lights up, and no pin is anywhere else; the order line holds every
 *      number exactly once, each copied from the list, sorted from least to greatest with "<"
 *      between (or, only for a statement written with ">", from greatest to least with ">"), so
 *      every sign between two numbers is true by where they sit; for greatest or least, the
 *      answer line is that one number, copied from the order line, and ringed; a "which is?"
 *      turn offers the list's numbers and the one that works is that number; for a statement,
 *      the order line is the statement and it is ringed. No marker, no hops, no notes, no check lines.
 *  20. parts (Grade 4): the lesson's single steps, each true, at least three, and at least one
 *      bringing together the results of two earlier steps; every result but the last is used by
 *      exactly one later step and the last makes the value; no step goes back to a number an
 *      earlier step made and a step has since used; the ladder does exactly those steps, one per
 *      solving line, in order, with the same numbers. A scene has parts or a run, not both.
 *  14 also covers a sign box (Grade 4): the template has exactly one box, the start line is the
 *      part before it (as written, letters still in), the part after it reads, and the keyed sign
 *      is true of the two parts' values (with the given values put in for any letters).
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import { earlierSource } from '../flow';
import { exprBoardAt, exprCursors } from './state';
import { MAX_TICKS, WAYS, type ExprHop, type ExprLine, type ExprOp, type ExprScene, type ExprToken } from './types';
import { UNDO, apply, coefValue, evaluate, evaluateText, isMulDiv, lineText, numText, numValue, readExpression, sayValue } from './tokens';
import { MAX_JOBS, MAX_LINE_CHARS } from './build';

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;

export function exprProblems(scene: ExprScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

function parseValue(s: string): Q {
  const m = /^(−?)(\d+)\/(\d+)$/.exec(s);
  if (m) return R.q((m[1] ? -1 : 1) * Number(m[2]), Number(m[3]));
  return numValue(s);
}

function check(scene: ExprScene, bad: (msg: string) => void): void {
  if (scene.board !== 'expr') bad('not an expressions scene');
  if (scene.compare || scene.check === 'order') { checkCompare(scene, bad); return; }
  if (scene.check !== 'undo' && scene.check !== 'testNumber' && scene.check !== 'gap') bad('unknown check');
  if (scene.lines.length < 3) { bad('too few lines'); return; }
  const terms = scene.check === 'testNumber';
  const given = new Map<string, Q>((scene.given ?? []).map((g) => [g.letter, R.parseDecimal(g.value)]));
  const kinds = scene.lines.map((l) => l.kind ?? 'solve');

  // Order of lines: start, then (subst or regroup), then solving lines, then the check lines.
  if (kinds[0] !== 'start') bad('the first line is not the start');
  const firstSolve = kinds.indexOf('solve');
  const hasSubst = kinds[1] === 'subst';
  const hasRegroup = kinds[1] === 'regroup';
  const hasSplit = kinds[1] === 'split';
  const ints = !!scene.numberLine;
  if (hasRegroup && !terms) bad('a regroup line outside like terms');
  if (hasSubst && terms) bad('values put in for like terms');
  if (hasSplit && !ints) bad('a split line outside an integer scene');
  if (kinds.lastIndexOf('split') > 1) bad('a split line that is not right after the start');
  if (firstSolve !== (hasSubst || hasRegroup || hasSplit ? 2 : 1)) bad('solving does not start right after the start');
  const checkAt = kinds.indexOf('check');
  const checkLines = terms ? 4 : 2;
  if (checkAt < 0 || checkAt !== scene.lines.length - checkLines || kinds.slice(checkAt).some((k) => k !== 'check')) bad(`the check is not the last ${checkLines} lines`);
  for (let i = firstSolve; i < checkAt; i++) if (kinds[i] !== 'solve') bad(`line ${i}: not a solving line among the solving lines`);
  if (hasSubst !== (given.size > 0)) bad('given values and the substitution line do not agree');
  const answer = checkAt - 1;
  const jobs = answer - firstSolve + 1;
  if (firstSolve < 0 || jobs < 1) { bad('no solving lines'); return; }
  if (jobs > MAX_JOBS) bad('more than eight jobs');

  // What every line is worth: a number, or (like terms) the same in the letter at 0, 1 and 2.
  const letter = terms ? scene.test?.letter ?? '' : '';
  const points = terms ? [R.q(0), R.q(1), R.q(2)] : [];
  const worth = (tokens: ExprToken[]): Q[] => (terms ? points.map((x) => evaluate(tokens, new Map([[letter, x]]))) : [evaluate(tokens, given)]);
  const same = (a: Q[], b: Q[]) => a.length === b.length && a.every((v, i) => R.eq(v, b[i]));
  const startWorth = worth(scene.lines[0].tokens);
  const value = terms ? R.ZERO : parseValue(scene.value);
  if (!terms && !R.eq(startWorth[0], value)) bad('the start line is not worth the scene\'s value');

  scene.lines.forEach((line, l) => {
    const where = `line ${l} (${line.text})`;
    if (lineText(line.tokens) !== line.text) bad(`${where}: text does not match its tokens`);
    if (line.text.length > MAX_LINE_CHARS) bad(`${where}: too long for the phone`);
    const ids = line.tokens.map((t) => t.id);
    if (new Set(ids).size !== ids.length) bad(`${where}: a token id is used twice`);
    // Numbers are written the board's way: negative only as "−n" first, "(−n)" anywhere.
    line.tokens.forEach((t, i) => {
      if (t.kind !== 'num') return;
      const v = numValue(t.text);
      if (R.sign(v) < 0) {
        if (!scene.negatives) bad(`${where}: a negative number in a question without them`);
        const inBrackets = '(−' + R.decimalText(v, 6) + ')';
        if (t.text !== inBrackets && !(i === 0 && t.text === '−' + R.decimalText(v, 6))) bad(`${where}: ${t.text} is not written the board's way`);
      }
    });
    if (line.kind === 'check') return;
    if (terms && line.tokens.some((t) => t.kind === 'var' && t.letter !== letter)) bad(`${where}: a letter other than ${letter}`);
    if (!terms && l >= firstSolve && line.tokens.some((t) => t.kind === 'var')) bad(`${where}: a letter left in the working`);
    if (!same(worth(line.tokens), startWorth)) bad(`${where}: not worth the same as the start line`);
    if (line.kind === 'subst') checkSubst(scene.lines[l - 1], line, given, bad);
    else if (line.kind === 'split') checkSplit(scene.lines[l - 1], line, bad, where);
    else if (line.kind === 'regroup') checkRegroup(scene.lines[l - 1], line, bad, where);
    else if (line.kind !== 'start') {
      if (terms) checkTermsJob(scene.lines[l - 1], line, bad, where);
      else checkJob(scene, scene.lines[l - 1], line, bad, where);
    }
  });
  if (terms && scene.lines[0].tokens.some((t) => t.kind === 'open' || t.kind === 'sq' || (t.kind === 'op' && isMulDiv(t.op)))) bad('like terms with brackets, times, divide or squares');

  // 7. The answer line.
  const ans = scene.lines[answer];
  if (terms) {
    const [v, o, n] = ans.tokens;
    const simplest = (ans.tokens.length === 1 && v?.kind === 'var') || (ans.tokens.length === 3 && v?.kind === 'var' && o?.kind === 'op' && n?.kind === 'num');
    if (!simplest) bad('the answer is not one letter term and one number');
    if (ans.text !== scene.value) bad('the answer line is not the scene\'s value');
    checkTest(scene, answer, checkAt, bad);
  } else {
    if (ans.tokens.length !== 1 || ans.tokens[0].kind !== 'num') bad('the last solving line is not one number');
    else if (!R.eq(numValue(ans.tokens[0].text), value)) bad('the last solving line is not the scene\'s value');
    if (scene.check === 'gap') checkGapCheck(scene, checkAt, value, bad);
    else checkUndo(scene, answer, checkAt, value, bad);
  }

  // 5, 6, 9, 10, 12: the moves.
  const noteIds = new Set<string>();
  scene.lines.forEach((line, l) => checkFrames(scene, line, l, noteIds, value, bad));

  const cursors = exprCursors(scene);
  for (const c of cursors) exprBoardAt(scene, c);
  const end = exprBoardAt(scene, cursors[cursors.length - 1]);
  if (!end.rings.has(answer)) bad('the answer is not ringed');
  if (!end.ticks.has(scene.lines.length - 1)) bad('the check is not ticked');
  for (const { note } of Array.from(end.notes.values())) if (note.place === 'slot') bad(`working note ${note.id} is never used`);
  const asks = scene.lines.flatMap((l) => l.frames).filter((f) => f.ask).length;
  if (asks > 2) bad('more than two turns');

  // 14-16. Claims, runs and derived letters.
  if (scene.claim) checkClaim(scene, answer, bad);
  if (scene.run) checkRun(scene, firstSolve, answer, bad);
  if (scene.parts) checkParts(scene, firstSolve, answer, bad);
  if (scene.derived) checkDerived(scene, given, bad);

  // 13 and 18. The number-line strip.
  if ((scene.gap !== undefined) !== (scene.check === 'gap')) bad('a gap scene is checked as a gap, and only a gap scene');
  if (scene.gap) {
    if (!ints) bad('a gap scene with no number line');
    else checkGap(scene, firstSolve, checkAt, bad);
  } else if (ints) checkStrip(scene, firstSolve, checkAt, bad);
  else if (scene.lines.some((l) => l.frames.some((f) => f.hop || f.marker !== undefined || f.ask?.wrongWay))) bad('hops on a scene with no number line');
  if (!scene.gap && scene.lines.some((l) => l.frames.some((f) => f.pins !== undefined))) bad('pins on a scene that is not a gap scene');
}

/** 18: a gap scene: both ends pinned, two hops through 0 as A and B appear, the check "high − (low)". */
function checkGap(scene: ExprScene, firstSolve: number, checkAt: number, bad: (msg: string) => void): void {
  const strip = scene.numberLine;
  const gap = scene.gap;
  if (!strip || !gap) return;
  const { min, max, step } = strip;
  if (![min, max, step].every(Number.isInteger) || step <= 0 || min % step !== 0 || max % step !== 0) bad('the strip\'s ticks are not whole steps');
  else if ((max - min) / step + 1 > MAX_TICKS) bad('more than 40 ticks on the strip');
  if (!(min <= 0 && 0 <= max) || min >= max) bad('the strip does not show 0');
  const onStrip = (v: Q, what: string) => {
    if (v.d !== 1 || R.toNumber(v) < min || R.toNumber(v) > max || R.toNumber(v) % step !== 0) bad(`${what} (${R.toNumber(v)}) is not on a tick of the strip`);
  };
  if (scene.given || scene.test || scene.claim || scene.run) bad('gap: not plain numbers');
  checkScaleSaid(scene, step, bad);
  scene.lines.forEach((line, l) => {
    for (const t of line.tokens) {
      const okOp = t.kind === 'op' && (t.op === '+' || t.op === '−');
      const okNum = t.kind === 'num' && numValue(t.text).d === 1;
      if (!okOp && !okNum) bad(`line ${l} (${line.text}): an integer scene is plus and minus of whole numbers only`);
    }
  });
  let low: Q;
  let high: Q;
  try {
    low = numValue(gap.low);
    high = numValue(gap.high);
  } catch {
    bad('gap: the ends are not numbers');
    return;
  }
  if (low.d !== 1 || high.d !== 1 || !(R.sign(low) < 0 && R.sign(high) > 0)) { bad('gap: the ends are not whole numbers on opposite sides of 0'); return; }
  onStrip(low, 'gap: the lower end');
  onStrip(high, 'gap: the higher end');
  if (!R.eq(parseValue(scene.value), R.sub(high, low))) bad('gap: the answer is not the higher end take away the lower end');

  // The start line is exactly "A + B": A the lower end's distance from 0, B the higher end.
  const start = scene.lines[0];
  const [A, P, B] = start.tokens;
  if (start.tokens.length !== 3 || A.kind !== 'num' || !P || P.kind !== 'op' || P.op !== '+' || !B || B.kind !== 'num') { bad('gap: the start line is not "A + B"'); return; }
  if (!R.eq(numValue(A.text), R.neg(low)) || !R.eq(numValue(B.text), high)) bad('gap: the start line is not the two distances from 0');
  if (firstSolve !== 1 || checkAt !== 2) bad('gap: not one solving line after the start');

  // The pins: once, on the start line, at the two ends.
  const pinFrames = scene.lines.flatMap((line, l) => line.frames.filter((f) => f.pins !== undefined).map((f) => ({ l, pins: f.pins as string[] })));
  if (pinFrames.length !== 1 || pinFrames[0].l !== 0) bad('gap: the ends are not pinned once, on the start line');
  else {
    const pins = pinFrames[0].pins.map((p) => numValue(p));
    if (pins.length !== 2 || !pins.some((p) => R.eq(p, low)) || !pins.some((p) => R.eq(p, high))) bad('gap: the pins are not at the two ends');
    pins.forEach((p) => onStrip(p, 'gap: a pin'));
  }

  // The marker: once, on the start line, at the lower end, before the first hop.
  const firstHop = start.frames.findIndex((f) => f.hop);
  const markerAt = start.frames.findIndex((f) => f.marker !== undefined);
  const markers = scene.lines.flatMap((line) => line.frames.filter((f) => f.marker !== undefined));
  if (markers.length !== 1 || markerAt < 0) { bad('gap: the marker is not put down once, on the start line'); return; }
  if (!R.eq(numValue(markers[0].marker as string), low)) bad('gap: the marker does not start at the lower end');
  if (firstHop >= 0 && markerAt > firstHop) bad('gap: a hop before the marker is down');

  // Exactly two hops, both on the start line: lower end to 0 as A appears, 0 to the higher end as B appears.
  const hops = scene.lines.flatMap((line, l) => line.frames.map((f, i) => ({ f, l, i })).filter(({ f }) => f.hop));
  if (hops.length !== 2 || hops.some(({ l }) => l !== 0)) { bad('gap: not exactly two hops, both on the start line'); return; }
  const want: Array<{ from: Q; to: Q; shows: ExprToken }> = [{ from: low, to: R.ZERO, shows: A }, { from: R.ZERO, to: high, shows: B }];
  hops.forEach(({ f }, k) => {
    const hop = f.hop as ExprHop;
    const from = numValue(hop.from);
    const to = numValue(hop.to);
    const w = want[k];
    if (!R.eq(from, w.from) || !R.eq(to, w.to)) bad(`gap: hop ${k + 1} does not go from ${R.toNumber(w.from)} to ${R.toNumber(w.to)}`);
    if (hop.by !== signed(R.sub(to, from))) bad(`gap: hop ${k + 1} is not labelled with its steps`);
    if (!(f.show ?? []).includes(w.shows.id)) bad(`gap: hop ${k + 1} does not come with its number`);
    if (w.shows.kind === 'num' && !R.eq(R.sub(to, from), numValue(w.shows.text))) bad(`gap: hop ${k + 1} is not as long as ${w.shows.kind === 'num' ? w.shows.text : '?'}`);
    onStrip(to, `gap: hop ${k + 1}'s landing`);
  });
  if (scene.lines.some((l) => l.frames.some((f) => f.ask?.wrongWay))) bad('gap: a "which way?" turn in a gap scene');
}

/** 18 (check): "higher − (lower)", worked out, lands on the answer. */
function checkGapCheck(scene: ExprScene, checkAt: number, value: Q, bad: (msg: string) => void): void {
  const gap = scene.gap;
  if (!gap) { bad('a gap check on a scene with no gap'); return; }
  const c1 = scene.lines[checkAt];
  const c2 = scene.lines[checkAt + 1];
  const [h, o, w] = c1.tokens;
  if (c1.tokens.length !== 3 || h.kind !== 'num' || !o || o.kind !== 'op' || !w || w.kind !== 'num') { bad('gap: the check line is not "higher − lower"'); return; }
  if (o.op !== '−' || !R.eq(numValue(h.text), numValue(gap.high)) || !R.eq(numValue(w.text), numValue(gap.low))) bad('gap: the check is not the higher end take away the lower end');
  if (c2.tokens.length !== 1 || c2.tokens[0].kind !== 'num') { bad('gap: the check does not end on one number'); return; }
  const landed = numValue(c2.tokens[0].text);
  if (!R.eq(apply(numValue(h.text), o.op, numValue(w.text)), landed)) bad('gap: the check\'s working is not worth where it lands');
  if (!R.eq(landed, value)) bad('gap: the check does not land on the answer');
  if (scene.lines.slice(checkAt).some((l) => l.frames.some((f) => f.hop))) bad('gap: a hop in the check');
}

/** 13 (split): "a ± b" → "a ± p ± q" with p + q = b, both whole and above 0, and a ± p exactly 0. */
function checkSplit(above: ExprLine, line: ExprLine, bad: (msg: string) => void, where: string): void {
  const [a, o, b] = above.tokens;
  const [a2, o2, p, o3, q] = line.tokens;
  if (above.tokens.length !== 3 || line.tokens.length !== 5) { bad(`${where}: a split line not made from one move`); return; }
  if (a.kind !== 'num' || o.kind !== 'op' || b.kind !== 'num' || !p || p.kind !== 'num' || !q || q.kind !== 'num' || !o3 || o3.kind !== 'op') {
    bad(`${where}: a split line not made from one move`);
    return;
  }
  if (a2.id !== a.id || o2.id !== o.id) bad(`${where}: the start's first number and sign do not come down`);
  if ([p.id, o3.id, q.id].some((id) => above.tokens.some((t) => t.id === id))) bad(`${where}: the split parts are not new`);
  if (o3.op !== o.op || (o.op !== '+' && o.op !== '−')) bad(`${where}: the split does not keep the move's sign`);
  const vp = numValue(p.text);
  const vq = numValue(q.text);
  if (vp.d !== 1 || vq.d !== 1 || R.sign(vp) <= 0 || R.sign(vq) <= 0) bad(`${where}: the split parts are not whole numbers above 0`);
  if (!R.eq(R.add(vp, vq), numValue(b.text))) bad(`${where}: ${p.text} and ${q.text} do not make ${b.text}`);
  if (!R.isZero(apply(numValue(a.text), o.op, vp))) bad(`${where}: the first part does not make zero`);
  const split = line.frames.find((f) => (f.show ?? []).includes(p.id));
  for (const id of [p.id, o3.id, q.id]) if (!split?.from?.[id]?.every((s) => s === b.id)) bad(`${where}: ${id} is not made from ${b.text}`);
}

/** 13: the strip, the marker and every hop. */
/** 13 (scaled strips): what the tutor says each mark is worth is what the strip draws, and only a scaled strip says it. */
function checkScaleSaid(scene: ExprScene, step: number, bad: (msg: string) => void): void {
  const said = scene.lines.flatMap((l) => l.frames).map((f) => f.say.match(/each mark is (\d+) more/)).filter((m): m is RegExpMatchArray => !!m);
  if (step > 1 && (said.length !== 1 || Number(said[0][1]) !== step)) bad(`the strip goes up in ${step}s but the tutor does not say so once`);
  if (step === 1 && said.length > 0) bad('the tutor gives a scale for a strip that goes up in ones');
}

function checkStrip(scene: ExprScene, firstSolve: number, checkAt: number, bad: (msg: string) => void): void {
  const strip = scene.numberLine;
  if (!strip) return;
  const { min, max, step } = strip;
  if (![min, max, step].every(Number.isInteger) || step <= 0 || min % step !== 0 || max % step !== 0) bad('the strip\'s ticks are not whole steps');
  else if ((max - min) / step + 1 > MAX_TICKS) bad('more than 40 ticks on the strip');
  if (!(min <= 0 && 0 <= max) || min >= max) bad('the strip does not show 0');
  const onStrip = (v: Q, what: string) => {
    if (v.d !== 1 || R.toNumber(v) < min || R.toNumber(v) > max || R.toNumber(v) % step !== 0) bad(`${what} (${R.toNumber(v)}) is not on a tick of the strip`);
  };
  if (scene.check !== 'undo' || scene.given || scene.test) bad('an integer scene that is not plain numbers checked by undoing');
  // Plus and minus of whole numbers only.
  scene.lines.forEach((line, l) => {
    for (const t of line.tokens) {
      const okOp = t.kind === 'op' && (t.op === '+' || t.op === '−');
      const okNum = t.kind === 'num' && numValue(t.text).d === 1;
      if (!okOp && !okNum) bad(`line ${l} (${line.text}): an integer scene is plus and minus of whole numbers only`);
    }
  });

  // The marker: put down once, on the start line, at its first number.
  const markers = scene.lines.flatMap((line, l) => line.frames.filter((f) => f.marker !== undefined).map((f) => ({ l, at: f.marker as string })));
  const first = scene.lines[0].tokens[0];
  if (markers.length !== 1 || markers[0].l !== 0) { bad('the marker is not put down once, on the start line'); return; }
  if (!first || first.kind !== 'num' || !R.eq(numValue(markers[0].at), numValue(first.text))) bad('the marker does not start on the first number');
  let at = numValue(markers[0].at);
  onStrip(at, 'the marker');
  checkScaleSaid(scene, step, bad);

  // Every hop, in order: from where the marker is, the job's length and way, onto the ladder's number.
  scene.lines.forEach((line, l) => {
    const where = `line ${l} (${line.text})`;
    const hops = line.frames.map((f, i) => ({ f, i })).filter(({ f }) => f.hop);
    const kind = line.kind ?? 'solve';
    const wantHop = (kind === 'solve' && l >= firstSolve) || l === checkAt + 1;
    if (!wantHop) {
      if (hops.length > 0) bad(`${where}: a hop on a line that makes no move`);
      return;
    }
    if (hops.length !== 1) { bad(`${where}: not exactly one hop`); return; }
    const { f, i } = hops[0];
    const hop = f.hop as ExprHop;
    const from = numValue(hop.from);
    const to = numValue(hop.to);
    if (!R.eq(from, at)) bad(`${where}: the hop does not start where the marker is`);
    onStrip(to, `${where}: the hop's landing`);
    if (hop.by !== signed(R.sub(to, from))) bad(`${where}: the hop is not labelled with its steps`);

    // The move this line makes: the job of the line above (or, for the check, the check's own working).
    const above = l === checkAt + 1 ? scene.lines[checkAt].tokens : scene.lines[l - 1].tokens;
    const made = line.tokens.filter((t) => !above.some((s) => s.id === t.id));
    const result = made.length === 1 && made[0].kind === 'num' ? made[0] : null;
    if (!result) { bad(`${where}: the hop's line makes no one number`); return; }
    // The result is shown by the hop's frame, so the marker lands as it drops in.
    if (!(f.show ?? []).includes(result.id)) bad(`${where}: the hop does not land as the result drops in`);
    if (!R.eq(numValue(result.text), to)) bad(`${where}: the hop lands on ${hop.to}, the ladder on ${result.text}`);
    const lit = line.frames[0]?.lift;
    const job = l === checkAt + 1 ? above : (lit ?? []).map((id) => above.find((t) => t.id === id));
    const [x, o, y] = job;
    if (!x || !o || !y || x.kind !== 'num' || o.kind !== 'op' || y.kind !== 'num' || job.length !== 3) {
      bad(`${where}: the hop's move is not number, sign, number`);
    } else {
      if (!R.eq(numValue(x.text), from)) bad(`${where}: the move does not start from the marker`);
      // Plus b hops b steps (right when b > 0); minus b hops −b steps (left, or right for a negative b).
      const steps = o.op === '+' ? numValue(y.text) : o.op === '−' ? R.neg(numValue(y.text)) : null;
      if (!steps || !R.eq(R.sub(to, from), steps)) bad(`${where}: the hop's length or way does not match ${lineText(job as ExprToken[])}`);
    }
    if (f.ask) {
      if (i === 0) bad(`${where}: a turn before the job is lit`);
      checkWayAsk(f.ask, from, to, onStrip, bad, where);
    }
    at = to;
  });
  // A "which way?" turn only before a hop.
  scene.lines.forEach((line, l) => line.frames.forEach((f) => {
    if (f.ask?.wrongWay && !f.hop) bad(`line ${l}: a "which way?" turn with no hop`);
  }));
}

/** "+9", "−11". */
function signed(v: Q): string {
  return (R.sign(v) < 0 ? '−' : '+') + (R.decimalText(R.abs(v), 6) ?? '?');
}

/** 13 (turn): the two ways; the one that works is the hop's way; the other lands where hopping that way would. */
function checkWayAsk(ask: NonNullable<ExprLine['frames'][number]['ask']>, from: Q, to: Q, onStrip: (v: Q, what: string) => void, bad: (msg: string) => void, where: string): void {
  if (!ask.wrongWay) return;
  if (ask.choices.length !== 2 || ask.choices[0] !== WAYS[0] || ask.choices[1] !== WAYS[1]) bad(`${where}: a "which way?" turn without the two ways`);
  const right = R.sign(R.sub(to, from)) > 0;
  if (R.isZero(R.sub(to, from))) bad(`${where}: a "which way?" turn on a hop of no steps`);
  if (ask.answer !== (right ? 1 : 0)) bad(`${where}: the way that works is not the hop's way`);
  const other = numValue(ask.wrongWay.to);
  if (!R.eq(other, R.sub(from, R.sub(to, from)))) bad(`${where}: the other way does not land where it would`);
  if (R.eq(other, to)) bad(`${where}: the other way lands on the same number`);
  onStrip(other, `${where}: the other way's landing`);
  if (ask.traps && Object.keys(ask.traps).length > 0) bad(`${where}: a "which way?" turn with order traps`);
}

/** 11 (undo): "answer, undo sign, the last step's number", landing on the number the last step started from. */
function checkUndo(scene: ExprScene, answer: number, checkAt: number, value: Q, bad: (msg: string) => void): void {
  const above = scene.lines[answer - 1];
  const c1 = scene.lines[checkAt];
  const c2 = scene.lines[checkAt + 1];
  // The last step was a square ("5²" → 25): undone by dividing by the number squared.
  if (above.tokens.length === 2 && above.tokens[0].kind === 'num' && above.tokens[1].kind === 'sq') {
    const base = numValue(above.tokens[0].text);
    const [ct, co, cb] = c1.tokens;
    if (c1.tokens.length !== 3 || ct.kind !== 'num' || co.kind !== 'op' || cb.kind !== 'num') { bad('the check line is not "answer, sign, number"'); return; }
    if (!R.eq(numValue(ct.text), value)) bad('the check does not start from the answer');
    if (co.op !== '÷' || !R.eq(numValue(cb.text), base)) bad('the check does not undo the square by dividing by its number');
    if (c2.tokens.length !== 1 || c2.tokens[0].kind !== 'num' || !R.eq(numValue(c2.tokens[0].text), base)) bad('the check does not land on the number squared');
    else if (!R.eq(apply(value, '÷', base), base)) bad('the check working is not worth where it lands');
    return;
  }
  const opT = above.tokens.find((t) => t.kind === 'op');
  if (above.tokens.filter((t) => t.kind === 'op').length !== 1 || !opT || opT.kind !== 'op') {
    bad('the line before the answer is not one job');
    return;
  }
  const nums = above.tokens.filter((t): t is Extract<ExprToken, { kind: 'num' }> => t.kind === 'num');
  const [ct, co, cb] = c1.tokens;
  if (c1.tokens.length !== 3 || ct.kind !== 'num' || co.kind !== 'op' || cb.kind !== 'num') {
    bad('the check line is not "answer, sign, number"');
    return;
  }
  if (!R.eq(numValue(ct.text), value)) bad('the check does not start from the answer');
  if (co.op !== UNDO[opT.op]) bad('the check does not undo the last step');
  if (nums.length !== 2 || !R.eq(numValue(cb.text), numValue(nums[1].text))) bad('the check does not undo with the last step\'s number');
  if (c2.tokens.length !== 1 || c2.tokens[0].kind !== 'num') {
    bad('the check does not end on one number');
    return;
  }
  const landed = numValue(c2.tokens[0].text);
  if (nums.length === 2 && !R.eq(landed, numValue(nums[0].text))) bad('the check does not land on where we were');
  if (!R.eq(apply(numValue(ct.text), co.op, numValue(cb.text)), landed)) bad('the check\'s working is not worth where it lands');
}

/** The tokens with the test value put in for the letter: "6x" → "6 × 2", "x" → "2". */
function withTest(tokens: ExprToken[], letter: string, value: string): string {
  return lineText(tokens.flatMap((t): ExprToken[] => {
    if (t.kind !== 'var') return [t];
    if (t.letter !== letter) return [t];
    return t.coef === '' ? [{ kind: 'num', id: '', text: value }] : [{ kind: 'num', id: '', text: t.coef }, { kind: 'op', id: '', op: '×' }, { kind: 'num', id: '', text: value }];
  }));
}

/** 11 (testNumber): the start line and the answer with the test value put in come to the same number. */
function checkTest(scene: ExprScene, answer: number, checkAt: number, bad: (msg: string) => void): void {
  const test = scene.test;
  if (!test || !/^\d+$/.test(test.value)) { bad('no test value'); return; }
  const [c1, c2, c3, c4] = scene.lines.slice(checkAt);
  if (c1.text !== withTest(scene.lines[0].tokens, test.letter, test.value)) bad('the first check line is not the start with the test value put in');
  if (c3.text !== withTest(scene.lines[answer].tokens, test.letter, test.value)) bad('the third check line is not the answer with the test value put in');
  for (const [line, from] of [[c2, c1], [c4, c3]] as const) {
    if (line.tokens.length !== 1 || line.tokens[0].kind !== 'num') { bad('a check result is not one number'); continue; }
    if (!R.eq(numValue(line.tokens[0].text), evaluate(from.tokens))) bad('a check result is not what its line comes to');
  }
  if (c2.text !== c4.text) bad('the two check results do not match');
}

/** The regroup line: the same signed terms, letter terms first, first term unchanged. */
function checkRegroup(above: ExprLine, line: ExprLine, bad: (msg: string) => void, where: string): void {
  const signed = (tokens: ExprToken[]) => tokens.map((t, i) => (i % 2 === 0 ? (i === 0 ? '+' : lineText([tokens[i - 1]])) + lineText([t]) + '#' + t.id : '')).filter(Boolean);
  const a = signed(above.tokens);
  const b = signed(line.tokens);
  if ([...a].sort().join(' ') !== [...b].sort().join(' ')) bad(`${where}: the terms or their signs changed`);
  if (above.tokens[0]?.id !== line.tokens[0]?.id) bad(`${where}: the first term moved`);
  const order = line.tokens.filter((t) => t.kind === 'var' || t.kind === 'num').map((t) => t.kind);
  if (order.lastIndexOf('var') > order.indexOf('num') && order.includes('num')) bad(`${where}: the letter terms are not together in front`);
  if (above.tokens.map((t) => t.id).sort().join(' ') !== line.tokens.map((t) => t.id).sort().join(' ')) bad(`${where}: parts appeared or went`);
}

/** Like terms: one pair of letter terms added, or (once they are all added) one sum of plain numbers. */
function checkTermsJob(above: ExprLine, line: ExprLine, bad: (msg: string) => void, where: string): void {
  const A = above.tokens;
  const B = line.tokens;
  const aIds = new Set(A.map((t) => t.id));
  const made = B.filter((t) => !aIds.has(t.id));
  if (made.length !== 1) { bad(`${where}: not exactly one new part`); return; }
  const r = made[0];
  const at = B.indexOf(r);
  const expect = [...A.slice(0, at).map((t) => t.id), r.id, ...A.slice(at + 3).map((t) => t.id)];
  if (expect.join(' ') !== B.map((t) => t.id).join(' ')) { bad(`${where}: more than one job, or parts moved`); return; }
  const [x, o, y] = A.slice(at, at + 3);
  if (!x || !o || !y || o.kind !== 'op') { bad(`${where}: no job`); return; }
  const varPairs = A.some((t, i) => t.kind === 'var' && A[i + 2]?.kind === 'var');
  if (x.kind === 'var' && y.kind === 'var') {
    if (r.kind !== 'var' || r.letter !== x.letter || y.letter !== x.letter) bad(`${where}: not like terms`);
    else if (o.op !== '+' || !R.eq(coefValue(r.coef), R.add(coefValue(x.coef), coefValue(y.coef)))) bad(`${where}: ${lineText([x, o, y])} is not ${lineText([r])}`);
    if (A.findIndex((t, i) => t.kind === 'var' && A[i + 2]?.kind === 'var') !== at) bad(`${where}: not the leftmost pair`);
  } else if (x.kind === 'num' && y.kind === 'num') {
    if (varPairs) bad(`${where}: plain numbers added while like terms wait`);
    if (A[at - 1]?.kind !== 'op' || (A[at - 1] as { op: string }).op !== '+') bad(`${where}: the plain numbers do not start with a plus`);
    if (A.findIndex((t) => t.kind === 'num') !== at) bad(`${where}: not the leftmost plain numbers`);
    const v = apply(numValue(x.text), o.op, numValue(y.text));
    if (r.kind !== 'num' || !R.eq(numValue(r.text), v)) bad(`${where}: ${lineText([x, o, y])} is not ${lineText([r])}`);
    if (R.sign(v) <= 0) bad(`${where}: plain numbers that come to nothing or less`);
    if (R.decimalText(v, 3) === null) bad(`${where}: a result that is not a short decimal`);
  } else {
    bad(`${where}: a letter term and a plain number joined`);
  }
}

/** The substitution line: every letter term becomes "coef × value" (or the value); all else comes down. */
function checkSubst(start: ExprLine, subst: ExprLine, given: Map<string, Q>, bad: (msg: string) => void): void {
  const want: string[] = [];
  for (const t of start.tokens) {
    if (t.kind !== 'var') { want.push(t.id + '|' + lineText([t])); continue; }
    const v = given.get(t.letter);
    if (!v) { bad(`no value for ${t.letter}`); return; }
    const vt = numText(v, false) ?? '?';
    if (t.coef === '') want.push('*|' + vt);
    else want.push('*|' + t.coef, '*|×', '*|' + vt);
  }
  const got = subst.tokens.map((t) => (start.tokens.some((s) => s.id === t.id) ? t.id : '*') + '|' + lineText([t]));
  if (want.join(' ') !== got.join(' ')) bad('the substitution line is not the start with the values put in');
}

/** Rules 3, 4 and 8: one job, the one the order allows, with a clean result. */
function checkJob(scene: ExprScene, above: ExprLine, line: ExprLine, bad: (msg: string) => void, where: string): void {
  const A = above.tokens;
  const B = line.tokens;
  const aIds = new Set(A.map((t) => t.id));
  const bIds = new Set(B.map((t) => t.id));
  const made = B.filter((t) => !aIds.has(t.id));
  const gone = A.map((t, i) => ({ t, i })).filter(({ t }) => !bIds.has(t.id));
  if (made.length !== 1 || made[0].kind !== 'num') { bad(`${where}: not exactly one new number`); return; }
  const r = made[0];
  // 17. A square: "n²" replaced by n × n, the leftmost square of an innermost group.
  if (gone.length === 2 && gone[0].t.kind === 'num' && gone[1].t.kind === 'sq' && gone[1].i === gone[0].i + 1) {
    checkSquareJob(A, B, gone[0].i, r, bad, where);
    return;
  }
  // The job: three tokens in a row on the line above, number sign number, that are gone.
  const k = gone.findIndex(({ t, i }) => t.kind === 'num' && A[i + 1]?.kind === 'op' && A[i + 2]?.kind === 'num' && !bIds.has(A[i + 1].id) && !bIds.has(A[i + 2].id));
  if (k < 0) { bad(`${where}: no "number sign number" was done`); return; }
  const at = gone[k].i;
  const [x, o, y] = [A[at], A[at + 1], A[at + 2]];
  if (x.kind !== 'num' || o.kind !== 'op' || y.kind !== 'num') return;
  const extra = gone.filter(({ i }) => i < at || i > at + 2);
  const fills = A[at - 1]?.kind === 'open' && A[at + 3]?.kind === 'close';
  if (extra.length > 0) {
    if (!(fills && extra.length === 2 && extra[0].i === at - 1 && extra[1].i === at + 3)) bad(`${where}: more than one job on this line`);
  } else if (fills) {
    bad(`${where}: a bracket holding one number is kept`);
  }
  // Everything else is the same, in the same order, with the result where the job was.
  const removed = new Set(gone.map(({ t }) => t.id));
  const expect = A.flatMap((t, i) => (i === at ? [r.id] : removed.has(t.id) ? [] : [t.id]));
  if (expect.join(' ') !== B.map((t) => t.id).join(' ')) bad(`${where}: other parts moved or changed`);
  for (const t of B) {
    const old = A.find((s) => s.id === t.id);
    if (old && lineText([old]) !== lineText([t])) bad(`${where}: ${t.id} changed on its way down`);
  }

  // The result, exactly.
  const v = apply(numValue(x.text), o.op, numValue(y.text));
  if (!R.eq(numValue(r.text), v)) bad(`${where}: ${x.text} ${o.op} ${y.text} is not ${r.text}`);
  if (R.decimalText(v, 3) === null) bad(`${where}: a result that is not a short decimal`);

  // The order: an innermost group, × ÷ before + −, leftmost of its rank.
  let open = -1;
  let close = A.length;
  for (let i = at - 1; i >= 0; i--) {
    if (A[i].kind === 'close') { bad(`${where}: the job's group is not innermost`); return; }
    if (A[i].kind === 'open') { open = i; break; }
  }
  for (let i = at + 3; i < A.length; i++) {
    if (A[i].kind === 'open') { bad(`${where}: there is a bracket inside the job's group`); return; }
    if (A[i].kind === 'close') { close = i; break; }
  }
  if (open < 0 && A.some((t) => t.kind === 'open')) bad(`${where}: a job outside the brackets while brackets remain`);
  for (let i = open + 1; i < close; i++) if (A[i].kind === 'open' || A[i].kind === 'close') bad(`${where}: the job's group is not innermost`);
  const ops = A.slice(open + 1, close).filter((t): t is Extract<ExprToken, { kind: 'op' }> => t.kind === 'op');
  if (A.slice(open + 1, close).some((t) => t.kind === 'sq')) bad(`${where}: a sign done while a square waits`);
  if (A[at + 3]?.kind === 'sq' && !fills) bad(`${where}: a number taken away from its square`);
  const rank = isMulDiv(o.op);
  if (!rank && ops.some((t) => isMulDiv(t.op))) bad(`${where}: plus or minus done while times or divide wait`);
  const firstOfRank = ops.find((t) => isMulDiv(t.op) === rank);
  if (firstOfRank && firstOfRank.id !== o.id) bad(`${where}: not the leftmost job of its kind`);

  if (R.sign(v) < 0) {
    if (!scene.negatives) bad(`${where}: a negative result in a question without negative numbers`);
    if (open >= 0) bad(`${where}: a negative result inside a bracket`);
  }
}

function checkFrames(scene: ExprScene, line: ExprLine, l: number, noteIds: Set<string>, value: Q, bad: (msg: string) => void): void {
  const where = `line ${l} (${line.text})`;
  const ids = line.tokens.map((t) => t.id);
  const above = l > 0 ? new Set(scene.lines[l - 1].tokens.map((t) => t.id)) : new Set<string>();
  const sourceOk = (s: string): boolean => {
    if (s.startsWith('note:')) return noteIds.has(s.slice(5));
    const earlier = earlierSource(s);
    if (earlier) return earlier.line < l && scene.lines[earlier.line].tokens.some((t) => t.id === earlier.id);
    return above.has(s);
  };
  const sourceText = (s: string): string | null => {
    const earlier = earlierSource(s);
    const t = earlier ? scene.lines[earlier.line]?.tokens.find((x) => x.id === earlier.id) : scene.lines[l - 1]?.tokens.find((x) => x.id === s);
    return t ? lineText([t]) : null;
  };
  const shown: string[] = [];
  for (const frame of line.frames) {
    if (FORBIDDEN.test(frame.say)) bad(`${where}: a forbidden word in "${frame.say}"`);
    if (!frame.say.trim()) bad(`${where}: a frame with nothing said`);
    let built = 0;
    for (const note of frame.notes ?? []) {
      if (noteIds.has(note.id)) bad(`${where}: note id ${note.id} used twice`);
      noteIds.add(note.id);
      if (note.place !== 'slot') bad(`${where}: note ${note.id} is not a working note`);
      if (!ids.includes(note.at)) bad(`${where}: note ${note.id} is not over a token of this line`);
      for (const s of note.from ?? []) if (!sourceOk(s)) bad(`${where}: note ${note.id} comes from nothing (${s})`);
      const target = line.tokens.find((t) => t.id === note.at);
      if (target && target.kind === 'var') {
        // Like terms: the note and the term are the same at several values of the letter.
        for (const x of [R.q(0), R.q(1), R.q(2)]) {
          const m = new Map([[target.letter, x]]);
          if (!R.eq(evaluateText(note.text, m), R.mul(coefValue(target.coef), x))) bad(`${where}: note "${note.text}" is not ${lineText([target])}`);
        }
        built++;
        continue;
      }
      if (!target || target.kind !== 'num') { bad(`${where}: note ${note.id} does not become a number`); continue; }
      if (!R.eq(evaluateText(note.text), numValue(target.text))) bad(`${where}: note "${note.text}" is not ${target.text}`);
      built++;
    }
    for (const id of frame.show ?? []) {
      if (!ids.includes(id)) bad(`${where}: shows ${id}, which is not on this line`);
      if (shown.includes(id)) bad(`${where}: shows ${id} twice`);
      shown.push(id);
      const sources = frame.from?.[id];
      if (!sources && l > 0 && !above.has(id)) bad(`${where}: ${id} has no source and is not on the line above`);
      if (sources && sources.length === 0) bad(`${where}: ${id} is written from nothing`);
      for (const s of sources ?? []) if (!sourceOk(s)) bad(`${where}: ${id} comes from nothing (${s})`);
      // A plain copy (one source, written the same) glides like a part coming straight down;
      // anything made from a note, from several parts or written differently is built.
      if (sources && (sources.length > 1 || sources.some((src) => src.startsWith('note:') || sourceText(src) !== lineText([line.tokens.find((t) => t.id === id) as ExprToken])))) built++;
    }
    if (built > 8) bad(`${where}: more than eight things built at once`);
    for (const s of frame.strike ?? []) {
      if (s.startsWith('note:') ? !noteIds.has(s.slice(5)) : !above.has(s)) bad(`${where}: crosses out ${s}, which is not there`);
      const t = scene.lines[l - 1]?.tokens.find((x) => x.id === s);
      if (t && t.kind !== 'open' && t.kind !== 'close') bad(`${where}: crosses out something other than a bracket`);
    }
    for (const id of frame.lift ?? []) if (!above.has(id)) bad(`${where}: lights up ${id}, which is not on the line above`);
    for (const id of frame.focus ?? []) if (!shown.includes(id)) bad(`${where}: lights up ${id} before it is shown`);
    for (const a of frame.arcs ?? []) for (const id of [a.from, ...a.to]) if (!above.has(id)) bad(`${where}: arc touches ${id}, not on the line above`);
    if (frame.ask) checkAsk(scene, l, frame.ask, value, bad, where);
  }
  const a = [...shown].sort();
  const b = [...ids].sort();
  if (a.length !== b.length || a.some((v, i) => v !== b[i])) bad(`${where}: not every token is shown exactly once`);
}

function checkAsk(scene: ExprScene, l: number, ask: NonNullable<ExprLine['frames'][number]['ask']>, value: Q, bad: (msg: string) => void, where: string): void {
  if (ask.answer < 0 || ask.answer >= ask.choices.length) bad(`${where}: ask answer out of range`);
  if (new Set(ask.choices).size !== ask.choices.length) bad(`${where}: two choices are the same`);
  if (ask.choices.length < 2) bad(`${where}: a turn with one choice`);
  for (const said of [ask.prompt, ask.ifNot, ...Object.values(ask.replies ?? {})]) {
    if (FORBIDDEN.test(said)) bad(`${where}: a forbidden word in "${said}"`);
  }
  for (const c of Object.keys({ ...ask.replies, ...ask.traps }).map(Number)) {
    if (c === ask.answer || c >= ask.choices.length) bad(`${where}: a reply for the choice that works`);
  }
  // A "which way do we hop?" turn is checked with the strip (13).
  if (ask.wrongWay) {
    if (!scene.numberLine) bad(`${where}: a "which way?" turn with no number line`);
    return;
  }
  // The choice that works is this line's job; every other choice is a trap that changes the value.
  const A = scene.lines[l - 1].tokens;
  const job = A.filter((t) => !scene.lines[l].tokens.some((s) => s.id === t.id) && (t.kind === 'num' || t.kind === 'op'));
  if (ask.choices[ask.answer] !== lineText(job)) bad(`${where}: the choice that works is not the job done`);
  ask.choices.forEach((_, c) => {
    if (c === ask.answer) return;
    const trap = ask.traps?.[c];
    if (!trap) { bad(`${where}: choice ${c} has no trap`); return; }
    const at = A.findIndex((t) => t.id === trap.takes[0]);
    if (at < 0 || A[at + 1]?.id !== trap.takes[1] || A[at + 2]?.id !== trap.takes[2]) { bad(`${where}: trap ${c} does not take three parts in a row`); return; }
    if (lineText(A.slice(at, at + 3)) !== ask.choices[c]) bad(`${where}: trap ${c} is not the choice it stands for`);
    // The board shows the trap's line after "≠", so it must be that line with the trap done first.
    const [x, o, y] = A.slice(at, at + 3);
    if (x.kind !== 'num' || o.kind !== 'op' || y.kind !== 'num') { bad(`${where}: trap ${c} is not number, sign, number`); return; }
    const done = numText(apply(numValue(x.text), o.op, numValue(y.text)), at === 0);
    if (done === null || trap.text !== lineText([...A.slice(0, at), { kind: 'num', id: 'trap', text: done }, ...A.slice(at + 3)])) {
      bad(`${where}: trap ${c} does not show its line with that part done first`);
    }
    const worth = evaluateText(trap.text);
    if (R.eq(worth, value)) bad(`${where}: trap ${c} comes to the same value, so it is not a trap`);
    if (!R.eq(worth, parseValue(trap.value))) bad(`${where}: trap ${c} is not worth what it says`);
  });
}

/** The line as the board writes it ("3 × 25 − 13 + 4"), or null when it is not one the board reads. */
function tidyText(src: string): string | null {
  try {
    let n = 0;
    return lineText(readExpression(src, () => 'c' + ++n));
  } catch {
    return null;
  }
}

/** "expression = number": the two sides, or null. */
function sides(text: string): { left: string; right: Q } | null {
  const i = text.lastIndexOf('=');
  if (i < 0 || text.indexOf('=') !== i) return null;
  try {
    return { left: text.slice(0, i).trim(), right: numValue(text.slice(i + 1).trim().replace(/^-/, '−')) };
  } catch {
    return null;
  }
}

/** The boxes a template leaves for signs: "□", "[box]" or a run of underscores. */
const BOX = /□|\[box\]|_{2,}/g;

/** 14: the start line is what the keyed answer says it is. */
function checkClaim(scene: ExprScene, answer: number, bad: (msg: string) => void): void {
  const claim = scene.claim;
  if (!claim) return;
  const start = scene.lines[0].text;
  const value = parseValue(scene.value);
  const ring = scene.lines[answer].frames.find((f) => f.ring);
  if (!ring || !ring.say.includes(sayValue(value))) bad('claim: the ring does not say the value');
  if (scene.numberLine) bad('claim: on an integer scene');
  switch (claim.kind) {
    case 'option': {
      if (tidyText(claim.text) !== start) bad('claim: the start line is not the keyed option');
      break;
    }
    case 'statement': {
      const s = sides(claim.text);
      if (!s) { bad('claim: the statement is not "expression = number"'); break; }
      if (tidyText(s.left) !== start) bad('claim: the start line is not the statement\'s left side');
      if (!R.eq(s.right, value)) bad('claim: the statement\'s number is not the value');
      break;
    }
    case 'signs': {
      const boxes = claim.template.match(BOX) ?? [];
      if (boxes.length < 2 || boxes.length !== claim.signs.length) { bad('claim: the signs do not fill the boxes'); break; }
      if (claim.signs.some((g) => !['+', '−', '×', '÷', '='].includes(g))) bad('claim: a sign the board does not know');
      let k = 0;
      const filled = claim.template.replace(BOX, () => claim.signs[k++]);
      const eq = filled.split('=');
      if (eq.length > 2) { bad('claim: more than one "=" once the signs are in'); break; }
      if (tidyText(eq[0]) !== start) bad('claim: the signs in the boxes do not give the start line');
      if (eq.length === 2) {
        let target: Q | null = null;
        try { target = numValue(eq[1].trim()); } catch { target = null; }
        if (!target || !R.eq(target, value)) bad('claim: the template\'s number is not the value');
      }
      break;
    }
    case 'brackets': {
      const plain = tidyText(claim.plain);
      const inner = tidyText(claim.inner);
      if (!plain || !inner) { bad('claim: the template or the brackets do not read'); break; }
      if (!/[+−×÷]/.test(inner)) bad('claim: brackets round a single number');
      const toks = scene.lines[0].tokens;
      const pairs: Array<[number, number]> = [];
      const stack: number[] = [];
      toks.forEach((t, i) => {
        if (t.kind === 'open') stack.push(i);
        if (t.kind === 'close') { const o = stack.pop(); if (o !== undefined && toks[o].kind === 'open' && (toks[o] as { glyph: string }).glyph === '(') pairs.push([o, i]); }
      });
      const fits = pairs.filter(([o, c]) => lineText(toks.filter((_, i) => i !== o && i !== c)) === plain && lineText(toks.slice(o + 1, c)) === inner);
      if (fits.length !== 1) bad('claim: the start line is not the template with one pair of brackets round the keyed part');
      if (claim.target !== undefined && !R.eq(parseValue(claim.target), value)) bad('claim: the brackets do not make the target');
      break;
    }
    case 'side': {
      const parts = claim.text.split('=');
      if (parts.length !== 2 || !tidyText(parts[1])) { bad('claim: the equation does not read'); break; }
      if (tidyText(parts[0]) !== start) bad('claim: the start line is not the equation\'s left side');
      if (!scene.given || scene.given.length === 0) bad('claim: an equation side with no values for its letters');
      break;
    }
    case 'box': {
      const boxes = claim.template.match(BOX) ?? [];
      if (boxes.length !== 1) { bad('claim: the template does not have exactly one box'); break; }
      if (!['<', '>', '='].includes(claim.sign)) { bad('claim: a sign that does not compare'); break; }
      const [left, right] = claim.template.split(BOX).map((p) => p.trim());
      if (tidyText(left) !== start) bad('claim: the start line is not the part before the box');
      if (!tidyText(right)) { bad('claim: the part after the box does not read'); break; }
      const given = new Map<string, Q>((scene.given ?? []).map((g) => [g.letter, R.parseDecimal(g.value)]));
      try {
        const l = evaluateText(left, given);
        const r = evaluateText(right, given);
        if (!R.eq(l, value)) bad('claim: the part before the box is not worth the value');
        const c = R.cmp(l, r);
        if ((c < 0 ? '<' : c > 0 ? '>' : '=') !== claim.sign) bad('claim: the keyed sign is not true of the two parts');
      } catch {
        bad('claim: the two parts cannot be worked out');
      }
      break;
    }
    case 'values': {
      const s = sides(claim.equation);
      if (!s) { bad('claim: the equation is not "expression = number"'); break; }
      if (tidyText(s.left) !== start) bad('claim: the start line is not the equation\'s left side');
      if (!R.eq(s.right, value)) bad('claim: the values do not make the equation true');
      const letters = new Set(scene.lines[0].tokens.flatMap((t) => (t.kind === 'var' ? [t.letter] : [])));
      const given = new Set((scene.given ?? []).map((g) => g.letter));
      if (letters.size === 0 || letters.size !== given.size || Array.from(letters).some((l) => !given.has(l))) bad('claim: the values are not one for each letter');
      break;
    }
  }
}

const RUN_LINE = /^(\d+(?:\.\d+)?) ([+−×÷]) (\d+(?:\.\d+)?) = (\d+(?:\.\d+)?)$/;

/** 15: the ladder does the lesson's run of single steps, one per solving line, in order. */
function checkRun(scene: ExprScene, firstSolve: number, answer: number, bad: (msg: string) => void): void {
  const run = scene.run ?? [];
  if (run.length < 2) bad('run: fewer than two steps');
  if (scene.given || scene.numberLine || scene.check !== 'undo') bad('run: not a plain ladder');
  const solving = scene.lines.slice(firstSolve, answer + 1);
  if (solving.length !== run.length) { bad('run: the ladder does not have one line per step'); return; }
  let before: Q | null = null;
  run.forEach((text, i) => {
    const m = RUN_LINE.exec(text);
    if (!m) { bad(`run: step ${i} (${text}) is not "number sign number = number"`); before = null; return; }
    const a = numValue(m[1]);
    const b = numValue(m[3]);
    const c = numValue(m[4]);
    if (!R.eq(apply(a, m[2] as ExprOp, b), c)) bad(`run: step ${i} (${text}) is not true`);
    if (i > 0 && before && !R.eq(a, before) && !R.eq(b, before)) bad(`run: step ${i} (${text}) does not start from the step before`);
    before = c;
    const line = solving[i];
    const note = line.frames.flatMap((f) => f.notes ?? []).find((n) => n.place === 'slot');
    if (!note || note.text !== `${m[1]} ${m[2]} ${m[3]}`) bad(`run: line ${firstSolve + i} does not do step ${i} (${text})`);
    const made = note ? line.tokens.find((t) => t.id === note.at) : undefined;
    if (!made || made.kind !== 'num' || !R.eq(numValue(made.text), c)) bad(`run: line ${firstSolve + i} does not make ${m[4]}`);
  });
}

/** 20 (Grade 4): the ladder does the lesson's steps that come together from parts, in order. */
function checkParts(scene: ExprScene, firstSolve: number, answer: number, bad: (msg: string) => void): void {
  const parts = scene.parts ?? [];
  if (parts.length < 3) bad('parts: fewer than three steps');
  if (scene.run) bad('parts: a scene with both parts and a run');
  if (scene.given || scene.numberLine || scene.check !== 'undo') bad('parts: not a plain ladder');
  const solving = scene.lines.slice(firstSolve, answer + 1);
  if (solving.length !== parts.length) { bad('parts: the ladder does not have one line per step'); return; }
  const steps = parts.map((text) => RUN_LINE.exec(text));
  if (steps.some((m) => !m)) { bad('parts: a step is not "number sign number = number"'); return; }
  const ms = steps as RegExpExecArray[];
  // Which earlier result each step uses: the latest not yet used, with that value.
  const used = new Array<boolean>(ms.length).fill(false);
  let joins = 0;
  ms.forEach((m, i) => {
    const a = numValue(m[1]);
    const b = numValue(m[3]);
    const c = numValue(m[4]);
    if (!R.eq(apply(a, m[2] as ExprOp, b), c)) bad(`parts: step ${i} (${parts[i]}) is not true`);
    let takes = 0;
    for (const v of [a, b]) {
      for (let j = i - 1; j >= 0; j--) {
        if (!used[j] && R.eq(numValue(ms[j][4]), v)) { used[j] = true; takes++; break; }
      }
    }
    if (takes === 2) joins++;
    // A step that makes again a number an earlier step made and a step has since used is the
    // lesson checking (going back to where it was), not working.
    if (ms.slice(0, i).some((e, j) => used[j] && R.eq(numValue(e[4]), c))) bad(`parts: step ${i} (${parts[i]}) goes back to a number already used`);
    const line = solving[i];
    const note = line.frames.flatMap((f) => f.notes ?? []).find((n) => n.place === 'slot');
    if (!note || note.text !== `${m[1]} ${m[2]} ${m[3]}`) bad(`parts: line ${firstSolve + i} does not do step ${i} (${parts[i]})`);
    const made = note ? line.tokens.find((t) => t.id === note.at) : undefined;
    if (!made || made.kind !== 'num' || !R.eq(numValue(made.text), c)) bad(`parts: line ${firstSolve + i} does not make ${m[4]}`);
  });
  if (joins === 0) bad('parts: no step brings two parts together');
  if (used.slice(0, -1).some((u) => !u)) bad('parts: a step whose result is never used');
  if (!R.eq(numValue(ms[ms.length - 1][4]), parseValue(scene.value))) bad('parts: the last step does not make the value');
}

/** 16: each derived letter's value is its expression worked out from the others. */
function checkDerived(scene: ExprScene, given: Map<string, Q>, bad: (msg: string) => void): void {
  for (const d of scene.derived ?? []) {
    const v = given.get(d.letter);
    if (!v) { bad(`derived: ${d.letter} has no value`); continue; }
    if (new RegExp(`(^|[^a-zA-Z])${d.letter}([^a-zA-Z]|$)`).test(d.expr)) bad(`derived: ${d.letter} comes from itself`);
    try {
      if (!R.eq(evaluateText(d.expr, given), v)) bad(`derived: ${d.letter} = ${d.expr} is not ${R.toNumber(v)}`);
    } catch {
      bad(`derived: ${d.expr} cannot be worked out`);
    }
  }
}

/** 17: a square job: "n²" becomes n × n, inside an innermost group, leftmost, before any sign there. */
function checkSquareJob(A: ExprToken[], B: ExprToken[], at: number, r: ExprToken, bad: (msg: string) => void, where: string): void {
  const n = A[at];
  if (n.kind !== 'num' || r.kind !== 'num') return;
  const v = numValue(n.text);
  if (R.sign(v) < 0) bad(`${where}: a negative number squared`);
  if (!R.eq(numValue(r.text), R.mul(v, v))) bad(`${where}: ${n.text}² is not ${r.text}`);
  const expect = [...A.slice(0, at).map((t) => t.id), r.id, ...A.slice(at + 2).map((t) => t.id)];
  if (expect.join(' ') !== B.map((t) => t.id).join(' ')) bad(`${where}: other parts moved or changed`);
  let open = -1;
  let close = A.length;
  for (let i = at - 1; i >= 0; i--) {
    if (A[i].kind === 'close') { bad(`${where}: the square's group is not innermost`); return; }
    if (A[i].kind === 'open') { open = i; break; }
  }
  for (let i = at + 2; i < A.length; i++) {
    if (A[i].kind === 'open') { bad(`${where}: there is a bracket inside the square's group`); return; }
    if (A[i].kind === 'close') { close = i; break; }
  }
  if (open < 0 && A.some((t) => t.kind === 'open')) bad(`${where}: a square outside the brackets while brackets remain`);
  const firstSq = A.findIndex((t, i) => i > open && i < close && t.kind === 'num' && A[i + 1]?.kind === 'sq');
  if (firstSq !== at) bad(`${where}: not the leftmost square`);
}

/** 19: a compare scene: pins at true places, the order line sorted and true, the right one picked out. */
function checkCompare(scene: ExprScene, bad: (msg: string) => void): void {
  const cmpr = scene.compare;
  if (!cmpr || scene.check !== 'order') { bad('compare: a compare scene is checked by its order, and only a compare scene'); return; }
  if (scene.gap || scene.given || scene.test || scene.claim || scene.run || scene.derived) bad('compare: not plain numbers');
  const strip = scene.numberLine;
  if (!strip) { bad('compare: no number line'); return; }
  const { min, max, step } = strip;
  checkScaleSaid(scene, step, bad);
  if (![min, max, step].every(Number.isInteger) || step <= 0 || min % step !== 0 || max % step !== 0) bad('the strip\'s ticks are not whole steps');
  else if ((max - min) / step + 1 > MAX_TICKS) bad('more than 40 ticks on the strip');
  if (!(min <= 0 && 0 <= max) || min >= max) bad('the strip does not show 0');
  const onStrip = (v: Q, what: string) => {
    if (v.d !== 1 || R.toNumber(v) < min || R.toNumber(v) > max || R.toNumber(v) % step !== 0) bad(`${what} (${R.toNumber(v)}) is not on a tick of the strip`);
  };
  let values: Q[];
  try {
    values = cmpr.numbers.map((t) => numValue(t));
  } catch {
    bad('compare: the numbers do not read');
    return;
  }
  if (values.length < 2 || values.length > 6) bad('compare: not two to six numbers');
  if (values.some((v) => v.d !== 1)) bad('compare: a number that is not whole');
  if (new Set(values.map((v) => R.toNumber(v))).size !== values.length) bad('compare: a number listed twice');
  values.forEach((v) => onStrip(v, 'compare: a number'));
  const statement = cmpr.ask === 'statement';
  const kinds = scene.lines.map((l) => l.kind ?? 'solve');
  const want = statement ? ['start', 'order'] : ['start', 'order', 'solve'];
  if (kinds.join(' ') !== want.join(' ')) { bad(`compare: the lines are not ${want.join(', ')}`); return; }

  // Every line: written as its tokens, short enough, ids used once; every token shown once.
  scene.lines.forEach((line, l) => {
    const where = `line ${l} (${line.text})`;
    if (lineText(line.tokens) !== line.text) bad(`${where}: text does not match its tokens`);
    if (line.text.length > MAX_LINE_CHARS) bad(`${where}: too long for the phone`);
    const ids = line.tokens.map((t) => t.id);
    if (new Set(ids).size !== ids.length) bad(`${where}: a token id is used twice`);
    const above = l > 0 ? scene.lines[l - 1].tokens : [];
    const shown: string[] = [];
    for (const f of line.frames) {
      if (FORBIDDEN.test(f.say)) bad(`${where}: a forbidden word in "${f.say}"`);
      if (!f.say.trim()) bad(`${where}: a frame with nothing said`);
      if (f.hop || f.marker !== undefined || f.notes?.length || f.strike?.length || f.lift?.length || f.arcs?.length) bad(`${where}: a hop, marker, note or crossing-out in a compare scene`);
      if (f.pins !== undefined && l !== 0) bad(`${where}: pins off the start line`);
      for (const id of f.show ?? []) {
        if (!ids.includes(id)) bad(`${where}: shows ${id}, which is not on this line`);
        if (shown.includes(id)) bad(`${where}: shows ${id} twice`);
        shown.push(id);
        for (const src of f.from?.[id] ?? []) if (!above.some((t) => t.id === src)) bad(`${where}: ${id} comes from nothing (${src})`);
        if (l > 0 && !f.from?.[id]) bad(`${where}: ${id} has no source`);
      }
      for (const id of f.focus ?? []) if (!shown.includes(id)) bad(`${where}: lights up ${id} before it is shown`);
      if (f.ask) {
        const ask = f.ask;
        for (const said of [ask.prompt, ask.ifNot, ...Object.values(ask.replies ?? {})]) if (FORBIDDEN.test(said)) bad(`${where}: a forbidden word in "${said}"`);
        if (ask.traps || ask.wrongWay) bad(`${where}: a compare turn with traps or ways`);
      }
    }
    if ([...shown].sort().join(' ') !== [...ids].sort().join(' ')) bad(`${where}: not every token is shown exactly once`);
  });

  // The start line is the list, as given.
  const L0 = scene.lines[0].tokens;
  const listNums = L0.filter((t): t is Extract<ExprToken, { kind: 'num' }> => t.kind === 'num');
  const shapeOk = L0.length === 2 * values.length - 1 && L0.every((t, i) => (i % 2 === 0 ? t.kind === 'num' : t.kind === 'sep'));
  if (!shapeOk || listNums.length !== values.length || !listNums.every((t, i) => R.eq(numValue(t.text), values[i]))) { bad('compare: the start line is not the list as given'); return; }

  // The pins: one at a time, in the list's order, each with its own number lit.
  const pinFrames = scene.lines[0].frames.filter((f) => f.pins !== undefined);
  if (pinFrames.length !== values.length) bad('compare: not one pin for each number');
  pinFrames.forEach((f, k) => {
    const pins = (f.pins ?? []).map((p) => numValue(p));
    if (pins.length !== k + 1 || !pins.every((p, i) => R.eq(p, values[i]))) bad(`compare: pin ${k + 1} does not add ${R.toNumber(values[k] ?? R.ZERO)} to the ones before`);
    if (!listNums[k] || !(f.focus ?? []).includes(listNums[k].id)) bad(`compare: pin ${k + 1} does not light up its number`);
    pins.forEach((p) => onStrip(p, 'compare: a pin'));
  });

  // The order line: every number once, copied from the list, sorted, with true signs between.
  const L1 = scene.lines[1];
  const T = L1.tokens;
  const from = Object.assign({}, ...L1.frames.map((f) => f.from ?? {})) as Record<string, string[]>;
  if (T.length !== 2 * values.length - 1 || !T.every((t, i) => (i % 2 === 0 ? t.kind === 'num' : t.kind === 'rel'))) { bad('compare: the order line is not numbers with signs between'); return; }
  const rels = T.filter((t): t is Extract<ExprToken, { kind: 'rel' }> => t.kind === 'rel');
  const desc = rels.length > 0 && rels[0].rel === '>';
  if (rels.some((r) => r.rel !== rels[0].rel)) bad('compare: the order line mixes < and >');
  if (desc && !statement) bad('compare: a greatest-first order outside a statement');
  const orderNums = T.filter((t): t is Extract<ExprToken, { kind: 'num' }> => t.kind === 'num');
  const sorted = [...values].sort((a, b) => (desc ? R.cmp(b, a) : R.cmp(a, b)));
  if (!orderNums.every((t, i) => R.eq(numValue(t.text), sorted[i]))) bad('compare: the order line is not the numbers in order');
  T.forEach((t, i) => {
    if (t.kind !== 'rel') return;
    const a = numValue((T[i - 1] as { text: string }).text);
    const b = numValue((T[i + 1] as { text: string }).text);
    if (!(t.rel === '<' ? R.cmp(a, b) < 0 : R.cmp(a, b) > 0)) bad(`compare: ${lineText([T[i - 1], t, T[i + 1]])} is not true`);
    const src = from[t.id] ?? [];
    if (src.length !== 2 || src[0] !== (from[T[i - 1].id] ?? [])[0] || src[1] !== (from[T[i + 1].id] ?? [])[0]) bad(`compare: the sign ${i} is not made from the two numbers beside it`);
  });
  const used = new Set<string>();
  orderNums.forEach((t) => {
    const src = from[t.id] ?? [];
    const orig = listNums.find((x) => x.id === src[0]);
    if (src.length !== 1 || !orig || !R.eq(numValue(orig.text), numValue(t.text))) bad(`compare: ${t.text} on the order line is not copied from the list`);
    else if (used.has(orig.id)) bad(`compare: ${t.text} is copied twice`);
    else used.add(orig.id);
  });

  // The answer.
  const end = exprBoardAt(scene, exprCursors(scene)[exprCursors(scene).length - 1]);
  const asks = scene.lines.flatMap((l) => l.frames).filter((f) => f.ask);
  if (asks.length > 2) bad('more than two turns');
  if (statement) {
    if (!cmpr.statement || cmpr.statement !== L1.text) bad('compare: the order line is not the statement');
    if (values.length !== 2) bad('compare: a statement about more than two numbers');
    if (scene.value !== L1.text) bad('compare: the scene\'s value is not the statement');
    if (!end.rings.has(1)) bad('compare: the statement is not ringed');
    if (asks.length > 0) bad('compare: a turn on a statement');
    return;
  }
  const extreme = cmpr.ask === 'least' ? sorted[0] : sorted[sorted.length - 1];
  const L2 = scene.lines[2];
  const a = L2.tokens[0];
  if (L2.tokens.length !== 1 || a.kind !== 'num' || !R.eq(numValue(a.text), extreme)) bad(`compare: the answer is not the ${cmpr.ask}`);
  else {
    const src = Object.assign({}, ...L2.frames.map((f) => f.from ?? {}))[a.id] as string[] | undefined;
    const s0 = src && src.length === 1 ? orderNums.find((t) => t.id === src[0]) : undefined;
    if (!s0 || !R.eq(numValue(s0.text), extreme)) bad('compare: the answer is not copied from its place on the order line');
  }
  if (!R.eq(numValue(scene.value), extreme)) bad('compare: the scene\'s value is not the answer');
  if (!end.rings.has(2)) bad('compare: the answer is not ringed');
  for (const f of asks) {
    const ask = f.ask as NonNullable<typeof f.ask>;
    if (ask.choices.length !== values.length || !ask.choices.every((c, i) => listNums[i] && c === listNums[i].text)) bad('compare: the turn does not offer the list\'s numbers');
    const right = ask.choices.map((c, i) => ({ c, i })).filter(({ c }) => { try { return R.eq(numValue(c), extreme); } catch { return false; } });
    if (right.length !== 1 || ask.answer !== right[0].i) bad(`compare: the choice that works is not the ${cmpr.ask}`);
    for (const c of Object.keys(ask.replies ?? {}).map(Number)) if (c === ask.answer) bad('compare: a reply for the choice that works');
  }
}
