import type { Config } from 'tailwindcss';
import tokens from './design/tokens.json';

// Socratic design system — see design/DESIGN.md.
//
// design/tokens.json is the single source of truth. It holds two looks,
// Notebook (`notebook`, the default) and Adventure (`world`).
// scripts/build_tokens.py writes every value as a CSS variable in
// src/app/tokens.css: Notebook on :root, and each look again under
// [data-look="<look>"]. This file maps the token NAMES onto Tailwind; every
// colour, radius and shadow class resolves through those variables, so the
// same class (`bg-canvas`, `border-line-strong`, `rounded-card`,
// `shadow-hard-lg`) follows the look and no screen needs to know which look
// is on.
//
// Use the role names: ink, canvas, card, soft, line, action, success, retry,
// hint, star. The `duo-*` names and the re-tinted `gray` scale exist only so
// the hundreds of older call sites pick up the palette; do not use `duo-*` in
// new code.
//
// Topic families (`topic-<family>`, `-deep`, `-wash`, `-tint`): mid is a fill
// only; text in a topic colour uses `-deep`. Build class names with the
// helpers in src/data/topicColors.ts, never by string concatenation.

type ColorName = keyof typeof tokens.color;
type AccentName = Exclude<keyof typeof tokens.accent, '$description'>;

// A colour token as a CSS variable, with Tailwind's opacity modifier
// (`bg-ink/60`) working through the `-rgb` channel twin.
const v = (name: string): string => `rgb(var(--color-${name}-rgb) / <alpha-value>)`;
const color = (name: ColorName): string => v(name);
const accent = (name: AccentName): string => v(name);
const radius = (name: Exclude<keyof typeof tokens.radius, '$description'>): string => `var(--radius-${name})`;
const shadow = (name: Exclude<keyof typeof tokens.shadow, '$description'>): string => `var(--shadow-${name})`;
const topicFamily = (family: Exclude<keyof typeof tokens.topic, '$description'>) => ({
  DEFAULT: v(`topic-${family}`),
  deep: v(`topic-${family}-deep`),
  wash: v(`topic-${family}-wash`),
  tint: v(`topic-${family}-tint`),
});

