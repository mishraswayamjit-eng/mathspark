// Sparky: the calculator mascot, drawn inline as SVG, in two dresses (one per look):
// - Notebook (design/looks/notebook): a sunflower body with an ink outline and a
//   hard ink shadow, a dark screen that is his face, keypad keys, an antenna with a spark.
// - Adventure, code name `world` (design/looks/world): the same drawing in gold,
//   with no ink outline: a gold edge under his body and a soft sheen instead.
//
// Same props as before (mood, size, className); `idle` and `look` are optional.
// The mood names and the face each one draws live in ./sparkyMoods.ts.
//
// Which dress shows: both are rendered and CSS shows one, from the nearest
// `data-look` attribute (on <html>, or on a wrapper such as a chooser preview).
// No JavaScript look state, so no flash and no `look ===` check in screens.
// `look` forces one dress (the chooser's previews, the story page).

import type { CSSProperties } from 'react';
import {
  sparkyDetail,
  sparkyFace,
  sparkyOutlinePx,
  type SparkyDetail,
  type SparkyDress,
  type SparkyFace,
  type SparkyMood,
} from './sparkyMoods';

export type { SparkyMood, SparkyFace, SparkyDetail, SparkyDress } from './sparkyMoods';

// ── The mascot's drawing colours ────────────────────────────────────────────
// Figure-internal drawing colours (allowed by the design rules). The sunflower
// body and the ink read the theme's CSS variables, with the literal value as a
// fallback; everything else is only ever used inside this drawing. The app
// icons and share image (ImageResponse, no CSS variables) use the literals.
const SPARKY_COLOUR_TOKENS = {
  body: { cssVar: '--color-sparky', literal: '#ffc83d' }, // sunflower
  ink: { cssVar: '--color-ink', literal: '#1d2a4d' }, // outline, shadow, screen, limbs
  face: { cssVar: null, literal: '#ffffff' }, // eyes, mouth, spark, plain keys
  cheek: { cssVar: null, literal: '#ff9eb5' },
  keyA: { cssVar: '--color-action', literal: '#4f46e5' }, // the indigo key
  keyB: { cssVar: null, literal: '#ff8a3d' }, // the orange key
  heart: { cssVar: null, literal: '#f0628f' },
} as const;

type ColourRole = keyof typeof SPARKY_COLOUR_TOKENS;

/** Colours for one drawing. `line` (limbs, antenna, thought dots) and `shadow` default to ink. */
export type SparkyPalette = Record<ColourRole, string> & { line: string; shadow: string };

function palette(useVars: boolean): SparkyPalette {
  const out = {} as Record<ColourRole, string>;
  for (const role of Object.keys(SPARKY_COLOUR_TOKENS) as ColourRole[]) {
    const { cssVar, literal } = SPARKY_COLOUR_TOKENS[role];
    out[role] = useVars && cssVar ? `var(${cssVar}, ${literal})` : literal;
  }
  // Limbs, antenna and thought marks sit outside the body, on whatever is behind
  // Sparky. On an ink background a caller can set `--sparky-line` (for example
  // `[--sparky-line:white]` on a parent) so they stay visible.
  const line = useVars ? `var(--sparky-line, ${out.ink})` : out.ink;
  return { ...out, line, shadow: out.ink };
}

/** Theme-aware colours, for the component. */
const THEME_PALETTE = palette(true);
/** Plain hex colours, for ImageResponse (app icons, share image). */
export const SPARKY_LITERAL_PALETTE: SparkyPalette = palette(false);

// ── The Adventure (world) dress's colours ───────────────────────────────────
// Only the world dress reads these. Each is a Sparky variable with the approved
// mock-up value as its fallback (design/looks/world/tokens.md), so the dress is
// right whatever the page's look, and Notebook never reads them. To be moved into
// design/tokens.json: --sparky-gold = accent.sparky (world), --sparky-gold-edge =
// accent.gold-edge, --sparky-key-warm = topic parts main (world).
const SPARKY_WORLD_COLOUR_TOKENS = {
  gold: { cssVar: '--sparky-gold', literal: '#ffc233' }, // body, hands, spark
  edge: { cssVar: '--sparky-gold-edge', literal: '#d99a00' }, // edge under the body, rim of hands and spark
  sheen: { cssVar: '--sparky-sheen', literal: '#ffffff' }, // the shine across his top (drawn at 35%)
  keyB: { cssVar: '--sparky-key-warm', literal: '#f2643d' }, // the warm key
  sparkle: { cssVar: '--color-star', literal: '#f5a400' }, // the cheering sparkles
} as const;

