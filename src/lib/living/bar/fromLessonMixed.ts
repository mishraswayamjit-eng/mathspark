/**
 * The bar board's lesson readers for the second round of mixed stories (gr5_mixed only;
 * design/living-maths/boards/mixed-speed-round2.md): ages given only as a sum, one age moved
 * twice, a balance put right twice (one tape in equal steps), an average with a newcomer, and
 * one share given with how many more or fewer the other has. Each reads the question's own
 * lines and the lesson's finished sums (./ops.ts); every sum it uses must be there, exact and in
 * order, and every number it starts from must be told in the story. Anything uncertain: no match.
 * fromLesson.ts tries these after every other recipe, in gr5_mixed only, and splices and checks
 * the scene exactly as it does for those. Nothing here grades, scores or saves, and nothing calls
 * a model.
 */

import * as R from '../build/rational';
import type { Q } from '../build/rational';
import type { TeachBeat } from '@/lib/teach/types';
import { numbersIn } from '../lessonParts';
import { numbersOf } from './arith';
import { givensBefore, startFor, storyText, type Match, type Recipe } from './lesson';
import { isOp, opsOf, type Op } from './ops';
import { buildAverageJoin, buildMoreTotal, buildSteps } from './recipesMixed2';

function keyedOne(keyed: string): number | null {
  const ns = numbersIn(keyed);
  return ns.length === 1 ? ns[0] : null;
}

const qv = (x: number) => R.q(Math.round(x * 100), 100);

/** The number appears in the text, on its own. */
function told(text: string, v: Q): boolean {
  return numbersOf(text).some((x) => Math.abs(x - R.toNumber(v)) < 1e-9);
}

/** The lesson's label lines in its first two beats (the question as the lesson writes it). */
function questionLabels(beats: TeachBeat[]): string[] {
  return beats.slice(0, 2).flatMap((b) => (b.board ?? []).flatMap((op) => (op.op === 'write' && op.label ? [op.text.replace(/\s+/g, ' ').trim()] : [])));
}

/** The lesson asks a choosing question in the beat just before the scene starts. */
function askedJustBefore(beats: TeachBeat[], start: { beat: number }): boolean {
  return beats[start.beat - 1]?.ask?.kind === 'choose';
}

// ── One tape in equal steps ──────────────────────────────────────────────────

const SUM_LABEL = /^(?:(.+?):\s*)?((?:Mr |Mrs )?[A-Za-z]+(?:\s*\+\s*(?:Mr |Mrs )?[A-Za-z]+)+)\s*=\s*(\d+)\s*years?(\s+now)?$/;
const ONE_LABEL = /^In (\d+) years ([A-Z][a-z]+) will be (\d+)$/;
const WHO = /\bages of ((?:Mr\.? |Mrs\.? )?[A-Z][a-z]+(?:(?:, | and )(?:his |her )?(?:[A-Z][a-z]+|wife|son|daughter|husband|father|mother|brother|sister))+)/;
const BALANCE_WHAT = /^(Spent|Income) Rs\.?\s?(\d+), but entered as (income|spending)$/;
const BALANCE_SHOWN = /^Balance shown = Rs\.?\s?(\d+)$/;

interface StepStory {
  kind: 'ages' | 'balance';
  name: string;
  who: string;
  names: string[];
  per: number;
  known: Q;
  knownWhen: string;
  /** Balance: the amount and which way the fix goes. */
  amount?: Q;
  dir?: 1 | -1;
}

function stepStory(beats: TeachBeat[], question: string): StepStory | null {
  const labels = questionLabels(beats);
  for (const l of labels) {
    const m = SUM_LABEL.exec(l);
    if (!m) continue;
    const names = m[2].split('+').map((x) => x.trim());
    const w = WHO.exec(question);
    if (!w) return null;
    const who = w[1].replace(/\bMr\.\s/, 'Mr ').replace(/\bMrs\.\s/, 'Mrs ');
    const parts = who.split(/, | and /);
    if (parts.length !== names.length || names.length < 2 || names.length > 3) return null;
    // Every name the lesson adds is one of the people the question names.
    if (!names.every((nm) => who.includes(nm))) return null;
    if (!/\bsum\b|\badd up\b/i.test(question)) return null;
    const pre = m[1]?.trim();
    const knownWhen = pre ? (/^\d{4}$/.test(pre) ? `in ${pre}` : /^in \d+ years?$/i.test(pre) ? pre.toLowerCase() : '') : m[4] ? 'now' : '';
    return { kind: 'ages', name: 'Together', who, names, per: names.length, known: R.q(Number(m[3])), knownWhen };
  }
  for (const l of labels) {
    const m = ONE_LABEL.exec(l);
    if (!m) continue;
    return { kind: 'ages', name: m[2], who: m[2], names: [m[2]], per: 1, known: R.q(Number(m[3])), knownWhen: `in ${m[1]} years` };
  }
  const what = labels.map((l) => BALANCE_WHAT.exec(l)).find(Boolean);
  const shown = labels.map((l) => BALANCE_SHOWN.exec(l)).find(Boolean);
  if (what && shown) {
    const spentAsIncome = what[1] === 'Spent' && what[3] === 'income';
    const incomeAsSpent = what[1] === 'Income' && what[3] === 'spending';
    if (!spentAsIncome && !incomeAsSpent) return null;
    return {
      kind: 'balance', name: 'Balance', who: '', names: [], per: 1, known: R.q(Number(shown[1])), knownWhen: '',
      amount: R.q(Number(what[2])), dir: spentAsIncome ? -1 : 1,
    };
  }
  return null;
}

