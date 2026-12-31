import { line, paint } from './palette';
import { Cloud, FAR_LEFT, FAR_RIGHT, PlaceFrame, Signpost, Sun, type Detail, type PlaceArt, type PlaceProps } from './shapes';

// Mixing Market (family `comparing`): a row of market stalls under bunting. Every
// awning is striped two coloured stripes to one white, the fruit is piled two
// orange to one teal, and the jars are filled two parts to one. Open paving
// bottom right for Sparky.

type Goods = 'balls' | 'jars' | 'berries';

/** Fruit piled in rows, coloured in a repeating 2 : 1 pattern. */
function Pile({ cx, y, r, a, b, rows }: { cx: number; y: number; r: number; a: string; b: string; rows: number }) {
  const out: JSX.Element[] = [];
  let k = 0;
  for (let row = 0; row < rows; row++) {
    const n = rows + 1 - row;
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * r * 2.05;
      const yy = y - r - row * r * 1.75;
      out.push(<circle key={`${row}-${i}`} cx={+x.toFixed(2)} cy={+yy.toFixed(2)} r={r} style={paint(k % 3 === 2 ? b : a)} />);
      k++;
    }
  }
  return <g>{out}</g>;
}

/** A jar filled two parts `a` to one part `b`, standing on (x, y). */
function Jar({ x, y, a, b }: { x: number; y: number; a: string; b: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-11" y="-36" width="22" height="36" rx="6" style={paint('pl-white')} />
      <rect x="-8" y="-20" width="16" height="17" rx="3" style={paint(a)} />
      <rect x="-8" y="-28.5" width="16" height="8.5" rx="2" style={paint(b)} />
      <rect x="-12" y="-42" width="24" height="7" rx="3" style={paint('p-deep')} />
      <rect x="-7" y="-33" width="3" height="26" rx="1.5" style={paint('pl-white', 0.6)} />
    </g>
  );
}

function Stall({ cx, ground, w, goods, detail }: { cx: number; ground: number; w: number; goods: Goods; detail: Detail }) {
  const left = cx - w / 2;
  const top = ground - 136;
  const awH = 36;
  const n = 9;
  const aw = w + 18;
  const sw = aw / n;
  const ax = cx - aw / 2;
  const counter = ground - 52;
  return (
    <g>
      {/* back wall and posts */}
      <rect x={left + 4} y={top + awH} width={w - 8} height={counter - top - awH} style={paint('p-wash')} />
      {detail === 'full' && (
        <g>
          <rect x={left + 12} y={top + awH + 34} width={w - 24} height="4" rx="2" style={paint('pl-wood-light')} />
          <Pile cx={cx - 24} y={top + awH + 34} r={5} a="pl-sun" b="pl-coral" rows={1} />
          <Pile cx={cx + 26} y={top + awH + 34} r={5} a="p-mid" b="pl-sea" rows={1} />
        </g>
      )}
      <rect x={left} y={top} width="7" height={ground - top} rx="2" style={paint('pl-wood')} />
      <rect x={left + w - 7} y={top} width="7" height={ground - top} rx="2" style={paint('pl-wood')} />
      {/* awning: two coloured stripes to one white */}
      {Array.from({ length: n }, (_, i) => {
        const tone = i % 3 === 2 ? 'pl-white' : 'p-mid';
        const x = ax + i * sw;
        return (
          <g key={i} style={paint(tone)}>
            <rect x={+x.toFixed(2)} y={top} width={+(sw + 0.4).toFixed(2)} height={awH} />
            <path d={`M${x.toFixed(2)} ${top + awH} a${(sw / 2).toFixed(2)} ${(sw / 2).toFixed(2)} 0 0 0 ${sw.toFixed(2)} 0 z`} />
          </g>
        );
      })}
      <rect x={ax} y={top + awH - 6} width={aw} height="6" style={paint('pl-ink', 0.06)} />
      <rect x={ax - 6} y={top - 9} width={aw + 12} height="12" rx="6" style={paint('p-deep')} />
      {/* counter and goods */}
      {goods === 'balls' && <Pile cx={cx} y={counter} r={8.5} a="pl-orange" b="pl-sea" rows={3} />}
      {goods === 'berries' && <Pile cx={cx} y={counter} r={8} a="p-mid" b="pl-sun" rows={3} />}
      {goods === 'jars' && (
        <g>
          <Jar x={cx - 32} y={counter} a="pl-coral" b="pl-sun" />
          <Jar x={cx} y={counter} a="pl-blue" b="pl-white" />
          <Jar x={cx + 32} y={counter} a="p-mid" b="pl-sun" />
        </g>
      )}
      <rect x={left - 6} y={counter} width={w + 12} height="9" rx="3" style={paint('pl-wood-light')} />
      <rect x={left} y={counter + 9} width={w} height={ground - counter - 9} style={paint('pl-white')} />
      <path d={`M${cx - w / 6} ${counter + 15} V${ground - 6} M${cx + w / 6} ${counter + 15} V${ground - 6}`} style={line('pl-paving-line', 3)} />
      <rect x={left} y={ground - 8} width={w} height="8" style={paint('p-tint')} />
    </g>
  );
}

