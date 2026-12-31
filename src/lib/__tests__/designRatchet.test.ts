import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';

/**
 * Keeps the screens on the design system (design/DESIGN.md).
 *
 * Each rule counts a pattern the design system does not allow in screen code. The
 * counts may only go DOWN: when a screen is cleaned up, lower its number here; a
 * change that adds a new use fails this test. The aim is zero for every rule.
 * Use the type tokens (text-caption 13, text-label 15, text-body 17, text-title,
 * text-heading, text-display) and the shared parts in src/components/ui.
 */

const ROOTS = ['src/app', 'src/components'];
// Admin and developer screens are not part of the child's app.
const SKIP = [/[\\/]dev[\\/]/, /[\\/]seed[\\/]/];

function files(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) files(full, out);
    else if (full.endsWith('.tsx')) out.push(full);
  }
  return out;
}

const SOURCES = ROOTS.flatMap((r) => files(path.join(process.cwd(), r)))
  .filter((f) => !SKIP.some((re) => re.test(f)))
  .map((f) => readFileSync(f, 'utf8'));

function count(re: RegExp): number {
  let n = 0;
  for (const src of SOURCES) n += (src.match(re) || []).length;
  return n;
}

const RULES: Array<{ name: string; re: RegExp; max: number; use: string }> = [
  { name: 'text-xs (12px, below the 13px floor)', re: /\btext-xs\b/g, max: MAX_XS(), use: 'text-caption' },
  { name: 'text-sm (14px, not in the scale)', re: /\btext-sm\b/g, max: MAX_SM(), use: 'text-label' },
  { name: 'text-[Npx] (made-up sizes)', re: /\btext-\[\d+(\.\d+)?px\]/g, max: MAX_PX(), use: 'a type token' },
  { name: 'uppercase labels', re: /\buppercase\b/g, max: MAX_UPPER(), use: 'sentence case' },
  { name: '<DuoButton> (old button)', re: /<DuoButton\b/g, max: MAX_DUO(), use: 'Button from @/components/ui/Button' },
];

// Baselines, measured when the rule was added (28 Dec 2026). Lower them as screens are cleaned.
// What is left (29 Dec 2026, Phase 4 sweep) is all Living Maths board drawing code
// (src/components/living), which scales its type with the board (em sizes and a few
// px labels) and is owned by the Living Maths build:
// XS 2: FlowScene and LivingScene captions. PX 35: board labels (BarBoard 5,
//   DigitBoard 4, FactorBoard 4, FractionsBoard 2, JourneyBoard 8, PairBoard 6,
//   journey/parts 2, PlaceBoard 1, Tape 3). UPPER 5: board check labels.
function MAX_XS(): number { return 2; }
function MAX_SM(): number { return 0; }
function MAX_PX(): number { return 35; }
function MAX_UPPER(): number { return 5; }
function MAX_DUO(): number { return 0; }

describe('design ratchet', () => {
  for (const rule of RULES) {
    it(`no new ${rule.name}`, () => {
      const n = count(rule.re);
      expect(n, `${rule.name}: found ${n}, allowed ${rule.max}. Use ${rule.use} instead.`).toBeLessThanOrEqual(rule.max);
    });
  }

});

// ── Notebook look guards (design/NOTEBOOK-BUILD-PLAN.md 5.9) ─────────────────
// Same idea: each count may only go DOWN. Baselines measured 29 Dec 2026 when
// the guards were added (Phase 0). When a phase removes debt, lower the number.
// These walk every .tsx under src (not only app and components), with their
// own allow-lists, and ignore comments.

const ALL_TSX = files(path.join(process.cwd(), 'src')).map((f) => ({
  file: f.split(path.sep).join('/'),
  text: stripComments(readFileSync(f, 'utf8')),
}));

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\w'"`])\/\/.*$/gm, '$1');
}

function countIn(re: RegExp, keep: (file: string) => boolean): { n: number; where: string[] } {
  let n = 0;
  const where: string[] = [];
  for (const { file, text } of ALL_TSX) {
    if (!keep(file)) continue;
    const m = text.match(re);
    if (m) {
      n += m.length;
      where.push(`${file.slice(file.indexOf('/src/') + 1)} (${m.length})`);
    }
  }
  return { n, where };
}