const steps: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const question = storyText(beats, 1);
  const st = stepStory(beats, question);
  if (!st || !told(question, st.known)) return [];
  const ops = opsOf(lines);
  const story = (o: Op) => storyText(beats, o.line.beat);
  let cur = st.known;
  let dir: 1 | -1 | 0 = 0;
  const ks: Q[] = [];
  const used: Op[] = [];
  let from = -1;
  while (ks.length < 2 && !R.eq(cur, qv(V))) {
    let k: Q;
    let upd: Op | undefined;
    if (st.per > 1) {
      // "2 × 4 = 8", then straight after it "25 − 8 = 17".
      const mul = ops.find((o) => o.i > from && isOp(o, '×', R.q(st.per)));
      if (!mul) return [];
      k = R.eq(mul.a, R.q(st.per)) ? mul.b : mul.a;
      if (!told(story(mul), k)) return [];
      const at = ops.indexOf(mul);
      upd = ops[at + 1];
      if (!upd || !(isOp(upd, '−', cur, mul.c) || isOp(upd, '+', cur, mul.c))) return [];
      used.push(mul);
    } else {
      upd = ops.find((o) => o.i > from && (isOp(o, '−', cur) || isOp(o, '+', cur)));
      if (!upd) return [];
      k = upd.b;
      if (!told(story(upd), k)) return [];
    }
    const d = upd.sym === '+' ? 1 : -1;
    if (dir !== 0 && d !== dir) return [];
    dir = d;
    used.push(upd);
    ks.push(k);
    cur = upd.c;
    from = upd.i;
  }
  if (!R.eq(cur, qv(V)) || dir === 0 || ks.length === 0) return [];
  // The way the story moves: ages earlier only when it says "ago"; a balance the way its mistake says.
  if (st.kind === 'ages') {
    const ago = /\bago\b/i.test(question);
    if (dir < 0 ? !ago : ago || !/\b(will|after|later|hence)\b/i.test(question)) return [];
    if (st.per === 1 && ks.some((k) => !new RegExp(`(^|[^\\d.])${R.toNumber(k)}\\s*years?`).test(question))) return [];
  } else if (dir !== st.dir || ks.length !== 2 || !ks.every((k) => R.eq(k, st.amount as Q))) return [];
  const first = used[0];
  const last = used[used.length - 1];
  const start = startFor(beats, lines, first.line);
  // In between two steps the lesson comes back to today ("Now: 11 years old", "Now: sum = 59 years").
  const midWhen = ks.length === 2 && st.kind === 'ages'
    && beats.some((b) => (b.board ?? []).some((op) => op.op === 'write' && op.label && /^Now:/.test(op.text))) ? 'today' : '';
  const asks = ks.map((_, i) => (i === 0 ? !askedJustBefore(beats, start) : true));
  const scene = buildSteps({
    id, givens: givensBefore(beats, start), kind: st.kind, name: st.name, who: st.who, names: st.names, per: st.per,
    known: st.known, knownWhen: st.knownWhen, steps: ks, dir, midWhen, asks,
  });
  return [{ scene, line: first.line, reached: last.line, value: qv(V) }];
};

// ── An average with a newcomer ───────────────────────────────────────────────

