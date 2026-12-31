import { line, paint } from './palette';
import { Cloud, FAR_LEFT, FAR_RIGHT, Flag, PlaceFrame, Signpost, Sun, type Detail, type PlaceArt, type PlaceProps } from './shapes';

// Dot Dunes (family `number`, orange): a big low sun over rolling dunes, a trail
// of footprints that are dots getting smaller as they climb to a flag, pyramids
// built of dots (1 + 2 + 3 + 4) on the skyline and a die half sunk in the sand.
// Open dune bottom right for Sparky.

/** A pyramid of dots: `rows` rows, 1 dot at the top, `rows` at the bottom, standing on (x, base). */
export function DotPyramid({ x, base, rows, r, tone = 'p-shade' }: { x: number; base: number; rows: number; r: number; tone?: string }) {
  const dots: Array<[number, number]> = [];
  for (let row = 0; row < rows; row++) {
    const n = row + 1;
    const y = base - r - (rows - 1 - row) * r * 1.8;
    for (let i = 0; i < n; i++) dots.push([x + (i - (n - 1) / 2) * r * 2.1, y]);
  }
  return (
    <g style={paint(tone)}>
      {dots.map(([cx, cy], i) => (
        <circle key={i} cx={+cx.toFixed(2)} cy={+cy.toFixed(2)} r={r} />
      ))}
    </g>
  );
}

/** Footprints: dots along a curve from (x0, y0) to (x1, y1), shrinking as they go. */
function Trail({ x0, y0, cx, cy, x1, y1, n, r0, r1 }: { x0: number; y0: number; cx: number; cy: number; x1: number; y1: number; n: number; r0: number; r1: number }) {
  const steps = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    // direction of travel, to put the left and right steps either side of the line
    const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
    const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
    const len = Math.hypot(dx, dy) || 1;
    const r = r0 + (r1 - r0) * t;
    const side = i % 2 === 0 ? 1 : -1;
    return { x: x + (-dy / len) * side * r * 1.1, y: y + (dx / len) * side * r * 1.1, r };
  });
  return (
    <g style={paint('p-deep', 0.8)}>
      {steps.map((p, i) => (
        <ellipse key={i} cx={+p.x.toFixed(2)} cy={+p.y.toFixed(2)} rx={+p.r.toFixed(2)} ry={+(p.r * 0.78).toFixed(2)} />
      ))}
    </g>
  );
}

/** A die showing five, tilted, centre (x, y). */
function Die({ x, y, size, turn }: { x: number; y: number; size: number; turn: number }) {
  const h = size / 2;
  const pip = size * 0.1;
  const o = size * 0.26;
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <rect x={-h} y={-h} width={size} height={size} rx={size * 0.2} style={paint('pl-white')} />
      <rect x={h * 0.25} y={-h} width={h * 0.75} height={size} rx={size * 0.2} style={paint('pl-ink', 0.06)} />
      <g style={paint('pl-night')}>
        <circle cx={-o} cy={-o} r={pip} />
        <circle cx={o} cy={-o} r={pip} />
        <circle cx={0} cy={0} r={pip} />
        <circle cx={-o} cy={o} r={pip} />
        <circle cx={o} cy={o} r={pip} />
      </g>
    </g>
  );
}

