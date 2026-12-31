/**
 * Reading a profit-and-loss lesson for the ledger board (design/living-maths/boards/money.md,
 * A2 "How the generator reads quantities"). Only what the lesson wrote and said is used:
 *
 *   - every written line, with the beat it is in and what is said there;
 *   - givens: numbers in the story (the lesson's beats before the scene starts), each marked
 *     money when it is written "₹n" / "Rs.n" or said "n rupees", and a count otherwise
 *     (a number may be both: "₹60 packaging" and "60 samosas");
 *   - the rule the lesson writes ("Profit = money earned − money spent");
 *   - a profit, loss or discount the story gives ("a loss of ₹80");
 *   - word labels for items from the story summary ("200 diyas at ₹3, paint ₹250").
 *
 * Nothing here decides what a line means; fromLesson.ts does that. Pure, client-safe.
 */

import type { TeachBeat } from '@/lib/teach/types';
import type { Q } from '../build/rational';
import * as R from '../build/rational';
import { numbersOf, readLine, tidy, type Shape } from './money';

export interface Line {
  /** Index among all written lines. */
  i: number;
  beat: number;
  op: number;
  /** As the lesson wrote it. */
  text: string;
  label: boolean;
  /** Written in the answer pen. */
  answer: boolean;
  /** What is said in its beat. */
  say: string;
  /** The line read as one exact operation (maths lines only); null when it is not one. */
  shape: Shape | null;
}

/** Every line the lesson writes, in order. */
export function linesOf(beats: TeachBeat[]): Line[] {
  const out: Line[] = [];
  beats.forEach((b, beat) => (b.board ?? []).forEach((op, i) => {
    if (op.op !== 'write') return;
    out.push({
      i: out.length, beat, op: i, text: op.text, label: !!op.label, answer: op.tone === 'answer', say: b.say,
      shape: op.label ? null : readLine(op.text),
    });
  }));
  return out;
}

export type Kind = 'profit' | 'loss' | 'discount';

/** Profit, loss or discount, when a piece of text names exactly one. */
export function kindIn(text: string): Kind | null {
  const p = /\bprofit\b/i.test(text);
  const l = /\bloss\b/i.test(text);
  const d = /\bdiscount\b/i.test(text);
  if (p && !l && !d) return 'profit';
  if (l && !p && !d) return 'loss';
  if (d && !p && !l) return 'discount';
  return null;
}

/** Words that say money went out, and that money came in. */
export const OUT_WORDS = /\b(going out|money out|went out|paid out|spent|spend|spends|spending|costs?|cost price|paid|pays|pay|bought|buys|buy|bill|price on|marked|worth)\b/i;
export const IN_WORDS = /\b(coming in|came in|comes in|money in|earned|earns?|took in|takes in|got in|gets|got|sales|sells|sold|sell|brings? in|collected|collects|selling price)\b/i;

export interface Story {
  /** Every number of the story, as a set of kinds. */
  givens: Map<number, Set<'money' | 'count'>>;
  /** The text of the story (says and writes before the scene). */
  text: string;
  /** Label lines written before the scene. */
  labels: string[];
  /** A profit, loss or discount the story gives, by its amount. */
  gapGiven: Map<number, Kind>;
  /** Word labels for amounts, from the story summary: value → label. */
  labelFor: Map<string, string>;
  /** Per cents the story gives ("20 per cent", "20%"). */
  percents: Set<number>;
}

const RUPEE_AFTER = /(\d[\d,]*(?:\.\d+)?)\s*rupees?\b/gi;
const RUPEE_BEFORE = /(?:₹|\bRs\.?)\s*(\d[\d,]*(?:\.\d+)?)/g;

function add(map: Map<number, Set<'money' | 'count'>>, n: number, kind: 'money' | 'count') {
  const s = map.get(n) ?? new Set<'money' | 'count'>();
  s.add(kind);
  map.set(n, s);
}