type WorldColourRole = keyof typeof SPARKY_WORLD_COLOUR_TOKENS;

/** Colours for the world dress: the Notebook roles plus a gold edge, a sheen and sparkles. */
export type SparkyWorldPalette = SparkyPalette & { edge: string; sheen: string; sparkle: string };

function worldPalette(useVars: boolean): SparkyWorldPalette {
  const v = (role: WorldColourRole) => {
    const { cssVar, literal } = SPARKY_WORLD_COLOUR_TOKENS[role];
    return useVars ? `var(${cssVar}, ${literal})` : literal;
  };
  return { ...palette(useVars), body: v('gold'), keyB: v('keyB'), edge: v('edge'), sheen: v('sheen'), sparkle: v('sparkle') };
}

const THEME_WORLD_PALETTE = worldPalette(true);
/** Plain hex colours for the world dress, for ImageResponse (a per-look app icon later). */
export const SPARKY_WORLD_LITERAL_PALETTE: SparkyWorldPalette = worldPalette(false);

/**
 * Colour props for one element. A CSS variable goes in `style` (presentation
 * attributes do not reliably accept var()); a plain colour stays an attribute,
 * which is what ImageResponse needs.
 */
function paint(fill?: string, stroke?: string): { fill?: string; stroke?: string; style?: CSSProperties } {
  const isVar = (c?: string) => c !== undefined && c.startsWith('var(');
  return isVar(fill) || isVar(stroke) ? { style: { fill, stroke } } : { fill, stroke };
}

// ── Geometry ─────────────────────────────────────────────────────────────────
// Drawn on a 132-unit square (viewBox -4 0 132 132). The body is 76 x 84 at (22, 26).
const VIEWBOX_FULL = { x: -4, y: 0, w: 132 };
const VIEWBOX_TINY = { x: 12, y: 21, w: 102 }; // the body and its shadow only

interface SparkyArtCommon {
  face: SparkyFace;
  detail: SparkyDetail;
  /** Ink outline width (Notebook), and the width of limbs and antenna (both dresses), in drawing units. */
  outline: number;
  /** Width of the white lines on the screen (mouth, closed eyes), in drawing units. */
  faceStroke: number;
  /** Draw arms, legs and the mood's extras (default: not when tiny). */
  limbs?: boolean;
  /** Draw the antenna and spark (default: not when tiny). */
  antenna?: boolean;
}

interface NotebookArtOptions extends SparkyArtCommon {
  /** Which dress to draw. Default `notebook`. */
  dress?: 'notebook';
  palette: SparkyPalette;
}

interface WorldArtOptions extends SparkyArtCommon {
  dress: 'world';
  palette: SparkyWorldPalette;
}

export type SparkyArtOptions = NotebookArtOptions | WorldArtOptions;

/**
 * Sparky's drawing as SVG elements, without the outer <svg>. Exported for the
 * app icons and share image, which frame him themselves and call it as a plain
 * function. It uses only plain SVG elements and attributes (no classes, no
 * fragments, no nested components) so ImageResponse can render it.
 * Draws the Notebook dress unless `dress: 'world'` is given.
 */
export function SparkyArt(options: SparkyArtOptions) {
  return options.dress === 'world' ? sparkyWorldArt(options) : sparkyNotebookArt(options);
}

