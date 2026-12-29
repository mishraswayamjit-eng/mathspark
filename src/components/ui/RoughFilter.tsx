// The Notebook look's pencil filter: an SVG turbulence filter, id `rough`, that
// makes a stroke look hand-drawn (the pencil path, doodles, ruled lines, the
// ring on the IPM countdown). Ported from design/looks/notebook.
//
// Mount it ONCE, near the app root (the shell does this). Then use it from SVG
// or CSS: `filter="url(#rough)"` on an SVG element, or `[filter:url(#rough)]`.
//
// Rules:
// - Only on small, still strokes. NEVER on animated elements (the filter is
//   recomputed every frame and stutters on tablets) and NEVER on large areas
//   such as a card, a board or a whole figure.
// - Never on text a child must read to answer, or on the maths on a board.
//
// The SVG takes no space and is hidden from screen readers.

export default function RoughFilter() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
    >
      <defs>
        <filter id="rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves={2} seed={4} />
          <feDisplacementMap in="SourceGraphic" scale={3.2} />
        </filter>
      </defs>
    </svg>
  );
}