/** What the story before the scene gives: beats before `start.beat`, and lines in that beat before `start.op`. */
export function readStory(beats: TeachBeat[], start: { beat: number; op: number }): Story {
  const says: string[] = [];
  const writes: Array<{ text: string; label: boolean }> = [];
  beats.forEach((b, beat) => {
    if (beat < start.beat) says.push(b.say);
    (b.board ?? []).forEach((op, i) => {
      if (op.op !== 'write') return;
      if (beat < start.beat || (beat === start.beat && i < start.op)) writes.push({ text: op.text, label: !!op.label });
    });
  });
  const givens = new Map<number, Set<'money' | 'count'>>();
  const percents = new Set<number>();
  const texts = [...says, ...writes.map((w) => w.text)];
  for (const t of texts) {
    const moneyAt = new Set<number>();
    for (const re of [RUPEE_BEFORE, RUPEE_AFTER]) {
      re.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = re.exec(t)) !== null) {
        const v = Number(m[1].replace(/,/g, ''));
        add(givens, v, 'money');
        moneyAt.add(m.index + (re === RUPEE_BEFORE ? m[0].length - m[1].length : 0));
      }
    }
    // Every other number is a count, unless it is a per cent.
    const re = /\d[\d,]*(?:\.\d+)?/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
      if (moneyAt.has(m.index)) continue;
      const after = t.slice(m.index + m[0].length);
      if (/^\s*(%|per\s*cent|percent)/i.test(after)) { percents.add(Number(m[0].replace(/,/g, ''))); continue; }
      if (/^\s*rupees?\b/i.test(after)) continue;
      add(givens, Number(m[0].replace(/,/g, '')), 'count');
    }
  }
  const labels = writes.filter((w) => w.label).map((w) => w.text);
  const gapGiven = new Map<number, Kind>();
  for (const t of [...labels, ...says]) {
    const re = /\b(profit|loss|discount)\b\s*(?:of\s*)?(?:₹|\bRs\.?)\s*(\d[\d,]*(?:\.\d+)?)/gi;
    let m: RegExpExecArray | null;
    while ((m = re.exec(t)) !== null) {
      const v = Number(m[2].replace(/,/g, ''));
      const k = m[1].toLowerCase() as Kind;
      const had = gapGiven.get(v);
      if (had && had !== k) gapGiven.delete(v);
      else gapGiven.set(v, k);
    }
  }
  return { givens, text: texts.join(' \n '), labels, gapGiven, labelFor: itemLabels(labels), percents };
}

const NOT_A_LABEL = /^(costs?|cost price|spent|spends|sells?|sold|at|each|buys?|bought|price|paid|for|and|of|the|total|extras?)$/i;

/**
 * Word labels from the story summary: "paint ₹250" → paint for 250; "200 diyas at ₹3" →
 * diyas for 200 × 3; "Khoya 8 × ₹250" → khoya for 8 × 250. Keyed "v" for a plain amount and
 * "n×p" for a count and price. Only short, plain words; anything else gets no label.
 */
function itemLabels(labels: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const put = (key: string, word: string) => {
    const w = word.trim().toLowerCase();
    if (!/^[a-z]+( [a-z]+)?$/.test(w) || w.length > 12 || w.split(' ').some((x) => NOT_A_LABEL.test(x))) return;
    if (out.has(key) && out.get(key) !== w) { out.set(key, ''); return; }
    out.set(key, w);
  };
  for (const l of labels) {
    for (const chunk of l.split(/[,;.]|\band\b/)) {
      const c = chunk.replace(/\s+/g, ' ').trim();
      let m = /^([A-Za-z]+(?: [A-Za-z]+)?) (?:₹|Rs\.?)\s*(\d[\d,]*(?:\.\d+)?)$/.exec(c);
      if (m) { put(m[2].replace(/,/g, ''), m[1]); continue; }
      m = /^(\d+) ([A-Za-z]+) at (?:₹|Rs\.?)\s*(\d[\d,]*(?:\.\d+)?)(?: each)?$/.exec(c);
      if (m) { put(`${m[1]}×${m[3].replace(/,/g, '')}`, m[2]); continue; }
      m = /^([A-Za-z]+) (\d+)(?: kg)? × (?:₹|Rs\.?)\s*(\d[\d,]*(?:\.\d+)?)$/.exec(c);
      if (m) put(`${m[2]}×${m[3].replace(/,/g, '')}`, m[1]);
    }
  }
  for (const [k, v] of Array.from(out.entries())) if (!v) out.delete(k);
  return out;
}

/** The key for an item's label: its plain amount, or count × price. */
export function labelKey(value: Q, count?: { n: number; each: Q }): string {
  const t = (v: Q) => (v.d === 1 ? String(v.n) : String(R.toNumber(v)));
  return count ? `${count.n}×${t(count.each)}` : t(value);
}

/** A line's text tidied for display in the book: the lesson's own, with one kind of minus. */
export function bookText(text: string): string {
  return text.replace(/[–-]/g, '−').replace(/\s+/g, ' ').trim();
}

/** The rule the lesson writes before working ("Profit = money earned − money spent"), if any. */
export function ruleLine(lines: Line[], before: number): Line | undefined {
  return lines.find((l) => l.i < before && l.label && /^\s*(profit|loss|cost price|selling price)\b[^=]*=/i.test(l.text)
    && numbersOf(l.text).length === 0 && !/\?/.test(l.text));
}

/** Every number in a piece of text, tidied. */
export function numbersInText(text: string): number[] {
  return numbersOf(tidy(text));
}