function Ripples({ list }: { list: ReadonlyArray<string> }) {
  return (
    <g style={line('pl-white', 2.5, { strokeOpacity: 0.45 })}>
      {list.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </g>
  );
}

function Scene({ detail, sign }: { detail: Detail; sign: boolean }) {
  const full = detail !== 'low';
  return (
    <g>
      <rect x={FAR_LEFT} y="-10" width={FAR_RIGHT - FAR_LEFT} height="420" style={paint('p-wash')} />
      <Sun cx={612} cy={128} r={56} rings={detail === 'low' ? 1 : 2} />
      <Cloud x={230} y={80} k={0.9} opacity={0.8} />
      <Cloud x={-200} y={96} k={0.8} opacity={0.8} />
      {/* back dunes with dot pyramids on the skyline */}
      <path d={`M${FAR_LEFT} 254 H-10 C 100 226, 220 230, 330 248 C 420 262, 520 236, 640 232 C 720 230, 790 240, ${FAR_RIGHT} 246 V410 H${FAR_LEFT} Z`} style={paint('p-tint')} />
      <DotPyramid x={170} base={238} rows={4} r={8} tone="p-bright" />
      <DotPyramid x={262} base={244} rows={3} r={6.5} tone="p-bright" />
      <DotPyramid x={714} base={240} rows={5} r={11} tone="p-shade" />
      <DotPyramid x={800} base={242} rows={3} r={8} tone="p-bright" />
      <DotPyramid x={-300} base={250} rows={4} r={8} tone="p-bright" />
      {/* middle dune with the flag on its crest */}
      <path d={`M${FAR_LEFT} 316 H-10 C 120 284, 260 288, 380 306 C 470 318, 520 292, 600 284 C 680 276, 770 292, ${FAR_RIGHT} 302 V410 H${FAR_LEFT} Z`} style={paint('p-bright')} />
      {full && <Ripples list={['M90 304 q40 -10 80 -4', 'M660 296 q50 -6 100 4', 'M-260 312 q40 -8 80 0']} />}
      <Flag x={598} y={286} h={50} tone="pl-night" dot="pl-sun" />
      {/* a die half sunk in the front dune */}
      <Die x={196} y={346} size={detail === 'low' ? 46 : 42} turn={-14} />
      {/* front dunes */}
      <path d={`M${FAR_LEFT} 362 H-10 C 110 342, 240 352, 350 372 C 420 386, 460 400, 470 412 H${FAR_LEFT} Z`} style={paint('p-mid')} />
      <path d="M540 412 C 600 372, 700 350, 860 352 V 412 Z" style={paint('p-mid')} />
      {full && (
        <g style={paint('p-shade')}>
          <circle cx="58" cy="364" r="6" />
          <circle cx="92" cy="360" r="6" /><circle cx="108" cy="361" r="6" />
          <circle cx="-120" cy="372" r="6" /><circle cx="-104" cy="372" r="6" /><circle cx="-112" cy="360" r="6" />
        </g>
      )}
      {full && <Ripples list={['M40 384 q50 -10 100 0', 'M650 384 q50 -12 110 -6', 'M-200 376 q50 -8 100 0']} />}
      {/* the footprint trail up to the flag */}
      <Trail x0={318} y0={404} cx={480} cy={372} x1={584} y1={292} n={detail === 'low' ? 7 : 11} r0={11} r1={3} />
      {sign && <Signpost x={452} y={330} text="Dot Dunes" to="left" />}
    </g>
  );
}

function Motif({ ground }: { ground: boolean }) {
  if (!ground) {
    return (
      <g>
        <DotPyramid x={74} base={66} rows={3} r={4} tone="p-bright" />
        <path d="M8 80 C 24 56, 56 50, 82 80 Z" style={paint('p-bright')} />
        <path d="M30 82 C 50 66, 76 66, 94 82 Z" style={paint('p-mid')} />
        <g style={paint('p-deep')}>
          <circle cx="22" cy="76" r="4" />
          <circle cx="31" cy="69" r="3.3" />
          <circle cx="39" cy="63" r="2.6" />
        </g>
        <path d="M46 60 V36" style={line('pl-ink', 2.4)} />
        <path d="M47 36 l13 4.5 l-13 4.5 z" style={paint('pl-night')} />
      </g>
    );
  }
  return (
    <g>
      <circle cx="66" cy="38" r="14" style={paint('pl-sun')} />
      <path d="M0 66 C 26 52, 58 52, 100 64 V100 H0 Z" style={paint('p-bright')} />
      <path d="M0 82 C 30 72, 66 72, 100 80 V100 H0 Z" style={paint('p-mid')} />
      <g style={paint('p-deep')}>
        <circle cx="22" cy="78" r="5" />
        <circle cx="34" cy="70" r="4" />
        <circle cx="45" cy="64" r="3.2" />
        <circle cx="55" cy="59" r="2.5" />
      </g>
      <path d="M64 58 V36" style={line('pl-ink', 2.4)} />
      <path d="M65 36 l13 4.5 l-13 4.5 z" style={paint('pl-night')} />
    </g>
  );
}

export const DUNES: PlaceArt = {
  key: 'number',
  name: 'Dot Dunes',
  Scene,
  Motif,
  crops: { card: [240, 96, 580, 248], band: [360, 40, 480, 360], thumb: [452, 92, 290, 290] },
};

/** Dot Dunes, the Number place. Decorative unless given a `label`. */
export default function DotDunes(props: PlaceProps) {
  return <PlaceFrame art={DUNES} {...props} />;
}
