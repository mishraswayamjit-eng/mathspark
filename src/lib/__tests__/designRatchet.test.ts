import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'fs';
import path from 'path';
import { DRAWING_CODE, isLookAware } from './lookPaths';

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
// XS 2: FlowScene and LivingScene captions. PX 15 (2 Jan 2027, the journey board's
//   two-mover picture and parts drawn from their type): board labels (BarBoard 2,
//   DigitBoard 4, FactorBoard 4, FractionsBoard 1, PlaceBoard 1, Tape 3). UPPER 5: board
//   check labels.
function MAX_XS(): number { return 2; }
function MAX_SM(): number { return 0; }
function MAX_PX(): number { return 15; }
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
// ARBITRARY_SHADOW 0 (W2-c: the running test's current-question ring is the shadow token
// test-current).
function MAX_INK_OUTLINE(): number { return 0; }
function MAX_ARBITRARY_SHADOW(): number { return 0; }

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

// ── Two looks guards (W0-e, design/DESIGN.md "Two looks") ────────────────────
// Things the Notebook look used to write into screens, which would stay Notebook in every
// look. W0-a moved most of them into tokens and parts; these keep the rest from growing.
// Each count may only go DOWN. They walk .ts as well as .tsx (class tables live in .ts too),
// skip tests, and allow the look-aware paths (src/lib/__tests__/lookPaths.ts), where a part
// may draw each look its own way.

const ALL_CODE = files2(path.join(process.cwd(), 'src'))
  .filter((f) => !/[\\/]__tests__[\\/]/.test(f))
  .map((f) => ({ file: f.split(path.sep).join('/'), rel: path.relative(process.cwd(), f).split(path.sep).join('/'), text: stripComments(readFileSync(f, 'utf8')) }));

function files2(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) files2(full, out);
    else if (/\.tsx?$/.test(full) && !/\.d\.ts$/.test(full)) out.push(full);
  }
  return out;
}

function countCode(re: RegExp, keep: (rel: string) => boolean): { n: number; where: string[] } {
  let n = 0;
  const where: string[] = [];
  for (const { rel, text } of ALL_CODE) {
    if (!keep(rel)) continue;
    const m = text.match(re);
    if (m) {
      n += m.length;
      where.push(`${rel} (${m.length})`);
    }
  }
  return { n, where };
}

const isDrawing = (rel: string) => DRAWING_CODE.some((re) => re.test(rel));
const isScreen = (rel: string) => !isLookAware(rel) && !isDrawing(rel);

