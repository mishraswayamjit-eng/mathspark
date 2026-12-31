import { line, paint } from './palette';
import { Bird, Cloud, FAR_LEFT, FAR_RIGHT, PlaceFrame, Signpost, Sun, type Detail, type PlaceArt, type PlaceProps } from './shapes';

// Fraction Orchard (family `parts`): rolling autumn hills of fruit trees whose
// round tops are pies cut into equal slices, each tree showing a different
// fraction (3/4, 2/3, 1/2, 5/6 …), a white picket fence and a basket of slices.
// Main tree right of centre; open ground bottom right for Sparky.

/** A pie slice of a circle, angles in turns from 12 o'clock, clockwise. */
function slice(cx: number, cy: number, r: number, a0: number, a1: number): string {
  const p = (a: number) => [cx + r * Math.sin(a * 2 * Math.PI), cy - r * Math.cos(a * 2 * Math.PI)].map((v) => +v.toFixed(2));
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${cx} ${cy} L${x0} ${y0} A${r} ${r} 0 ${a1 - a0 > 0.5 ? 1 : 0} 1 ${x1} ${y1} Z`;
}

/** A fruit tree whose top is a pie of `den` equal slices with `num` of them ripe. Trunk foot at (x, base). */
export function PieTree({ x, base, r, num, den, detail = 'full' }: { x: number; base: number; r: number; num: number; den: number; detail?: Detail }) {
  const cy = base - r - r * 0.95;
  const trunkW = Math.max(5, r * 0.2);
  return (
    <g>
      <ellipse cx={x} cy={base} rx={r * 0.8} ry={r * 0.14} style={paint('p-deep', 0.14)} />
      <path d={`M${x - trunkW / 2} ${base} L${x - trunkW / 3} ${cy + r * 0.3} H${x + trunkW / 3} L${x + trunkW / 2} ${base} Z`} style={paint('pl-wood')} />
      {detail !== 'low' && r > 30 && (
        <path d={`M${x} ${cy + r * 0.95} l${r * 0.32} ${-r * 0.4}`} style={line('pl-wood', trunkW * 0.55)} />
      )}
      <circle cx={x} cy={cy} r={r} style={paint('p-wash')} />
      {Array.from({ length: num }, (_, i) => (
        <path key={i} d={slice(x, cy, r, i / den, (i + 1) / den)} style={paint('p-mid')} />
      ))}
      <g style={line('pl-white', Math.max(2, r * 0.07))}>
        {Array.from({ length: den }, (_, i) => {
          const a = (i / den) * 2 * Math.PI;
          return <path key={i} d={`M${x} ${cy} L${(x + r * Math.sin(a)).toFixed(2)} ${(cy - r * Math.cos(a)).toFixed(2)}`} />;
        })}
        <circle cx={x} cy={cy} r={r} />
      </g>
      {detail !== 'low' && <circle cx={x - r * 0.45} cy={cy - r * 0.45} r={r * 0.12} style={paint('pl-white', 0.5)} />}
    </g>
  );
}

/** One ripe slice lying on the ground or in the basket. */
function Wedge({ x, y, r, turn }: { x: number; y: number; r: number; turn: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <path d={slice(0, 0, r, -1 / 12, 1 / 12)} style={paint('p-mid')} />
      <path d={`M0 0 L${(r * Math.sin(-Math.PI / 6)).toFixed(2)} ${(-r * Math.cos(Math.PI / 6)).toFixed(2)} A${r} ${r} 0 0 1 ${(r * Math.sin(Math.PI / 6)).toFixed(2)} ${(-r * Math.cos(Math.PI / 6)).toFixed(2)}`} style={line('pl-white', 2)} />
    </g>
  );
}

function Fence({ x0, x1, y }: { x0: number; x1: number; y: number }) {
  const posts: number[] = [];
  for (let x = x0; x <= x1; x += 18) posts.push(x);
  return (
    <g>
      <rect x={x0 - 4} y={y - 16} width={x1 - x0 + 8} height="5" rx="2" style={paint('pl-white')} />
      <rect x={x0 - 4} y={y - 6} width={x1 - x0 + 8} height="5" rx="2" style={paint('pl-white')} />
      {posts.map((x) => (
        <path key={x} d={`M${x - 3.5} ${y + 4} V${y - 22} l3.5 -5 l3.5 5 V${y + 4} Z`} style={paint('pl-white')} />
      ))}
    </g>
  );
}

function Basket({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <Wedge x={-14} y={-14} r={20} turn={-20} />
      <Wedge x={10} y={-16} r={20} turn={14} />
      <Wedge x={-2} y={-18} r={18} turn={-2} />
      <path d="M-34 -14 H34 L27 18 H-27 Z" style={paint('pl-wood-light')} />
      <path d="M-31 -2 H31 M-29 8 H29" style={line('pl-wood', 2.5)} />
      <rect x="-37" y="-18" width="74" height="7" rx="3.5" style={paint('pl-wood')} />
    </g>
  );
}

/** A ladder leaning on a tree, foot at (x, y), top at (tx, ty). */
function Ladder({ x, y, tx, ty }: { x: number; y: number; tx: number; ty: number }) {
  const n = 6;
  const gap = 15;
  return (
    <g style={line('pl-wood-light', 4.5)}>
      <path d={`M${x - gap / 2} ${y} L${tx - gap / 2} ${ty} M${x + gap / 2} ${y} L${tx + gap / 2} ${ty}`} />
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.6) / (n + 0.4);
        const px = x + (tx - x) * t;
        const py = y + (ty - y) * t;
        return <path key={i} d={`M${(px - gap / 2).toFixed(1)} ${py.toFixed(1)} h${gap}`} />;
      })}
    </g>
  );
}

function Scene({ detail, sign }: { detail: Detail; sign: boolean }) {
  const full = detail === 'full';
  return (
    <g>
      <rect x={FAR_LEFT} y="-10" width={FAR_RIGHT - FAR_LEFT} height="420" style={paint('p-sky')} />
      <Sun cx={700} cy={78} r={32} rings={detail === 'low' ? 1 : 2} />
      <Cloud x={250} y={86} k={1.1} />
      <Cloud x={-140} y={70} k={0.9} />
      <Cloud x={520} y={56} k={0.7} />
      {full && (
        <>
          <Bird x={404} y={110} />
          <Bird x={430} y={96} k={0.7} />
        </>
      )}
      {/* far hills and their little trees */}
      <path d={`M${FAR_LEFT} 236 H-10 C 80 200, 200 196, 300 222 C 380 242, 470 206, 560 200 C 660 194, 760 214, ${FAR_RIGHT} 222 V410 H${FAR_LEFT} Z`} style={paint('p-soft')} />
      <PieTree x={110} base={212} r={17} num={3} den={4} detail="low" />
      <PieTree x={176} base={206} r={14} num={1} den={2} detail="low" />
      <PieTree x={-60} base={232} r={15} num={2} den={3} detail="low" />
      <PieTree x={-240} base={232} r={15} num={3} den={4} detail="low" />
      <PieTree x={-420} base={232} r={15} num={1} den={2} detail="low" />
      {/* middle hill */}
      <path d={`M${FAR_LEFT} 292 H-10 C 120 262, 260 258, 380 276 C 480 290, 600 266, 700 262 C 770 260, 820 266, ${FAR_RIGHT} 270 V410 H${FAR_LEFT} Z`} style={paint('p-tint')} />
      <PieTree x={250} base={278} r={26} num={5} den={6} detail={detail} />
      <PieTree x={60} base={286} r={22} num={1} den={4} detail={detail} />
      <PieTree x={-150} base={292} r={22} num={3} den={8} detail={detail} />
      <PieTree x={-360} base={292} r={22} num={5} den={6} detail={detail} />
      {/* the orchard's main row */}
      <PieTree x={478} base={300} r={44} num={2} den={3} detail={detail} />
      <PieTree x={726} base={290} r={40} num={1} den={2} detail={detail} />
      <PieTree x={604} base={312} r={60} num={3} den={4} detail={detail} />
      {detail !== 'low' && <Ladder x={652} y={330} tx={630} ty={226} />}
      {/* near ground with a path */}
      <path d={`M${FAR_LEFT} 330 H-10 C 140 318, 300 312, 420 326 C 540 340, 660 318, ${FAR_RIGHT} 316 V410 H${FAR_LEFT} Z`} style={paint('p-bright')} />
      <path d="M150 412 C 200 380, 300 352, 420 340 C 470 336, 520 334, 560 330 C 500 344, 420 360, 350 412 Z" style={paint('p-wash', 0.75)} />
      <Fence x0={detail === 'low' ? 380 : -200} x1={860} y={detail === 'low' ? 336 : 334} />
      {detail !== 'low' && <Basket x={250} y={368} />}
      {sign && <Signpost x={470} y={352} text="Fraction Orchard" to="left" />}
    </g>
  );
}

function Motif({ ground }: { ground: boolean }) {
  if (!ground) {
    return (
      <g>
        <PieTree x={30} base={74} r={14} num={1} den={2} detail="low" />
        <PieTree x={72} base={74} r={13} num={2} den={3} detail="low" />
        <PieTree x={50} base={80} r={20} num={3} den={4} detail="low" />
      </g>
    );
  }
  return (
    <g>
      <path d="M0 74 C 30 66, 70 66, 100 74 V100 H0 Z" style={paint('p-tint')} />
      <PieTree x={50} base={76} r={25} num={3} den={4} detail="low" />
    </g>
  );
}

export const ORCHARD: PlaceArt = {
  key: 'parts',
  name: 'Fraction Orchard',
  Scene,
  Motif,
  crops: { card: [250, 60, 560, 240], band: [380, 30, 460, 360], thumb: [452, 140, 270, 270] },
};

/** Fraction Orchard, the Parts and percentages place. Decorative unless given a `label`. */
export default function FractionOrchard(props: PlaceProps) {
  return <PlaceFrame art={ORCHARD} {...props} />;
}