const averageJoin: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null || !Number.isInteger(V)) return [];
  const question = storyText(beats, 1);
  const m1 = /Average of (\d+) numbers = (\d+)/.exec(question);
  const m2 = /New number: (\d+)/.exec(question);
  if (!m1 || !m2) return [];
  const count = Number(m1[1]);
  const mean = R.q(Number(m1[2]));
  const added = R.q(Number(m2[1]));
  const total = R.mul(mean, R.q(count));
  const total2 = R.add(total, added);
  const ops = opsOf(lines);
  const startLine = lines.find((l) => l.text.startsWith(`${count} × ${m1[2]}`));
  const join = ops.find((o) => isOp(o, '+', total, added, total2));
  const div = ops.find((o) => join && o.i > join.i && isOp(o, '÷', total2, R.q(count + 1), R.q(V)));
  if (!startLine || !join || !div) return [];
  // The lesson writes the old total before the newcomer joins.
  if (!lines.some((l, i) => i < join.i && numbersIn(l.text.split('=').pop() ?? '').some((x) => x === R.toNumber(total)))) return [];
  const start = startFor(beats, lines, startLine);
  // It asks how many share the new total inside the working the scene replaces: the scene asks it.
  const lessonAsks = beats.slice(start.beat, div.line.beat + 1).some((b) => b.ask?.kind === 'choose' && b.ask.choices.includes(String(count + 1)));
  const scene = buildAverageJoin({ id, givens: givensBefore(beats, start), count, mean, added, ask: lessonAsks });
  return [{ scene, line: startLine, reached: div.line, value: R.q(V) }];
};

// ── One share given, and how many more or fewer the other has ───────────────

function plural(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

const moreTotal: Recipe = (beats, lines, id, keyed) => {
  const V = keyedOne(keyed);
  if (V === null) return [];
  const question = storyText(beats, 1);
  const ops = opsOf(lines);
  const out: Match[] = [];
  for (const fin of ops.filter((o) => isOp(o, '+', undefined, undefined, qv(V)))) {
    for (const [K, O] of [[fin.a, fin.b], [fin.b, fin.a]] as Array<[Q, Q]>) {
      const other = ops.find((o) => o.i < fin.i && (isOp(o, '−', K, undefined, O) || isOp(o, '+', K, undefined, O)));
      if (!other) continue;
      const g = other.b;
      let names: [string, string] | null = null;
      let known: 'big' | 'small' | null = null;
      let opening = '';
      const fewer = /\b(\d+) (fewer|less|more) ([a-z]+) than ([a-z]+)\b/i.exec(question);
      const votes = /\b([A-Z]) (?:received|got) (\d+) votes?[.,]?\s*(?:and )?([A-Z]) won by (?:a majority of )?(\d+) votes?\b/.exec(question);
      if (fewer && R.eq(R.q(Number(fewer[1])), g)) {
        const [a, b] = [fewer[3].toLowerCase(), fewer[4].toLowerCase()];
        const [bigNoun, smallNoun] = fewer[2].toLowerCase() === 'more' ? [a, b] : [b, a];
        // The count the story gives belongs to one of the two, said with it.
        const given = new RegExp(`\\b(?:${bigNoun}|${smallNoun})\\b[^.\\d]*?\\b(?:is|are|was|were) (\\d+)\\b|\\b(\\d+) (${bigNoun}|${smallNoun})\\b`, 'i').exec(question);
        const noun = given ? (given[3] ?? new RegExp(`\\b(${bigNoun}|${smallNoun})\\b`, 'i').exec(given[0])?.[1]) : undefined;
        const v = given ? Number(given[1] ?? given[2]) : NaN;
        if (!noun || !R.eq(R.q(v), K)) continue;
        known = noun.toLowerCase() === bigNoun ? 'big' : 'small';
        names = [plural(bigNoun), plural(smallNoun)];
        opening = known === 'big'
          ? `${R.toNumber(K)} ${bigNoun}, and ${R.toNumber(g)} fewer ${smallNoun}: the ${smallNoun} bar is ${R.toNumber(g)} shorter.`
          : `${R.toNumber(K)} ${smallNoun}, and ${R.toNumber(g)} more ${bigNoun}: the ${bigNoun} bar is ${R.toNumber(g)} longer.`;
      } else if (votes && R.eq(R.q(Number(votes[4])), g) && R.eq(R.q(Number(votes[2])), K)) {
        known = 'small';
        names = [votes[3], votes[1]];
        opening = `${votes[1]} got ${votes[2]} votes. ${votes[3]} won by ${votes[4]}, so ${votes[3]}'s bar is ${votes[4]} longer.`;
      }
      if (!names || !known) continue;
      // The first sum finds the other share: take the gap away from the bigger, or add it to the smaller.
      if (known === 'big' ? !isOp(other, '−', K, g, O) : !isOp(other, '+', K, g, O)) continue;
      if (!told(question, K) || !told(question, g)) continue;
      const start = startFor(beats, lines, other.line);
      const scene = buildMoreTotal({ id, givens: givensBefore(beats, start), names, known, value: K, gap: g, opening });
      out.push({ scene, line: other.line, reached: fin.line, value: qv(V) });
    }
  }
  return out;
};

/** The second round's mixed recipes, tried in gr5_mixed only, after every other recipe. */
export const MIXED_RECIPES: Recipe[] = [steps, averageJoin, moreTotal];