/** Bunting hanging between (x0, y0) and (x1, y1), sagging by `sag`. */
function Bunting({ x0, y0, x1, y1, sag, start = 0 }: { x0: number; y0: number; x1: number; y1: number; sag: number; start?: number }) {
  const cx = (x0 + x1) / 2;
  const mid = Math.max(y0, y1) + sag; // the lowest point of the string
  const cy = mid * 2 - (y0 + y1) / 2; // the curve's control point
  const tones = ['p-mid', 'pl-sun', 'pl-sea-light', 'pl-white', 'pl-coral'];
  const n = Math.max(3, Math.round((x1 - x0) / 34));
  const flags = Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y1;
    return { x, y, tone: tones[(i + start) % tones.length] };
  });
  return (
    <g>
      <path d={`M${x0} ${y0} Q${cx} ${cy} ${x1} ${y1}`} style={line('pl-ink-soft', 1.6)} />
      {flags.map((f, i) => (
        <path key={i} d={`M${(f.x - 9).toFixed(1)} ${(f.y - 1).toFixed(1)} h18 l-9 18 z`} style={paint(f.tone)} />
      ))}
    </g>
  );
}

/** A little handcart under a parasol striped two to one, wheels on (x, y). */
function Cart({ x, y }: { x: number; y: number }) {
  const segs = 6;
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 -40 V-118" style={line('pl-wood', 4)} />
      {Array.from({ length: segs }, (_, i) => {
        const a0 = Math.PI + (i / segs) * Math.PI;
        const a1 = Math.PI + ((i + 1) / segs) * Math.PI;
        const r = 64;
        const p = (a: number) => `${(Math.cos(a) * r).toFixed(1)} ${(-118 + Math.sin(a) * r * 0.5).toFixed(1)}`;
        return <path key={i} d={`M0 -118 L${p(a0)} L${p(a1)} Z`} style={paint(i % 3 === 2 ? 'pl-white' : 'pl-sun')} />;
      })}
      <circle cx="0" cy="-152" r="4" style={paint('p-deep')} />
      <Pile cx={0} y={-40} r={7.5} a="p-mid" b="pl-sun" rows={2} />
      <rect x="-46" y="-42" width="92" height="30" rx="5" style={paint('pl-white')} />
      <rect x="-46" y="-20" width="92" height="8" rx="3" style={paint('p-deep')} />
      <path d="M46 -30 L72 -44" style={line('pl-wood', 4)} />
      <circle cx="-24" cy="-6" r="12" style={paint('pl-wood')} />
      <circle cx="-24" cy="-6" r="4" style={paint('pl-wood-light')} />
      <circle cx="24" cy="-6" r="12" style={paint('pl-wood')} />
      <circle cx="24" cy="-6" r="4" style={paint('pl-wood-light')} />
    </g>
  );
}

function Town() {
  const houses: JSX.Element[] = [];
  let i = 0;
  for (let x = -1400; x < FAR_RIGHT; x += 76) {
    const h = 34 + ((i * 37) % 28);
    houses.push(
      <g key={x}>
        <rect x={x} y={300 - h} width="58" height={h} style={paint('p-soft')} />
        <path d={`M${x - 6} ${300 - h} L${x + 29} ${300 - h - 22} L${x + 64} ${300 - h} Z`} style={paint('p-tint')} />
        <rect x={x + 22} y={300 - h + 12} width="14" height="14" rx="3" style={paint('pl-white', 0.7)} />
      </g>,
    );
    i++;
  }
  return <g>{houses}</g>;
}

