// ── Adventure look: the route's own mark ────────────────────────────────────────
//
// The place pictures (scenes, islands, emblems, the sea map) are the shared place
// parts in src/components/places/ (PlaceScene, PlaceEmblem, SeaMap). This file holds
// only what belongs to the route itself: the gold "you are here" pin, drawn above the
// next stop's island in the topic page's overview and above the current island on the
// Learn hub's own map layout (grades whose topics do not cover all five places).
// Decoration only (aria-hidden), colours from tokens.

/** The gold "you are here" pin. 34 x 42. */
export function HerePin({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 34 42" className={className} aria-hidden="true" focusable="false">
      <path
        d="M17 41C8 30 3 23 3 15a14 14 0 0 1 28 0c0 8-5 15-14 26z"
        className="fill-sparky stroke-card"
        strokeWidth={3}
      />
      <path d="M17 8l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.6-3.5 5-.7z" className="fill-ink" />
    </svg>
  );
}