function sparkyNotebookArt({
  face,
  detail,
  palette: p,
  outline: sw,
  faceStroke: fs,
  limbs = detail !== 'tiny',
  antenna = detail !== 'tiny',
}: NotebookArtOptions) {
  // Below the full size the keypad shrinks to three dots and the screen (his face) grows.
  const compact = detail !== 'full';
  const shadow = sw * 1.15;
  const screenH = compact ? 46 : 42;
  const cy = 34 + screenH / 2; // centre of the face
  const keySw = sw * 0.6;

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {limbs ? sparkyLimbs({ face, p, sw }) : null}
      {antenna ? (
        <g {...paint('none', p.line)} strokeWidth={sw}>
          <path d="M60 26c0-8 7-9 5-16" />
          <path
            d="m65 1.5 2.4 5.3 5.3 2.4-5.3 2.4-2.4 5.3-2.4-5.3-5.3-2.4 5.3-2.4z"
            {...paint(p.face, p.line)}
            strokeWidth={sw * 0.75}
          />
        </g>
      ) : null}
      {/* Hard shadow, then the sunflower body */}
      <rect x={22 + shadow} y={26 + shadow} width="76" height="84" rx="18" {...paint(p.shadow, p.shadow)} strokeWidth={sw} />
      <rect x="22" y="26" width="76" height="84" rx="18" {...paint(p.body, p.ink)} strokeWidth={sw} />
      {/* Screen: the face */}
      <rect x="30" y="34" width="60" height={screenH} rx="11" {...paint(p.ink)} />
      {/* Keypad */}
      {compact ? (
        <g>
          <circle cx="43" cy="96" r="4.6" fill={p.face} />
          <circle cx="60" cy="96" r="4.6" fill={p.face} />
          <circle cx="77" cy="96" r="4.6" {...paint(p.keyA)} />
        </g>
      ) : (
        <g {...paint(undefined, p.ink)} strokeWidth={keySw}>
          <rect x="32.5" y="84" width="13" height="8" rx="3.5" fill={p.face} />
          <rect x="53.5" y="84" width="13" height="8" rx="3.5" fill={p.face} />
          <rect x="74.5" y="84" width="13" height="8" rx="3.5" {...paint(p.keyA)} />
          <rect x="32.5" y="96" width="13" height="8" rx="3.5" fill={p.face} />
          <rect x="53.5" y="96" width="13" height="8" rx="3.5" fill={p.face} />
          <rect x="74.5" y="96" width="13" height="8" rx="3.5" fill={p.keyB} />
        </g>
      )}
      {sparkyFaceArt({ face, cy, p, fs, dots: detail !== 'full' })}
    </g>
  );
}

/**
 * The Adventure (world) dress: the same drawing in gold, from the approved mock-up
 * (design/looks/world/index.html). No ink outline and no hard shadow: a gold edge
 * under the body, a sheen across the top, rounder corners, keys without outlines,
 * gold hands and spark with a gold rim. The arms, legs and antenna stay `line`
 * (ink; white where a night surface sets --sparky-line). Same faces as Notebook.
 */
function sparkyWorldArt({
  face,
  detail,
  palette: p,
  outline: sw,
  faceStroke: fs,
  limbs = detail !== 'tiny',
  antenna = detail !== 'tiny',
}: WorldArtOptions) {
  const compact = detail !== 'full';
  // The gold edge shows below the body: 5 units at the mock-up's size, never thinner.
  const edge = Math.max(5, sw * 1.2);
  const screenH = compact ? 46 : 42;
  const cy = 34 + screenH / 2; // centre of the face

  return (
    <g strokeLinecap="round" strokeLinejoin="round">
      {limbs ? sparkyLimbs({ face, p, sw, world: p }) : null}
      {antenna ? (
        <g>
          <path d="M60 26c0-8 7-9 5-16" {...paint('none', p.line)} strokeWidth={sw} />
          <path
            d="m65 1.5 2.4 5.3 5.3 2.4-5.3 2.4-2.4 5.3-2.4-5.3-5.3-2.4 5.3-2.4z"
            {...paint(p.body, p.edge)}
            strokeWidth={sw * 0.48}
          />
        </g>
      ) : null}
      {/* Gold edge, the gold body, then the sheen */}
      <rect x="22" y={26 + edge} width="76" height="84" rx="20" {...paint(p.edge)} />
      <rect x="22" y="26" width="76" height="84" rx="20" {...paint(p.body)} />
      <path d="M30 30h44a14 14 0 0 1-14 6H34a6 6 0 0 1-4-6z" {...paint(p.sheen)} opacity="0.35" />
      {/* Screen: the face */}
      <rect x="30" y="34" width="60" height={screenH} rx="12" {...paint(p.ink)} />
      {/* Keypad */}
      {compact ? (
        <g>
          <circle cx="43" cy="96" r="4.6" fill={p.face} />
          <circle cx="60" cy="96" r="4.6" fill={p.face} />
          <circle cx="77" cy="96" r="4.6" {...paint(p.keyA)} />
        </g>
      ) : (
        <g>
          <rect x="32.5" y="84" width="13" height="8" rx="4" fill={p.face} />
          <rect x="53.5" y="84" width="13" height="8" rx="4" fill={p.face} />
          <rect x="74.5" y="84" width="13" height="8" rx="4" {...paint(p.keyA)} />
          <rect x="32.5" y="96" width="13" height="8" rx="4" fill={p.face} />
          <rect x="53.5" y="96" width="13" height="8" rx="4" fill={p.face} />
          <rect x="74.5" y="96" width="13" height="8" rx="4" {...paint(p.keyB)} />
        </g>
      )}
      {sparkyFaceArt({ face, cy, p, fs, dots: detail !== 'full' })}
    </g>
  );
}