// A colour literal: #rgb, #rgba, #rrggbb or #rrggbbaa, not part of a word or an entity.
const HEX = /(?<![\w&#])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g;
// Where hex colours are allowed: drawing code whose colours belong to a figure,
// the mascot, the app icons and share images (no CSS variables there), and the
// developer pages.
const HEX_ALLOWED: RegExp[] = [
  /\/src\/components\/diagrams\//, // question diagrams
  /\/src\/components\/figures\//, // question figures, the scratch pad
  /\/src\/components\/visuals\//, // interactive textbook visuals
  /\/src\/components\/living\//, // Living Maths board drawings
  /\/src\/components\/teach\/board\//, // the teach-mode board
  /\/src\/components\/Sparky\.tsx$/, // the mascot's own drawing colours
  /\/src\/app\/icons\//, // app icon drawing (ImageResponse)
  /\/src\/app\/(?:.*\/)?(?:icon|apple-icon|opengraph-image|twitter-image)\.tsx$/, // image routes
  /\/dev\//, // developer pages
];

// Emoji used as pictures. Extended_Pictographic covers emoji and most symbol
// pictographs; it does not match arrows or the multiplication sign.
// (Built with RegExp: the `u` flag literal needs a newer tsconfig target.)
const EMOJI = new RegExp('\\p{Extended_Pictographic}', 'gu');

// The handwriting face. Allowed only where nothing has to be read to answer.
const HAND = /(?<![\w-])font-hand\b/g;
const HAND_ALLOWED: RegExp[] = [
  /\/src\/components\/ui\/Note\.tsx$/, // sticky notes, margin notes
  /\/src\/components\/ui\/Stamp\.tsx$/, // the stamp (may use it later)
  /\/dev\/ui\/page\.tsx$/, // the gallery shows it
  /\/src\/components\/figures\/ScratchPad\.tsx$/, // working-pad scribbles
  /\/src\/components\/visuals\/SketchPad\.tsx$/, // working-pad scribbles
  /\/src\/components\/living\//, // margin notes beside a board line ("- 18 both sides")
];

const NOTEBOOK_RULES: Array<{ name: string; re: RegExp; keep: (f: string) => boolean; max: number; use: string }> = [
  {
    name: 'hex colour literals in .tsx outside drawing code',
    re: HEX,
    keep: (f) => !HEX_ALLOWED.some((a) => a.test(f)),
    max: MAX_HEX(),
    use: 'a token class (bg-ink, text-topic-parts-deep) or var(--color-…)',
  },
  {
    name: 'emoji as pictures in src/components/ui',
    re: EMOJI,
    keep: (f) => /\/src\/components\/ui\//.test(f),
    max: MAX_EMOJI_UI(),
    use: '<Icon name="…"> (a part may still accept an emoji from its caller)',
  },
  {
    name: 'emoji as pictures in src/components/shell',
    re: EMOJI,
    keep: (f) => /\/src\/components\/shell\//.test(f),
    max: MAX_EMOJI_SHELL(),
    use: '<Icon name="…">',
  },
  {
    name: 'font-hand outside notes, stamps, the working pad and board margins',
    re: HAND,
    keep: (f) => !HAND_ALLOWED.some((a) => a.test(f)),
    max: MAX_HAND(),
    use: '<Note hand> (handwriting is for margin notes only)',
  },
  {
    name: 'max-w-lg (the old phone column) outside PageColumn',
    re: /\bmax-w-lg\b/g,
    keep: (f) => !/\/dev\//.test(f) && !/\/src\/components\/ui\/PageColumn\.tsx$/.test(f),
    max: MAX_MAXW_LG(),
    use: 'nothing (the shell wraps pages in PageColumn) or <WidePage> with Panes/Stage',
  },
  {
    name: 'emoji= props (ListRow and friends)',
    re: /\bemoji=["{]/g,
    keep: (f) => !/\/dev\//.test(f),
    max: MAX_EMOJI_PROP(),
    use: 'icon="…" or topic="…" on ListRow; icon on EmptyState and Button',
  },
  // Two looks (design/PLAYFUL-WORLD-BUILD-PLAN.md section 2): an ink outline written
  // into a screen stays ink in every look. Living Maths boards keep their own colours.
  {
    name: 'ink outlines written into screens (border-ink, ring-ink)',
    re: /(?<![\w-])(?:[\w[\]:&-]+:)?(?:border|ring)-ink(?![\w-])/g,
    keep: (f) => !/\/src\/components\/living\//.test(f),
    max: MAX_INK_OUTLINE(),
    use: 'border-line-strong (an outline that must be seen), border-[color:var(--fill-outline)] on a filled control, or border-outline on a surface',
  },
  {
    name: 'box shadows written as arbitrary values (shadow-[…])',
    re: /(?<![\w-])shadow-\[/g,
    keep: (f) => !/\/src\/components\/living\//.test(f),
    max: MAX_ARBITRARY_SHADOW(),
    use: 'a shadow token (shadow-card, shadow-pop, shadow-sticker, …) or ui-edge / ui-topic-shadow',
  },
];

// Notebook baselines (29 Dec 2026). Lower them as screens are rebuilt; aim for 0.
// HEX 7 (was 25; Phase 3 moved the interactive question controls and the
//   profile to tokens, Phase 4 the confetti): global-error 6 (it replaces the
//   root layout, so no stylesheet or CSS variables reach it), layout theme
//   colour 1 (the browser's theme-color metadata takes a literal colour).
// EMOJI_SHELL 0 (Phase 4: AvatarLink draws the child icon). MAXW_LG 0 (Phase 4:
//   the Sparky loading sheet).
function MAX_HEX(): number { return 7; }
function MAX_EMOJI_UI(): number { return 0; }
function MAX_EMOJI_SHELL(): number { return 0; }
function MAX_HAND(): number { return 0; }
function MAX_MAXW_LG(): number { return 0; }
function MAX_EMOJI_PROP(): number { return 0; }
// Adventure look, W0-a (31 Dec 2026): 312 ink outlines and 12 of 13 arbitrary shadows moved
// to token roles. INK_OUTLINE 0 outside the Living Maths boards (19 there, by rule).
// ARBITRARY_SHADOW 1: the running test's current-question ring
// (0 0 0 3px card, 0 0 0 5px line-strong), which already reads tokens.
function MAX_INK_OUTLINE(): number { return 0; }
function MAX_ARBITRARY_SHADOW(): number { return 1; }

describe('design ratchet: Notebook look', () => {
  for (const rule of NOTEBOOK_RULES) {
    it(`no new ${rule.name}`, () => {
      const { n, where } = countIn(rule.re, rule.keep);
      expect(
        n,
        `${rule.name}: found ${n}, allowed ${rule.max}. Use ${rule.use} instead.\n  ${where.join('\n  ')}`,
      ).toBeLessThanOrEqual(rule.max);
    });
  }

  it('the hex check sees colour literals and skips anchors and entities', () => {
    const probe = (s: string) => (s.match(HEX) || []).length;
    expect(probe(`fill="#1d2a4d" stroke='#fff' bg-[#c9c6ff80]`)).toBe(3);
    expect(probe(`href="#main-content" &#123; a#bad`)).toBe(0);
  });
});
