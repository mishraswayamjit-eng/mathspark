import type { Config } from 'tailwindcss';
import tokens from './design/tokens.json';

// Socratic design system — see design/DESIGN.md.
//
// design/tokens.json is the single source of truth. This file maps it onto
// Tailwind; scripts/build_tokens.py emits the same values as CSS variables
// (src/app/tokens.css) for the hand-written classes in globals.css.
//
// Use the role names: ink, canvas, card, soft, line, action, success, retry,
// hint, star. The `duo-*` names and the re-tinted `gray` scale exist only so
// the hundreds of older call sites pick up the palette; do not use `duo-*` in
// new code.
//
// There is no separate dark theme: flashcards use this system too.
//
// Notebook look (design/NOTEBOOK-BUILD-PLAN.md section 5): the topic families
// (`topic-<family>`, `-deep`, `-wash`) and the accents (`hl`, `hl-mint`,
// `sparky`, `margin`, `action-soft`) read CSS variables from tokens.css, which
// sets them on :root and again under [data-look="notebook"], so a later look
// can swap them without touching pages. Topic mid is a fill only; text in a
// topic colour uses `-deep`. Build class names with the helpers in
// src/data/topicColors.ts, never by string concatenation.

const color = (name: keyof typeof tokens.color): string => tokens.color[name].$value;
const radius = (name: keyof typeof tokens.radius): string => tokens.radius[name].$value;
const shadow = (name: keyof typeof tokens.shadow): string => tokens.shadow[name].$value;

// A look-scoped colour: the CSS variable from tokens.css, with Tailwind's
// opacity modifier (`bg-hl/60`) working through the `-rgb` channel twin.
const lookColor = (name: string): string => `rgb(var(--color-${name}-rgb) / <alpha-value>)`;
const topicFamily = (family: keyof typeof tokens.topic) => ({
  DEFAULT: lookColor(`topic-${family}`),
  deep: lookColor(`topic-${family}-deep`),
  wash: lookColor(`topic-${family}-wash`),
});

type TypeStep = keyof typeof tokens.typography;
const type = (name: TypeStep): [string, { lineHeight: string; fontWeight: string }] => {
  const v = tokens.typography[name].$value;
  return [v.fontSize, { lineHeight: String(v.lineHeight), fontWeight: String(v.fontWeight) }];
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
        // Handwriting (Patrick Hand): margin notes and pad scribbles only,
        // never anything a child must read to answer.
        hand: ['var(--font-hand)', 'var(--font-nunito)', 'Nunito', 'ui-sans-serif', 'system-ui', 'sans-serif'],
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
      borderRadius: {
        note:    radius('note'),
        tile:    radius('tile'),
        control: radius('control'),
        card:    radius('card'),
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
      boxShadow: {
        'hard-xs': shadow('hard-xs'),
        'hard-sm': shadow('hard-sm'),
        hard:      shadow('hard'),
        'hard-lg': shadow('hard-lg'),
      },
      colors: {
        // ── Role tokens (use these) ────────────────────────────────────────
        ink:     { DEFAULT: color('ink'), muted: color('ink-muted') },
        canvas:  { DEFAULT: color('canvas'), grid: color('canvas-grid') },
        card:    color('card'),
        soft:    color('soft'),
        line:    color('line'),
        action:  { DEFAULT: color('action'), dark: color('action-dark'), soft: lookColor('action-soft') },
        success: { DEFAULT: color('success'), soft: color('success-soft') },
        retry:   { DEFAULT: color('retry'), soft: color('retry-soft') },
        hint:    { DEFAULT: color('hint'), ink: color('hint-ink') },
        star:    color('star'),
        strong:  { DEFAULT: color('strong'), soft: color('strong-soft') },

        // ── Notebook look (CSS variables; see the note at the top) ─────────
        'topic-parts':     topicFamily('parts'),
        'topic-algebra':   topicFamily('algebra'),
        'topic-number':    topicFamily('number'),
        'topic-comparing': topicFamily('comparing'),
        'topic-shape':     topicFamily('shape'),
        hl:      { DEFAULT: lookColor('hl'), mint: lookColor('hl-mint') },
        sparky:  lookColor('sparky'),
        margin:  lookColor('margin'),

        // ── Neutral ramp: Tailwind `gray` re-tinted to the ink/line family ──
        gray: {
          50:  color('canvas'),
          100: '#e6eef8',
          200: color('line'),
          300: '#b9c7de',
          400: '#8e9bb8',
          500: color('ink-muted'),
          600: '#47557a',
          700: '#33416a',
          800: color('ink'),
          900: '#141d38',
          950: '#0c1226',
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