const HEART =
  'M108 33c-6-4-11-8-11-13 0-3.4 2.6-5.6 5.5-5.6 2.2 0 4.2 1.3 5.5 3.3 1.3-2 3.3-3.3 5.5-3.3 2.9 0 5.5 2.2 5.5 5.6 0 5-5 9-11 13z';
const SPARKLES = 'M4 20v9M-0.5 24.5h9M116 14v9M111.5 18.5h9M24 6v7M20.5 9.5h7M98 4v6M95 7h6';

/**
 * Arms (with round sunflower hands), legs and the mood's extras outside the body.
 * `world`: the Adventure dress (gold hands with a gold rim, a heart without an
 * outline, gold sparkles); the arm and leg lines are the same in both dresses.
 */
function sparkyLimbs({ face, p, sw, world }: { face: SparkyFace; p: SparkyPalette; sw: number; world?: SparkyWorldPalette }) {
  const hand = (cx: number, cy: number, k: string) =>
    world ? (
      <circle key={k} cx={cx} cy={cy} r="5.2" {...paint(world.body, world.edge)} strokeWidth={sw * 0.57} />
    ) : (
      <circle key={k} cx={cx} cy={cy} r="4.8" {...paint(p.body, p.line)} strokeWidth={sw * 0.85} />
    );
  const thin = sw * 0.75;
  let arms: JSX.Element;
  let extras: JSX.Element | null = null;
  switch (face) {
    case 'hello': // waving
      arms = (
        <g>
          <path d="M22 72c-9 2-12 10-9 17" />
          <path d="M98 68c9-3 12-12 8-20" />
          {hand(13, 90, 'l')}
          {hand(106, 46, 'r')}
        </g>
      );
      extras = <path d="M114 34l5-3M116 44h6" strokeWidth={thin} />;
      break;
    case 'thinking': // hand to the side of his face, thought dots rising
      arms = (
        <g>
          <path d="M22 72c-9 2-12 10-9 17" />
          <path d="M98 80c10-1 11-11 3-14" />
          {hand(13, 90, 'l')}
          {hand(99, 66, 'r')}
        </g>
      );
      extras = (
        <g {...paint(p.line, 'none')}>
          <circle cx="104" cy="30" r="2.6" />
          <circle cx="112" cy="21" r="3.5" />
          <circle cx="121" cy="10" r="4.6" />
        </g>
      );
      break;
    case 'kind': // arms open, a little heart
      arms = (
        <g>
          <path d="M22 72c-9 2-12 10-9 17" />
          <path d="M98 72c9 2 12 10 9 17" />
          {hand(13, 90, 'l')}
          {hand(107, 90, 'r')}
        </g>
      );
      extras = world ? (
        <path d={HEART} {...paint(world.heart, 'none')} />
      ) : (
        <path d={HEART} {...paint(p.heart, p.line)} strokeWidth={sw * 0.8} />
      );
      break;
    case 'cheering': // both arms up, sparkles
      arms = (
        <g>
          <path d="M22 66C12 62 9 52 12 44" />
          <path d="M98 66c10-4 13-14 10-22" />
          {hand(12, 42, 'l')}
          {hand(108, 42, 'r')}
        </g>
      );
      extras = world ? (
        <path d={SPARKLES} {...paint(undefined, world.sparkle)} strokeWidth={thin} />
      ) : (
        <path d={SPARKLES} strokeWidth={thin} />
      );
      break;
    case 'surprised': // arms flung out, little shock lines
      arms = (
        <g>
          <path d="M22 70c-8-1-13-5-15-11" />
          <path d="M98 70c8-1 13-5 15-11" />
          {hand(7, 57, 'l')}
          {hand(113, 57, 'r')}
        </g>
      );
      extras = <path d="M30 18l-5-7M20 26l-8-3M90 18l5-7M100 26l8-3" strokeWidth={thin} />;
      break;
    case 'sleepy': // arms resting, two Zs
      arms = (
        <g>
          <path d="M22 78c-6 3-8 8-6 13" />
          <path d="M98 78c6 3 8 8 6 13" />
          {hand(16, 93, 'l')}
          {hand(104, 93, 'r')}
        </g>
      );
      extras = (
        <g strokeWidth={thin}>
          <path d="M96 24h10l-10 10h10" />
          <path d="M112 8h7l-7 7h7" />
        </g>
      );
      break;
  }
  return (
    <g {...paint('none', p.line)} strokeWidth={sw}>
      <path d="M46 110v11h-8M74 110v11h8" />
      {arms}
      {extras}
    </g>
  );
}