/** A class list in a string: lower-case utility-looking tokens, at least one with a dash. */
function classStrings(text: string): string[] {
  const out: string[] = [];
  for (const m of Array.from(text.matchAll(/(['"`])((?:(?!\1)[^\n$])*)\1/g))) {
    const tokens = m[2].trim().split(/\s+/);
    if (tokens.length && tokens.every((t) => /^[a-z0-9:!\[\]\/._%&>()#,=-]+$/.test(t)) && tokens.some((t) => t.includes('-'))) out.push(m[2]);
  }
  return out;
}

/** The hand-made Notebook utilities in globals.css that do not follow the look. */
const NOTEBOOK_UTILITY = /(?:^|\s)(?:tape|t2|stamp|note|dots|hl|hlw|hl-wipe)(?=\s|$)/g;

const LOOK_RULES: Array<{ name: string; count: () => { n: number; where: string[] }; max: number; use: string }> = [
  {
    name: 'hex colour literals in .ts files (data tables, helpers)',
    count: () => countCode(HEX, (rel) => rel.endsWith('.ts') && !/^src\/app\/api\//.test(rel) && !/^src\/lib\/(?:emailReport|parentLink)/.test(rel)),
    max: MAX_HEX_TS(),
    use: 'a token (var(--color-…), or a topic family from src/data/topicColors.ts); emails and API routes are exempt',
  },
  {
    name: 'hex colour literals in drawing code (figures, diagrams, boards, Sparky)',
    count: () => countCode(HEX, (rel) => isDrawing(rel) && rel.endsWith('.tsx')),
    max: MAX_HEX_DRAWING(),
    use: 'var(--color-…) in fill/stroke (SVG reads CSS variables), so the drawing follows the look',
  },
  {
    name: 'font-hand in .ts class tables',
    count: () => countCode(HAND, (rel) => rel.endsWith('.ts')),
    max: MAX_HAND_TS(),
    use: '<Note hand> (handwriting is for margin notes only)',
  },
  {
    name: 'tilt (small rotate-*) written into screens',
    count: () =>
      countCode(/(?<![\w-])-?rotate-(?:1|2|3|6|12|\[-?\d+(?:\.\d+)?deg\])(?![\w-])|rotate\(-?(?:[1-9]|\d\.\d|1[0-5])(?:\.\d+)?deg\)/g, isScreen),
    max: MAX_TILT(),
    use: 'a part that tilts in the Notebook look only (TopicSticker tilt, Stamp, Note); chevrons turning 180 are fine',
  },
  {
    name: 'hand-made Notebook utilities (tape, stamp, note, dots, hl, hlw) written into screens',
    count: () => {
      let n = 0;
      const where: string[] = [];
      for (const { rel, text } of ALL_CODE) {
        if (!isScreen(rel)) continue;
        const k = classStrings(text).reduce((a, s) => a + (s.match(NOTEBOOK_UTILITY) || []).length, 0);
        if (k) { n += k; where.push(`${rel} (${k})`); }
      }
      return { n, where };
    },
    max: MAX_NOTEBOOK_UTILITY(),
    use: 'the parts: <Card tape>, <Note>, <Stamp>, <MasteryDots>, <Highlight>',
  },
  {
    name: 'the pencil filter (url(#rough)) outside the shared parts',
    count: () => countCode(/url\(#rough\)/g, isScreen),
    max: MAX_ROUGH(),
    use: 'a part that draws the pencil line in the Notebook look only (PencilPath rough)',
  },
  {
    name: 'graph paper or pencil hatching drawn by hand in screens (canvas-grid, linear-gradient)',
    count: () => countCode(/(?<![\w-])(?:[\w-]+-)?canvas-grid\b|linear-gradient\(/g, (rel) => isScreen(rel) && rel.endsWith('.tsx') && rel !== 'src/app/global-error.tsx'),
    max: MAX_PAPER(),
    use: 'bg-paper (graph paper in Notebook, plain in Adventure) or ui-hatch (hatched in Notebook, solid in Adventure)',
  },
  {
    name: 'the pink margin line outside the shell',
    count: () => countCode(/(?<![\w-])(?:[\w-]+:)?(?:bg|border(?:-[trblxy])?|text|stroke|fill)-margin\b/g, isScreen),
    max: MAX_MARGIN(),
    use: 'nothing (the laptop margin line is drawn by the shell), or line / line-strong for a plain rule',
  },
];

// Baselines, 31 Dec 2026 (W0-e, on world 835eada). Lower them as screens are cleaned; aim for 0.
// HEX_TS 37: lessonTopics 21, topicColors 11 (the old topicColor() helper), conceptTrainers 4,
//   useSparkyChat 1 (canvas fill for a photo).
// HEX_DRAWING 141: diagrams 114, visuals/parts 11 (figure palette, mirrors ink-muted and success),
//   Sparky 12, ScratchPad 1, SketchPad 1, GeometryBoard 1, teach board Marks 1.
// TILT 2: NextUpCard's sticker badge (-rotate-[5deg]), ThenList's tick box (-rotate-3).
// NOTEBOOK_UTILITY 3: AiExplainInline and MisconceptionPopup (`note`), HeroDemo (`tape`).
// ROUGH 4: progressParts, HomeLayout, learnParts, LearnHub.
// PAPER 2: progressParts' hatched bars, LivingBoardArt's grid lines (front door).
// MARGIN 1: LivingBoardArt 1 (W2-c: the index-card rules read --index-card-rule).
function MAX_HEX_TS(): number { return 37; }
function MAX_HEX_DRAWING(): number { return 141; }
function MAX_HAND_TS(): number { return 0; }
function MAX_TILT(): number { return 2; }
function MAX_NOTEBOOK_UTILITY(): number { return 3; }
function MAX_ROUGH(): number { return 4; }
function MAX_PAPER(): number { return 2; }
function MAX_MARGIN(): number { return 1; }

describe('design ratchet: two looks', () => {
  for (const rule of LOOK_RULES) {
    it(`no new ${rule.name}`, () => {
      const { n, where } = rule.count();
      expect(
        n,
        `${rule.name}: found ${n}, allowed ${rule.max}. Use ${rule.use} instead. (If you removed some, lower the number in designRatchet.test.ts.)\n  ${where.join('\n  ')}`,
      ).toBeLessThanOrEqual(rule.max);
    });
  }
});
