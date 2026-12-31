import type { CSSProperties } from 'react';
import type { TopicFamily } from '@/data/topicColors';

// The colours of the place scenes, all read from the look's tokens (no colour
// literals). Every scene sets these CSS variables on its <svg> and paints with
// `paint('p-mid')`, so a scene follows whatever look it is drawn in.
//
//   --p-mid, --p-deep, --p-wash, --p-tint   the place's own family colours
//   --p-sky     pale sky: the wash lifted towards white
//   --p-soft    between tint and wash (far hills)
//   --p-bright  between mid and tint (near hills, lit faces)
//   --p-shade   between mid and deep (shaded faces)
//   --pl-*      colours every place shares: sun, sea, sand, wood, white, night
//
// No place uses the right (green) or not-quite (red) colours. The sea is the
// Algebra teal and the sand is the Number tint, so the five places read as one
// world.

/** A scene's family: the five topic families, plus `tests` (the summit). */
export type PlaceKey = TopicFamily | 'tests';

const mix = (a: string, pct: number, b: string): string => `color-mix(in srgb, ${a} ${pct}%, ${b})`;

/** Colours shared by every place. */
const SHARED: Record<string, string> = {
  '--pl-sun': 'var(--color-sparky)',
  '--pl-sun-edge': 'var(--color-star)',
  '--pl-glow': mix('var(--color-sparky)', 28, 'transparent'),
  '--pl-white': 'var(--color-card)',
  '--pl-ink': 'var(--color-ink)',
  '--pl-ink-soft': mix('var(--color-ink)', 55, 'transparent'),
  '--pl-night': 'var(--color-night)',
  '--pl-night-2': 'var(--color-night-2)',
  '--pl-sand': 'var(--color-topic-number-tint)',
  '--pl-sand-light': mix('var(--color-topic-number-tint)', 55, 'var(--color-card)'),
  '--pl-sand-shade': mix('var(--color-topic-number-tint)', 62, 'var(--color-topic-number)'),
  '--pl-wood': mix('var(--color-topic-number-deep)', 82, 'var(--color-ink)'),
  '--pl-wood-light': mix('var(--color-topic-number-deep)', 60, 'var(--color-topic-number)'),
  '--pl-rock': mix('var(--color-ink-muted)', 45, 'var(--color-topic-number-tint)'),
  '--pl-sea': 'var(--color-topic-algebra)',
  '--pl-sea-light': 'var(--color-topic-algebra-tint)',
  '--pl-sea-deep': 'var(--color-topic-algebra-deep)',
  '--pl-sea-wash': 'var(--color-topic-algebra-wash)',
  '--pl-coral': 'var(--color-topic-parts)',
  '--pl-orange': 'var(--color-topic-number)',
  '--pl-pink': 'var(--color-topic-comparing)',
  '--pl-blue': 'var(--color-topic-shape)',
  '--pl-line': 'var(--color-line-strong)',
  '--pl-paving': 'var(--color-soft)',
  '--pl-paving-line': 'var(--color-line)',
};

function family(name: TopicFamily): Record<string, string> {
  const t = `--color-topic-${name}`;
  return {
    '--p-mid': `var(${t})`,
    '--p-deep': `var(${t}-deep)`,
    '--p-wash': `var(${t}-wash)`,
    '--p-tint': `var(${t}-tint)`,
    '--p-sky': mix(`var(${t}-wash)`, 62, 'var(--color-card)'),
    '--p-soft': mix(`var(${t}-tint)`, 45, `var(${t}-wash)`),
    '--p-bright': mix(`var(${t})`, 55, `var(${t}-tint)`),
    '--p-shade': mix(`var(${t})`, 62, `var(${t}-deep)`),
  };
}

const TESTS: Record<string, string> = {
  '--p-mid': 'var(--color-night-2)',
  '--p-deep': 'var(--color-night)',
  '--p-wash': 'var(--color-star-soft)',
  '--p-tint': 'var(--color-night-muted)',
  '--p-sky': mix('var(--color-star-soft)', 60, 'var(--color-card)'),
  '--p-soft': mix('var(--color-night-muted)', 50, 'var(--color-card)'),
  '--p-bright': mix('var(--color-night-2)', 60, 'var(--color-night-muted)'),
  '--p-shade': 'var(--color-night)',
};

/** A place with no picture yet: quiet paper colours. */
const NEUTRAL: Record<string, string> = {
  '--p-mid': 'var(--color-line-strong)',
  '--p-deep': 'var(--color-ink-muted)',
  '--p-wash': 'var(--color-soft)',
  '--p-tint': 'var(--color-line)',
  '--p-sky': mix('var(--color-soft)', 60, 'var(--color-card)'),
  '--p-soft': 'var(--color-soft)',
  '--p-bright': 'var(--color-line)',
  '--p-shade': 'var(--color-ink-muted)',
};

/** The CSS variables for one place, to spread into an <svg> or <div> style. */
export function placeVars(key: PlaceKey | 'neutral'): CSSProperties {
  const own = key === 'tests' ? TESTS : key === 'neutral' ? NEUTRAL : family(key);
  return { ...SHARED, ...own } as CSSProperties;
}

/** `fill: var(--name)`, as an inline style (SVG attributes cannot read variables everywhere). */
export function paint(name: string, opacity?: number): CSSProperties {
  return opacity === undefined ? { fill: `var(--${name})` } : { fill: `var(--${name})`, fillOpacity: opacity };
}

/** A stroke in a place colour; no fill. */
export function line(name: string, width: number, extra: CSSProperties = {}): CSSProperties {
  return { fill: 'none', stroke: `var(--${name})`, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round', ...extra };
}