/**
 * The face on the screen, white on ink. `dots`: eyes are solid white dots with
 * bolder lines (small sizes); otherwise the eyes have pupils.
 */
function sparkyFaceArt({
  face,
  cy,
  p,
  fs,
  dots,
}: {
  face: SparkyFace;
  cy: number;
  p: SparkyPalette;
  fs: number;
  dots: boolean;
}) {
  const ey = cy - 4; // eye line
  const my = cy + 8; // mouth line
  const L = 48; // left eye x
  const R = 72; // right eye x
  const line = { fill: 'none', stroke: p.face, strokeWidth: fs } as const;

  // An open eye looking in direction (dx, dy).
  const eye = (x: number, dx: number, dy: number, r = 6.2, k = '') =>
    dots ? (
      <circle key={k} cx={x + dx * 0.5} cy={ey + dy * 0.5} r={r * 0.92} fill={p.face} />
    ) : (
      <g key={k}>
        <circle cx={x} cy={ey} r={r} fill={p.face} />
        <circle cx={x + dx} cy={ey + dy} r={r * 0.44} {...paint(p.ink)} />
      </g>
    );

  let eyes: JSX.Element;
  let mouth: JSX.Element;
  let brows: JSX.Element | null = null;
  switch (face) {
    case 'hello':
      eyes = <g>{eye(L, 0.8, 1, 6.2, 'l')}{eye(R, 0.8, 1, 6.2, 'r')}</g>;
      mouth = <path d={`M51 ${my - 1}q9 8 18 0`} {...line} />;
      break;
    case 'thinking':
      eyes = <g>{eye(L, 2, -2.2, 6.2, 'l')}{eye(R, 2, -2.2, 6.2, 'r')}</g>;
      brows = <path d={`M66 ${ey - 11}q6-4 12-1`} {...line} />;
      mouth = <path d={`M54 ${my + 1}h12`} {...line} />;
      break;
    case 'kind':
      eyes = <g>{eye(L, 0, 1.8, 6.2, 'l')}{eye(R, 0, 1.8, 6.2, 'r')}</g>;
      brows = <path d={`M41 ${ey - 9}l11-3M79 ${ey - 9}l-11-3`} {...line} />;
      mouth = <path d={`M53 ${my - 1}q7 6 14 0`} {...line} />;
      break;
    case 'cheering':
      eyes = <path d={`M42 ${ey + 3}q6-9 12 0M66 ${ey + 3}q6-9 12 0`} {...line} />;
      mouth = <path d={`M49 ${my - 3}q11 14 22 0z`} fill={p.face} stroke={p.face} strokeWidth={fs * 0.6} />;
      break;
    case 'surprised':
      eyes = <g>{eye(L, 0, 0, 7.4, 'l')}{eye(R, 0, 0, 7.4, 'r')}</g>;
      brows = <path d={`M42 ${ey - 12}q6-4 12 0M66 ${ey - 12}q6-4 12 0`} {...line} />;
      mouth = <ellipse cx="60" cy={my + 1} rx="3.6" ry="4.4" {...line} />;
      break;
    case 'sleepy':
      eyes = <path d={`M42 ${ey}q6 5 12 0M66 ${ey}q6 5 12 0`} {...line} />;
      mouth = <ellipse cx="60" cy={my + 1} rx="2.6" ry="2.2" fill={p.face} />;
      break;
  }
  return (
    <g strokeLinecap="round">
      {eyes}
      {brows}
      {mouth}
      <circle cx="38" cy={my - 1} r="3.3" fill={p.cheek} />
      <circle cx="82" cy={my - 1} r="3.3" fill={p.cheek} />
    </g>
  );
}

