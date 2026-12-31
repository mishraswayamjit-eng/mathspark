import { line, paint } from './palette';
import { Bird, Cloud, FAR_LEFT, FAR_RIGHT, Flag, PlaceFrame, Signpost, Sun, type Detail, type PlaceArt, type PlaceProps } from './shapes';

// Shape Peaks (family `shape`): triangle mountains with a lit face and a shaded
// face, snow caps, a zigzag path up to a flag on the summit, a little hut with a
// triangle roof and pines made of stacked triangles. Open ground bottom right
// for Sparky.

/** A two-faced triangle mountain: apex (x, top), base from x0 to x1 at y `base`. */
export function Peak({
  x, top, x0, x1, base, lit, shade, snow = 0.26,
}: { x: number; top: number; x0: number; x1: number; base: number; lit: string; shade: string; snow?: number }) {
  const split = x + (x1 - x) * 0.22;
  // the snow line, a share of the way down the mountain
  const sy = top + (base - top) * snow;
  const lx = x + (x0 - x) * snow;
  const rx = x + (split - x) * snow;
  const rx2 = x + (x1 - x) * snow;
  const step = (rx2 - lx) / 4;
  return (
    <g>
      <polygon points={`${x},${top} ${x0},${base} ${split},${base}`} style={paint(lit)} />
      <polygon points={`${x},${top} ${split},${base} ${x1},${base}`} style={paint(shade)} />
      {snow > 0 && (
        <polygon
          points={`${x},${top} ${lx.toFixed(1)},${sy.toFixed(1)} ${(lx + step).toFixed(1)},${(sy - 8).toFixed(1)} ${(lx + 2 * step).toFixed(1)},${(sy + 4).toFixed(1)} ${(rx + step * 0.2).toFixed(1)},${(sy - 6).toFixed(1)} ${(lx + 3 * step).toFixed(1)},${(sy + 2).toFixed(1)} ${rx2.toFixed(1)},${sy.toFixed(1)}`}
          style={paint('pl-white')}
        />
      )}
    </g>
  );
}

/** A pine made of three stacked triangles, foot at (x, y). */
export function Pine({ x, y, h, tone = 'p-deep' }: { x: number; y: number; h: number; tone?: string }) {
  const w = h * 0.62;
  return (
    <g style={paint(tone)}>
      <rect x={x - h * 0.04} y={y - h * 0.16} width={h * 0.08} height={h * 0.16} style={paint('pl-wood')} />
      <polygon points={`${x},${y - h} ${x - w * 0.32},${y - h * 0.62} ${x + w * 0.32},${y - h * 0.62}`} />
      <polygon points={`${x},${y - h * 0.82} ${x - w * 0.42},${y - h * 0.38} ${x + w * 0.42},${y - h * 0.38}`} />
      <polygon points={`${x},${y - h * 0.6} ${x - w / 2},${y - h * 0.14} ${x + w / 2},${y - h * 0.14}`} />
    </g>
  );
}

function Hut({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-22" y="-30" width="44" height="30" style={paint('pl-white')} />
      <rect x="10" y="-52" width="8" height="18" style={paint('pl-wood')} />
      <polygon points="-30,-28 0,-56 30,-28" style={paint('pl-coral')} />
      <polygon points="0,-56 30,-28 18,-28" style={paint('pl-ink', 0.1)} />
      <path d="M-7 0 v-15 a7 7 0 0 1 14 0 v15 z" style={paint('p-deep')} />
      <rect x="-18" y="-22" width="8" height="8" rx="1.5" style={paint('pl-sun')} />
    </g>
  );
}

function Scene({ detail, sign }: { detail: Detail; sign: boolean }) {
  const full = detail === 'full';
  return (
    <g>
      <rect x={FAR_LEFT} y="-10" width={FAR_RIGHT - FAR_LEFT} height="420" style={paint('p-sky')} />
      <Sun cx={318} cy={84} r={28} rings={detail === 'low' ? 1 : 2} />
      <Cloud x={120} y={124} k={1} />
      <Cloud x={-240} y={84} k={0.9} />
      {full && (
        <>
          <Bird x={380} y={150} />
          <Bird x={404} y={138} k={0.7} />
        </>
      )}
      {/* far range, pale */}
      <path d={`M${FAR_LEFT} 300 L-300 300 L-210 190 L-120 262 L-40 200 L60 290 L150 206 L250 300 Z`} style={paint('p-soft')} />
      <Peak x={150} top={206} x0={40} x1={290} base={300} lit="p-soft" shade="p-tint" snow={0} />
      <Peak x={-210} top={190} x0={-330} x1={-80} base={300} lit="p-soft" shade="p-tint" snow={0.2} />
      {/* the three peaks */}
      <Peak x={764} top={146} x0={640} x1={900} base={306} lit="p-bright" shade="p-mid" snow={0.2} />
      <Peak x={452} top={126} x0={320} x1={600} base={306} lit="p-tint" shade="p-bright" snow={0.22} />
      <Peak x={604} top={50} x0={410} x1={800} base={306} lit="p-mid" shade="p-shade" />
      <Cloud x={720} y={190} k={1.1} opacity={0.85} />
      {/* zigzag path to the summit flag */}
      {detail !== 'low' && (
        <path d="M512 302 L560 262 L520 222 L578 176 L556 136 L594 96 L604 58" style={line('pl-white', 3.5, { strokeDasharray: '2 9', strokeOpacity: 0.9 })} />
      )}
      <Flag x={604} y={52} h={34} tone="pl-sun" />
      {/* foothills, hut and pines */}
      <path d={`M${FAR_LEFT} 318 H-10 C 120 300, 260 296, 380 308 C 500 320, 640 300, ${FAR_RIGHT} 304 V410 H${FAR_LEFT} Z`} style={paint('p-tint')} />
      <path d={`M${FAR_LEFT} 362 H-10 C 140 348, 300 346, 430 358 C 520 366, 600 354, 700 350 C 770 347, 820 350, ${FAR_RIGHT} 352 V412 H${FAR_LEFT} Z`} style={paint('p-soft')} />
      <Hut x={522} y={330} />
      <Pine x={576} y={338} h={54} />
      <Pine x={604} y={334} h={40} />
      <Pine x={800} y={346} h={58} />
      <Pine x={836} y={340} h={42} />
      <Pine x={250} y={326} h={44} />
      <Pine x={-120} y={340} h={50} />
      {sign && <Signpost x={414} y={352} text="Shape Peaks" to="left" />}
    </g>
  );
}

function Motif({ ground }: { ground: boolean }) {
  return (
    <g>
      <Peak x={34} top={40} x0={6} x1={66} base={78} lit="p-bright" shade="p-mid" snow={0.3} />
      <Peak x={60} top={20} x0={28} x1={96} base={78} lit="p-mid" shade="p-shade" snow={0.3} />
      {ground && <path d="M0 76 C 30 70, 70 70, 100 76 V100 H0 Z" style={paint('p-tint')} />}
      <path d="M60 21 V8" style={line('pl-ink', 2.2)} />
      <path d="M61 8 l11 4 l-11 4 z" style={paint('pl-sun')} />
    </g>
  );
}

export const PEAKS: PlaceArt = {
  key: 'shape',
  name: 'Shape Peaks',
  Scene,
  Motif,
  crops: { card: [270, 30, 560, 240], band: [300, 20, 560, 380], thumb: [456, 50, 300, 300] },
};

/** Shape Peaks, the Shape and data place. Decorative unless given a `label`. */
export default function ShapePeaks(props: PlaceProps) {
  return <PlaceFrame art={PEAKS} {...props} />;
}