type TypeStep = keyof typeof tokens.typography;
const type = (name: TypeStep): [string, { lineHeight: string; fontWeight: string }] => {
  const t = tokens.typography[name].$value;
  return [t.fontSize, { lineHeight: String(t.lineHeight), fontWeight: String(t.fontWeight) }];
};

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    // The two files that hand out whole class names for screens to use
    // (topicFamilyClasses, masteryBand). Without them Tailwind never sees
    // `bg-topic-parts` and friends and does not generate them.
    './src/data/topicColors.ts',
    './src/lib/masteryBand.ts',
  ],
  theme: {
    extend: {
      // Layout breakpoints (Tailwind's defaults stay): tablet from 700px,
      // laptop from 1360px. Use only these two for layout changes.
      screens: {
        tab: '700px',
        lap: '1360px',
      },
      fontFamily: {
        sans: ['var(--font-nunito)', 'Nunito', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        display: ['var(--font-fredoka)', 'var(--font-nunito)', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        // Handwriting: margin notes and pad scribbles only, never anything a
        // child must read to answer. Notebook: Patrick Hand (--font-note is
        // `initial` there, so the fallback --font-hand is used). Adventure has
        // no handwriting face: --font-note is Nunito.
        hand: ['var(--font-note, var(--font-hand))', 'var(--font-nunito)', 'Nunito', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        caption:  type('caption'),
        label:    type('label'),
        body:     type('body'),
        question: type('question'),
        title:    type('title'),
        heading:  type('heading'),
        display:  type('display'),
        // Wide screens only (tablet and laptop)
        stage:      type('stage'),
        board:      type('board'),
        'board-lg': type('board-lg'),
      },
      // The surface outline (2px in Notebook, 0 in Adventure): `border-outline` on a
      // hand-made card or panel, with a colour class. Controls keep border-2.
      borderWidth: {
        outline: 'var(--outline-width)',
      },
      borderRadius: {
        note:    radius('note'),
        tile:    radius('tile'),
        control: radius('control'),
        card:    radius('card'),
        stage:   radius('stage'),
      },
      // PencilPath (src/components/ui/PencilPath.tsx): the pencil line draws on
      // once. The start offset is the element's --pp-from (the share drawn).
      // Use as `motion-safe:animate-pencil-draw` only.
      keyframes: {
        'pencil-draw': {
          from: { strokeDashoffset: 'var(--pp-from, 1)' },
          to: { strokeDashoffset: '0' },
        },
      },
      animation: {
        'pencil-draw': 'pencil-draw 600ms ease-out both',
      },
      // Notebook: hard ink offsets. Adventure: soft two-layer shadows. The
      // values are CSS variables, so a shadow-colour utility (`shadow-ink`)
      // does not recolour these; none is used with them.
      boxShadow: {
        'hard-xs': shadow('hard-xs'),
        'hard-sm': shadow('hard-sm'),
        hard:      shadow('hard'),
        'hard-lg': shadow('hard-lg'),
        // Every card at rest, and the one emphasised card per screen.
        card:      shadow('card'),
        pop:       shadow('pop'),
        // Stickers and route marks (TopicSticker, StopMark), the bottom sheet.
        sticker:         shadow('sticker'),
        'sticker-sm':    shadow('sticker-sm'),
        'sticker-quiet': shadow('sticker-quiet'),
        'stop-next':     shadow('stop-next'),
        sheet:           shadow('sheet'),
      },
      colors: {
        // ── Role tokens (use these) ────────────────────────────────────────
        ink:     { DEFAULT: color('ink'), muted: color('ink-muted') },
        canvas:  { DEFAULT: color('canvas'), grid: color('canvas-grid') },
        card:    color('card'),
        soft:    color('soft'),
        // line: dividers and quiet borders. line-strong: outlines that must
        // be seen (ink in Notebook). edge: the edge under a plain button.
        // line-control: a quiet control's outline at rest (icon buttons).
        line:    { DEFAULT: color('line'), strong: color('line-strong'), control: color('line-control') },
        edge:    color('edge'),
        action:  { DEFAULT: color('action'), dark: color('action-dark'), edge: color('action-edge'), soft: accent('action-soft') },
        success: { DEFAULT: color('success'), soft: color('success-soft'), edge: color('success-edge') },
        retry:   { DEFAULT: color('retry'), soft: color('retry-soft') },
        hint:    { DEFAULT: color('hint'), ink: color('hint-ink'), edge: color('hint-edge') },
        star:    { DEFAULT: color('star'), soft: color('star-soft'), ink: color('star-ink') },
        strong:  { DEFAULT: color('strong'), soft: color('strong-soft') },
        focus:   { DEFAULT: color('focus-ring'), dark: color('focus-ring-dark') },
        // The navigation surface: ink in Notebook, night blue in Adventure.
        night:   { DEFAULT: accent('night'), 2: accent('night-2'), muted: accent('night-muted') },

        // ── Topic families and accents ─────────────────────────────────────
        'topic-parts':     topicFamily('parts'),
        'topic-algebra':   topicFamily('algebra'),
        'topic-number':    topicFamily('number'),
        'topic-comparing': topicFamily('comparing'),
        'topic-shape':     topicFamily('shape'),
        hl:      { DEFAULT: accent('hl'), mint: accent('hl-mint') },
        sparky:  { DEFAULT: accent('sparky'), edge: accent('sparky-edge') },
        margin:  accent('margin'),

        // ── Neutral ramp: Tailwind `gray` re-tinted to the ink/line family ──
        // Legacy (developer pages only). Every step follows the look: four are
        // role tokens, the steps between are color.gray-<n> in tokens.json.
        gray: {
          50:  color('canvas'),
          100: color('gray-100'),
          200: color('line'),
          300: color('gray-300'),
          400: color('gray-400'),
          500: color('ink-muted'),
          600: color('gray-600'),
          700: color('gray-700'),
          800: color('ink'),
          900: color('gray-900'),
          950: color('gray-950'),
        },

        // ── Legacy aliases (older call sites only — do not use in new code) ─
        duo: {
          // Lighter than `success` on purpose: it is still used as text on ink headers.
          green:        '#15966a',
          'green-dark': '#0f7552',
          blue:         '#1CB0F6',
          'blue-dark':  '#0a98dc',
          orange:       '#FF9600',
          'orange-dark':'#cc7800',
          red:          '#FF4B4B',
          'red-dark':   '#cc3333',
          gold:         '#FFC800',
          dark:         color('ink'),
          mint:         color('success-soft'),
          'mint-dark':  '#bdebd3',
          blush:        color('retry-soft'),
          'blush-dark': '#f8c9ce',
        },
      },
    },
  },
  plugins: [],
};

export default config;