// ── The component ────────────────────────────────────────────────────────────

// Which dress shows. Each look sets two custom properties; they inherit, so the
// nearest `data-look` wins (on <html>, or on a wrapper such as a chooser preview).
// With no `data-look` anywhere, Notebook shows. Unquoted attribute values: this
// text is SVG content and stays free of characters that would be escaped.
const DRESS_CSS =
  '[data-look=notebook]{--sparky-show-notebook:inline;--sparky-show-world:none}' +
  '[data-look=world]{--sparky-show-notebook:none;--sparky-show-world:inline}' +
  '.sparky-dress-notebook{display:var(--sparky-show-notebook,inline)}' +
  '.sparky-dress-world{display:var(--sparky-show-world,none)}';

// Idle motion. Kept here, not in globals.css, so the component owns its motion;
// nothing moves under prefers-reduced-motion. Notebook: a 3.2s wobble.
// Adventure: a 3.6s bob of 4 drawing units (about 4px at hero size), downwards so
// the spark never leaves the frame (design/looks/world/tokens.md, Sparky idle).
const IDLE_CSS =
  '@media (prefers-reduced-motion: no-preference){' +
  '.sparky-idle{animation:sparky-wob 3.2s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 90%}' +
  '@keyframes sparky-wob{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2.5deg)}}' +
  '.sparky-bob{animation:sparky-bob 3.6s ease-in-out infinite}' +
  '@keyframes sparky-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(4px)}}}';

interface SparkyProps {
  mood?: SparkyMood;
  size?: number;
  className?: string;
  /** A gentle idle motion (a wobble; in Adventure a bob). Off by default; never under prefers-reduced-motion. */
  idle?: boolean;
  /**
   * Force one dress. Leave unset everywhere except where a dress must show
   * whatever the page's look (the look chooser's previews, the story page).
   */
  look?: SparkyDress;
}

export default function Sparky({ mood = 'happy', size = 120, className = '', idle = false, look }: SparkyProps) {
  const detail = sparkyDetail(size);
  const vb = detail === 'tiny' ? VIEWBOX_TINY : VIEWBOX_FULL;
  const unitsPerPx = vb.w / size;
  const outline = sparkyOutlinePx(size) * unitsPerPx;
  const face = sparkyFace(mood);
  const css = (look ? '' : DRESS_CSS) + (idle ? IDLE_CSS : '');
  // Without `look`, both dresses are drawn and CSS shows one.
  const dressClass = (dress: SparkyDress, motion: string) =>
    [look ? '' : `sparky-dress-${dress}`, idle ? motion : ''].filter(Boolean).join(' ') || undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.w}`}
      className={className}
      role="img"
      aria-label={`Sparky ${mood}`}
    >
      {css ? <style>{css}</style> : null}
      {look !== 'world' ? (
        <g className={dressClass('notebook', 'sparky-idle')}>
          <SparkyArt
            face={face}
            detail={detail}
            palette={THEME_PALETTE}
            outline={outline}
            faceStroke={Math.max(3.2, 1.6 * unitsPerPx)}
          />
        </g>
      ) : null}
      {look !== 'notebook' ? (
        <g className={dressClass('world', 'sparky-bob')}>
          <SparkyArt
            dress="world"
            face={face}
            detail={detail}
            palette={THEME_WORLD_PALETTE}
            outline={outline}
            faceStroke={Math.max(3.4, 1.6 * unitsPerPx)}
          />
        </g>
      ) : null}
    </svg>
  );
}
