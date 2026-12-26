/**
 * Display order for a concept-trainer step's choices.
 *
 * The trainer JSON always lists the correct choice first, so showing the
 * choices as stored would make "A" the answer every time. The order is
 * shuffled with a seed made from the item and step, so it is the same every
 * time a child opens that step (no jumping about on a re-render or a revisit)
 * but differs from step to step. Pure functions: no DOM, no React.
 */

/** FNV-1a: a 32-bit hash of a string. */
function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded generator of numbers in [0, 1). */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher-Yates with a seed made from `key`. Returns a new array; the same key gives the same order. */
export function seededShuffle<T>(items: T[], key: string): T[] {
  const out = items.slice();
  const next = seededRandom(hashString(key));
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** The letter shown for the choice in position `index` (0 → "A", 1 → "B", ...). */
export function positionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/** The seed key for one step of one item: stable for that step, different between steps. */
export function stepShuffleKey(moduleCode: string, itemCode: string, stepIndex: number, prompt: string): string {
  return `${moduleCode}|${itemCode}|${stepIndex}|${prompt}`;
}
