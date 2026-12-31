import { line, paint } from './palette';
import { Bird, Cloud, FAR_LEFT, FAR_RIGHT, Glints, motion, PlaceFrame, Signpost, Sun, taper, wavePath, type Detail, type PlaceArt, type PlaceProps } from './shapes';

// Balance Bay (family `algebra`): a striped lighthouse on a sandy point whose
// lamp is a balance, two pans level, over a teal sea with a little sailboat.
// Main object right of centre; open sand bottom right for Sparky to stand on.

/** The balance that crowns the lighthouse: a beam on a post, two level pans. */
export function Balance({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <rect x="-2.5" y="0" width="5" height="44" rx="2" style={paint('pl-night')} />
      <rect x="-44" y="-3" width="88" height="6" rx="3" style={paint('pl-night')} />
      <path d="M-40 1 L-50 20 M-40 1 L-30 20 M40 1 L30 20 M40 1 L50 20" style={line('pl-night', 2.2)} />
      <path d="M-54 20 h28 a14 9 0 0 1 -28 0 z M26 20 h28 a14 9 0 0 1 -28 0 z" style={paint('pl-sun')} />
      <circle cx="0" cy="0" r="6" style={paint('pl-sun')} />
      <circle cx="0" cy="0" r="2.4" style={paint('pl-night')} />
    </g>
  );
}

/** The lighthouse with its base at (cx, base), about 210 tall at k = 1. */
function Lighthouse({ cx, base, k = 1, detail }: { cx: number; base: number; k?: number; detail: Detail }) {
  const B = 0; // drawn around (0, 0) = middle of the base
  const top = -150;
  const band = (y1: number, y2: number) => taper(0, B, 34, top, 21, y1, y2);
  return (
    <g transform={`translate(${cx} ${base}) scale(${k})`}>
      {/* light beams */}
      {detail !== 'low' && (
        <g style={paint('pl-sun', 0.22)}>
          <path d="M-12 -175 L-170 -212 L-170 -142 Z" />
          <path d="M12 -175 L170 -212 L170 -142 Z" />
        </g>
      )}
      {/* tower */}
      <polygon points={band(B, top)} style={paint('pl-white')} />
      <polygon points={band(-42, -64)} style={paint('pl-coral')} />
      <polygon points={band(-100, -122)} style={paint('pl-coral')} />
      {/* shading on the right side of the tower */}
      <polygon points={`8,${B} 34,${B} 21,${top} 5,${top}`} style={paint('pl-ink', 0.07)} />
      <path d="M-9 0 v-20 a9 9 0 0 1 18 0 v20 z" style={paint('p-deep')} />
      <circle cx="0" cy="-84" r="5" style={paint('p-deep')} />
      {/* gallery and lamp room */}
      <rect x="-30" y={top - 10} width="60" height="11" rx="3" style={paint('pl-night')} />
      <rect x="-19" y={top - 40} width="38" height="31" rx="5" style={paint('pl-night')} />
      <rect x="-13" y={top - 35} width="26" height="21" rx="4" style={paint('pl-sun')} />
      <rect x="-13" y={top - 35} width="9" height="21" rx="3" style={paint('pl-white', 0.45)} />
      <path d={`M-21 ${top - 40} a21 13 0 0 1 42 0 z`} style={paint('pl-night')} />
      <Balance x={0} y={top - 82} k={0.7} />
    </g>
  );
}

/** A small sailboat floating at (x, y), about 70 wide at k = 1. */
export function Sailboat({ x, y, k = 1 }: { x: number; y: number; k?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <g className={motion.bob}>
        <path d="M0 -6 V-62" style={line('pl-night', 3)} />
        <path d="M3 -60 L3 -12 L36 -12 Z" style={paint('pl-sun')} />
        <path d="M-3 -52 L-3 -12 L-26 -12 Z" style={paint('pl-coral')} />
        <path d="M-34 -8 H34 L24 8 H-24 Z" style={paint('pl-white')} />
        <path d="M-30 -2 H30" style={line('p-deep', 3)} />
      </g>
    </g>
  );
}

