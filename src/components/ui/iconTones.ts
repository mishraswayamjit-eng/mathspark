// Fill colours for <Icon tone="…">. Each tone reads a design-token CSS
// variable; the hex after the comma is only a fallback for before the
// Notebook tokens (F1: topic families, sparky, hl, hl-mint, action-soft) are
// in `src/app/tokens.css`.
//
// THIS FILE IS THE ONLY PLACE IN THE ICON SET WHERE A HEX VALUE MAY APPEAR.
// Once the tokens have landed, the fallbacks can be deleted (keep the var()).
//
// The fill is always a light or mid colour behind an ink outline: topic tones
// use the family's mid colour (a fill only, never text), as NOTES.md says.
//
// Two tones have no design token yet: `action` and `retry`. The existing washes
// (action-soft #e8e7ff, retry-soft #fde8ea) vanish behind a 2px offset on
// white, so they read `--icon-tone-action` / `--icon-tone-retry` and fall back
// to the lilac the mock-ups use for icon fills (#c9c6ff) and a soft red. Add
// those two to the tokens, or keep these fallbacks; do not delete them alone.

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
  action: 'var(--icon-tone-action, #c9c6ff)',
  success: 'var(--color-hl-mint, #b5efd2)',
  star: 'var(--color-star, #f5a400)',
  hint: 'var(--color-hl, #ffe36e)',
  retry: 'var(--icon-tone-retry, #f6a9b1)',
  sparky: 'var(--color-sparky, #ffc83d)',
  parts: 'var(--color-topic-parts, #ff8a3d)',
  algebra: 'var(--color-topic-algebra, #9b6bf2)',
  number: 'var(--color-topic-number, #19b3a6)',
  comparing: 'var(--color-topic-comparing, #f0628f)',
  shape: 'var(--color-topic-shape, #3d9be9)',
};

export const ICON_TONE_NAMES = Object.keys(ICON_TONES) as readonly IconTone[];

/** The CSS variable an icon's fill reads; a parent may set it for its icons. */
export const ICON_FILL_VAR = '--icon-fill';

/** What the fill paint resolves to when neither `tone` nor a parent sets the variable. */
export const ICON_FILL = `var(${ICON_FILL_VAR}, ${ICON_TONES.action})`;
