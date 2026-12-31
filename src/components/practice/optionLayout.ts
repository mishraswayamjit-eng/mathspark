// How the four answers of a question sit on the stage (practice and mock tests).
//
// Short answers are set big and centred. Two to a row, a card has room for only
// a few big characters (on a phone, and on the practice stage beside its side
// pane), so a longer answer such as "800 seconds" or "8+5x=3x+18" must never be
// squeezed into half a row: it would break inside a word or inside the sum.
// The longer the answers, the sooner they stack one to a row. Long answers and
// maths (KaTeX) are always one to a row, in the body size. The limits were
// measured on the story pages in both looks from 360px to 1440px.

/**
 * Where the options go: two to a row everywhere ('pairs'), one to a row on a
 * phone and two from `tab` ('pairs-from-tab'), big but one to a row ('stack'),
 * or one to a row in the body size ('list').
 */
export type OptionLayout = 'pairs' | 'pairs-from-tab' | 'stack' | 'list';

/** Answers this short fit two to a row, set big, on the narrowest phone (360px). */
export const PAIRS_MAX = 5;
/** Answers this short fit two to a row, set big, from `tab` (700px). */
export const PAIRS_FROM_TAB_MAX = 7;
/** Answers this short are still set big, one to a row. Longer ones are body text. */
export const BIG_MAX = 12;

function hasLatex(text: string): boolean {
  return text.includes('\\');
}

export function optionLayout(texts: ReadonlyArray<unknown>): OptionLayout {
  let longest = 0;
  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    if (typeof t !== 'string' || hasLatex(t)) return 'list';
    if (t.length > longest) longest = t.length;
  }
  if (longest <= PAIRS_MAX) return 'pairs';
  if (longest <= PAIRS_FROM_TAB_MAX) return 'pairs-from-tab';
  if (longest <= BIG_MAX) return 'stack';
  return 'list';
}

/** The grid's classes for a layout of big options ('pairs', 'pairs-from-tab' or 'stack'). */
export function bigOptionsGridCls(layout: OptionLayout): string {
  if (layout === 'pairs') return 'grid-cols-2 gap-3 tab:gap-4';
  if (layout === 'pairs-from-tab') return 'grid-cols-1 gap-3 tab:grid-cols-2 tab:gap-4';
  return 'grid-cols-1 gap-3 tab:gap-4';
}
