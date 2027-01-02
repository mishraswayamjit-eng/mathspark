// Small pictures for Adventure quests, drawn in code from the look's tokens (no colour
// literals, no image files). Decorative: every one is aria-hidden; the words beside
// them say what they mean.

const INK = 'var(--color-ink)';

/** The child's pennant on a pole, with their initial. Base of the pole at (0, 0) in a 24 × 36 box. */
export function Pennant({ initial, size = 36 }: { initial: string; size?: number }) {
  const letter = initial.slice(0, 1).toUpperCase();
  return (
    <svg viewBox="-3 -36 26 40" width={(size * 26) / 40} height={size} aria-hidden="true" focusable="false" className="block overflow-visible">
      <ellipse cx="0" cy="1.5" rx="6" ry="2.4" style={{ fill: INK, fillOpacity: 0.22 }} />
      <path d="M0 0V-33" style={{ stroke: INK, strokeWidth: 2.6, strokeLinecap: 'round', fill: 'none' }} />
      <path d="M1 -33h19l-5 6.5 5 6.5H1z" style={{ fill: 'var(--color-action)', stroke: INK, strokeWidth: 1.6, strokeLinejoin: 'round' }} />
      {letter ? (
        <text x="8.5" y="-22.6" textAnchor="middle" style={{ fill: 'var(--color-card)', fontFamily: 'var(--font-fredoka), sans-serif', fontSize: 9, fontWeight: 700 }}>
          {letter}
        </text>
      ) : null}
    </svg>
  );
}

/** Sparky's lantern (the hint). `lit`: the flame glows gold. */
export function Lantern({ size = 28, lit = true }: { size?: number; lit?: boolean }) {
  return (
    <svg viewBox="0 0 34 42" width={(size * 34) / 42} height={size} aria-hidden="true" focusable="false" className="shrink-0">
      <path d="M11 6a6 6 0 0 1 12 0" style={{ fill: 'none', stroke: 'var(--color-hint-ink)', strokeWidth: 2.4 }} />
      <rect x="7" y="8" width="20" height="5" rx="2" style={{ fill: 'var(--color-hint-ink)' }} />
      <rect x="8" y="13" width="18" height="21" rx="6" style={{ fill: lit ? 'var(--color-sparky)' : 'var(--color-card)', stroke: 'var(--color-hint-ink)', strokeWidth: 2.2 }} />
      <path d="M17 18c-3 4-3 8 0 10 3-2 3-6 0-10z" style={{ fill: lit ? 'var(--color-card)' : 'var(--color-hint)' }} />
      <rect x="9" y="34" width="16" height="4" rx="2" style={{ fill: 'var(--color-hint-ink)' }} />
    </svg>
  );
}

/** A spark (the XP), as a four-pointed star. */
export function SparkMark({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false" className="shrink-0">
      <path
        d="m12 2 2.6 6.6L21 11l-6.4 2.4L12 20l-2.6-6.6L3 11l6.4-2.4z"
        style={{ fill: 'var(--color-sparky)', stroke: 'var(--color-sparky-gold-edge)', strokeWidth: 1.6, strokeLinejoin: 'round' }}
      />
    </svg>
  );
}

/** The crest on a Challenge stone: a small peak. */
export function PeakMark({ size = 20 }: { size?: number }) {
  return (
    <svg viewBox="0 0 20 20" width={size} height={size} aria-hidden="true" focusable="false" className="shrink-0">
      <path d="M2 17 8 6l3 5 2-3 5 9z" style={{ fill: 'var(--color-card)', stroke: 'var(--color-star-ink)', strokeWidth: 1.6, strokeLinejoin: 'round' }} />
    </svg>
  );
}

/** The camp flag on the last stone of the trail. */
export function CampFlag({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="-12 -16 24 24" width={size} height={size} aria-hidden="true" focusable="false" className="block overflow-visible">
      <ellipse cx="0" cy="4" rx="11" ry="4.5" style={{ fill: 'var(--color-sparky)', stroke: 'var(--color-sparky-gold-edge)', strokeWidth: 1.6 }} />
      <path d="M-7 3l7-13 7 13z" style={{ fill: 'var(--color-topic-parts)', stroke: INK, strokeWidth: 1.5, strokeLinejoin: 'round' }} />
    </svg>
  );
}
