// Fill colours for <Icon tone="…">. Each tone reads a design-token CSS
// variable from src/app/tokens.css (generated from design/tokens.json by
// scripts/build_tokens.py). There are no colour literals here: to change a
// colour, change the token.
//
// The fill is always a light or mid colour behind an ink outline: topic tones
// use the family's mid colour (a fill only, never text), as NOTES.md says.
//
// `action` and `retry` have their own icon tokens (`icon-action`,
// `icon-retry`): the washes action-soft and retry-soft are too pale to show
// in a 2px offset on white.

export type IconTone =
  | 'none'
  | 'action'
  | 'success'
  | 'star'
  | 'hint'
  | 'retry'
  | 'sparky'
  | 'parts'
  | 'algebra'
  | 'number'
  | 'comparing'
  | 'shape';

export const ICON_TONES: Readonly<Record<IconTone, string>> = {
  none: 'transparent',
  action: 'var(--color-icon-action)',
  success: 'var(--color-hl-mint)',
  star: 'var(--color-star)',
  hint: 'var(--color-hl)',
  retry: 'var(--color-icon-retry)',
  sparky: 'var(--color-sparky)',
  parts: 'var(--color-topic-parts)',
  algebra: 'var(--color-topic-algebra)',
  number: 'var(--color-topic-number)',
  comparing: 'var(--color-topic-comparing)',
  shape: 'var(--color-topic-shape)',
};

export const ICON_TONE_NAMES = Object.keys(ICON_TONES) as readonly IconTone[];

/** The CSS variable an icon's fill reads; a parent may set it for its icons. */
export const ICON_FILL_VAR = '--icon-fill';

/** What the fill paint resolves to when neither `tone` nor a parent sets the variable. */
export const ICON_FILL = `var(${ICON_FILL_VAR}, ${ICON_TONES.action})`;