function Scene({ detail, sign }: { detail: Detail; sign: boolean }) {
  const full = detail === 'full';
  return (
    <g>
      <rect x={FAR_LEFT} y="-10" width={FAR_RIGHT - FAR_LEFT} height="420" style={paint('p-sky')} />
      <Sun cx={318} cy={92} r={30} rings={detail === 'low' ? 1 : 2} />
      <Cloud x={170} y={124} k={1.1} />
      <Cloud x={-160} y={90} k={0.9} />
      <Cloud x={735} y={70} k={0.8} />
      {full && (
        <>
          <Bird x={500} y={150} />
          <Bird x={528} y={132} k={0.75} />
        </>
      )}
      {/* far headland */}
      <path d="M-10 262 C 60 236, 150 232, 250 256 L 260 262 Z" style={paint('p-soft')} />
      {/* back sea */}
      <path d={wavePath(FAR_LEFT, FAR_RIGHT, 258, 4, 70, 410)} style={paint('pl-sea-light')} />
      {/* the sandy point with the lighthouse */}
      <path d="M418 304 C 462 266, 540 246, 620 246 C 704 246, 770 260, 830 282 V 330 H 418 Z" style={paint('pl-sand')} />
      <path d="M440 300 C 500 286, 560 282, 640 284 C 720 286, 780 292, 830 302 V 330 H 430 Z" style={paint('pl-sand-shade', 0.55)} />
      <ellipse cx="700" cy="262" rx="20" ry="9" style={paint('pl-rock')} />
      <ellipse cx="722" cy="266" rx="11" ry="6" style={paint('pl-rock')} />
      <Lighthouse cx={606} base={262} detail={detail} />
      {sign && <Signpost x={476} y={292} text="Balance Bay" to="left" />}
      {/* middle sea */}
      <g className={motion.driftSlow}>
        <path d={wavePath(FAR_LEFT, FAR_RIGHT, 300, 7, 96, 410)} style={paint('p-bright')} />
      </g>
      <Sailboat x={292} y={312} k={detail === 'low' ? 1.25 : 1} />
      {/* front sea */}
      <g className={motion.drift}>
        <path d={wavePath(FAR_LEFT, FAR_RIGHT, 340, 9, 120, 410)} style={paint('p-mid')} />
        <path d={wavePath(FAR_LEFT, FAR_RIGHT, 374, 8, 140, 410)} style={paint('p-shade')} />
      </g>
      {/* beach in front, bottom right: Sparky's spot on the Home hero */}
      <path d="M596 412 C 630 372, 700 352, 830 348 V 412 Z" style={paint('pl-sand')} />
      <path d="M640 412 C 680 386, 740 376, 830 374 V 412 Z" style={paint('pl-sand-light', 0.6)} />
      {full && (
        <Glints
          points={[
            [120, 318, 22], [200, 352, 16], [60, 362, 26], [420, 322, 18], [480, 360, 24], [330, 384, 20],
          ]}
        />
      )}
    </g>
  );
}

function Motif({ ground }: { ground: boolean }) {
  return (
    <g>
      {ground && <path d={wavePath(0, 100, 74, 3.5, 25, 100)} style={paint('p-mid')} />}
      {ground && <path d="M22 76 C 34 64, 66 62, 80 76 Z" style={paint('pl-sand')} />}
      <polygon points={taper(51, 70, 10, 30, 6.5, 70, 30)} style={paint('pl-white')} />
      <polygon points={taper(51, 70, 10, 30, 6.5, 56, 49)} style={paint('pl-coral')} />
      <polygon points={taper(51, 70, 10, 30, 6.5, 42, 35)} style={paint('pl-coral')} />
      <rect x="42" y="25" width="18" height="6" rx="2" style={paint('pl-night')} />
      <rect x="45" y="17" width="12" height="9" rx="2" style={paint('pl-sun')} />
      <rect x="49.6" y="10" width="2.8" height="8" style={paint('pl-night')} />
      <rect x="33" y="8.5" width="36" height="3.4" rx="1.7" style={paint('pl-night')} />
      <path d="M30 17 h10 a5 4 0 0 1 -10 0z M62 17 h10 a5 4 0 0 1 -10 0z" style={paint('pl-sun')} />
      <path d="M35 11 L31 17 M35 11 L39 17 M67 11 L63 17 M67 11 L71 17" style={line('pl-night', 1.4)} />
    </g>
  );
}

export const BAY: PlaceArt = {
  key: 'algebra',
  name: 'Balance Bay',
  Scene,
  Motif,
  crops: { card: [230, 14, 570, 244], band: [380, 16, 440, 384], thumb: [456, 22, 300, 300] },
};

/** Balance Bay, the Algebra place. Decorative unless given a `label`. */
export default function BalanceBay(props: PlaceProps) {
  return <PlaceFrame art={BAY} {...props} />;
}