function Scene({ detail, sign }: { detail: Detail; sign: boolean }) {
  const full = detail === 'full';
  return (
    <g>
      <rect x={FAR_LEFT} y="-10" width={FAR_RIGHT - FAR_LEFT} height="420" style={paint('p-sky')} />
      <Sun cx={150} cy={96} r={28} rings={detail === 'low' ? 1 : 2} />
      <Cloud x={330} y={120} k={0.9} />
      <Cloud x={-260} y={90} k={0.9} />
      <Town />
      {/* paving */}
      <rect x={FAR_LEFT} y="298" width={FAR_RIGHT - FAR_LEFT} height="120" style={paint('pl-paving')} />
      {detail !== 'low' && (
        <g style={line('pl-paving-line', 2.5)}>
          <path d={`M${FAR_LEFT} 344 H${FAR_RIGHT} M${FAR_LEFT} 376 H${FAR_RIGHT}`} />
          {Array.from({ length: 12 }, (_, i) => (
            <path key={i} d={`M${i * 76 - 20} 344 v32 M${i * 76 + 18} 376 v40`} />
          ))}
        </g>
      )}
      {detail !== 'low' && <Cart x={196} y={350} />}
      {/* a crate of fruit beside the first stall */}
      <g>
        <Pile cx={348} y={302} r={8} a="pl-orange" b="pl-sea" rows={2} />
        <rect x="318" y="300" width="60" height="38" rx="4" style={paint('pl-wood-light')} />
        <path d="M318 313 H378 M318 325 H378" style={line('pl-wood', 2.5)} />
      </g>
      <Stall cx={456} ground={338} w={124} goods="balls" detail={detail} />
      <Stall cx={750} ground={338} w={124} goods="berries" detail={detail} />
      <Stall cx={603} ground={342} w={136} goods="jars" detail={detail} />
      {sign && <Signpost x={603} y={198} text="Mixing Market" to="none" mount="struts" />}
      {detail !== 'low' && (
        <>
          <Bunting x0={300} y0={10} x1={560} y1={20} sag={36} />
          <Bunting x0={560} y0={20} x1={860} y1={6} sag={30} start={2} />
          <Bunting x0={-200} y0={14} x1={300} y1={10} sag={40} start={1} />
        </>
      )}
      {full && <Bunting x0={-700} y0={10} x1={-200} y1={14} sag={40} start={3} />}
    </g>
  );
}

function Motif({ ground }: { ground: boolean }) {
  const sw = 64 / 6;
  return (
    <g>
      {ground && <rect x="0" y="76" width="100" height="24" style={paint('pl-paving')} />}
      <rect x="24" y="44" width="52" height="34" style={paint('p-wash')} />
      <rect x="22" y="40" width="5" height="40" rx="1.5" style={paint('pl-wood')} />
      <rect x="73" y="40" width="5" height="40" rx="1.5" style={paint('pl-wood')} />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} style={paint(i % 3 === 2 ? 'pl-white' : 'p-mid')}>
          <rect x={18 + i * sw} y="26" width={sw + 0.3} height="16" />
          <path d={`M${18 + i * sw} 42 a${sw / 2} ${sw / 2} 0 0 0 ${sw} 0 z`} />
        </g>
      ))}
      <rect x="15" y="21" width="70" height="7" rx="3.5" style={paint('p-deep')} />
      <Pile cx={50} y={62} r={4.6} a="pl-orange" b="pl-sea" rows={2} />
      <rect x="22" y="62" width="56" height="5" rx="2" style={paint('pl-wood-light')} />
      <rect x="24" y="67" width="52" height="13" style={paint('pl-white')} />
    </g>
  );
}

export const MARKET: PlaceArt = {
  key: 'comparing',
  name: 'Mixing Market',
  Scene,
  Motif,
  crops: { card: [270, 60, 560, 240], band: [300, 0, 560, 380], thumb: [384, 168, 180, 180] },
};

/** Mixing Market, the Comparing place. Decorative unless given a `label`. */
export default function MixingMarket(props: PlaceProps) {
  return <PlaceFrame art={MARKET} {...props} />;
}
