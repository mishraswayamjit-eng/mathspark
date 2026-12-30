// Sparky's moods and how much of him is drawn at a given size. Pure data and
// arithmetic, no JSX, so it can be unit-tested (src/components/__tests__/sparkyMoods.test.ts)
// and shared by the component (src/components/Sparky.tsx) and the app icons.

/** Every mood name callers may pass. The first four are the original names. */
export const SPARKY_MOODS = [
  'happy',
  'thinking',
  'encouraging',
  'celebrating',
  // Notebook names (design/NOTEBOOK-BUILD-PLAN.md 5.5) and two extra faces.
  'hello',
  'kind',
  'cheering',
  'surprised',
  'sleepy',
] as const;

export type SparkyMood = (typeof SPARKY_MOODS)[number];

/** The faces that are actually drawn. */
export const SPARKY_FACES = ['hello', 'thinking', 'kind', 'cheering', 'surprised', 'sleepy'] as const;

export type SparkyFace = (typeof SPARKY_FACES)[number];

export const SPARKY_FACE: Record<SparkyMood, SparkyFace> = {
  happy: 'hello',
  hello: 'hello',
  thinking: 'thinking',
  encouraging: 'kind',
  kind: 'kind',
  celebrating: 'cheering',
  cheering: 'cheering',
  surprised: 'surprised',
  sleepy: 'sleepy',
};

/**
 * The face for a mood. Some moods come from data (for example the Brain
 * Engine's `sparkyEmotion`), so an unknown value falls back to the hello face
 * instead of drawing nothing.
 */
export function sparkyFace(mood: string | undefined | null): SparkyFace {
  if (mood && Object.prototype.hasOwnProperty.call(SPARKY_FACE, mood)) {
    return SPARKY_FACE[mood as SparkyMood];
  }
  return 'hello';
}

/**
 * Sparky's two dresses, one per look: `notebook` (sunflower, ink outline, hard
 * shadow) and `world` (the Adventure look: gold, no outline, a gold edge and a
 * sheen). Same character, shape, faces and sizes. The names match the
 * `data-look` values on <html>.
 */
export const SPARKY_DRESSES = ['notebook', 'world'] as const;

export type SparkyDress = (typeof SPARKY_DRESSES)[number];

/**
 * How much of Sparky is drawn:
 * - `tiny`  (under 40px): just the body, cropped close, with dot eyes. Chat bubbles, headers.
 * - `small` (40 to 63px): the whole character (arms, legs, antenna) with bold, simple features.
 * - `full`  (64px and up): the whole character with pupils in the eyes.
 */
export type SparkyDetail = 'tiny' | 'small' | 'full';

export function sparkyDetail(size: number): SparkyDetail {
  if (!(size >= 40)) return 'tiny'; // also catches NaN
  if (size < 64) return 'small';
  return 'full';
}

/** Ink outline width in screen pixels: 2.3px up to 48px, rising to 3px at 120px and above. */
export function sparkyOutlinePx(size: number): number {
  if (!(size > 48)) return 2.3;
  if (size >= 120) return 3;
  return 2.3 + (0.7 * (size - 48)) / 72;
}
