// A still drawing of a Living Maths board for the front page (no screenshot):
// an equation worked line by line on ruled paper, the line that changed in mint
// highlighter, the answer in yellow, and the picture check under it (a bar of
// 22 split into 5 + 5 + 5 + 7). Colours are the design tokens (Tailwind fill
// and stroke classes); nothing here is a literal colour.
//
// The maths is fixed and true: 3x + 7 = 22, so 3x = 15, so x = 5, and
// 3 x 5 + 7 = 22.

const UNIT = 17; // px of bar per 1
const BAR_X = 40;
const BAR_Y = 306;
const BAR_H = 46;
const PARTS = [5, 5, 5, 7];

export default function LivingBoardArt({ className = '' }: { className?: string }) {
  let x = BAR_X;
  const segments = PARTS.map((n, i) => {
    const seg = { x, w: n * UNIT, n, last: i === PARTS.length - 1 };
    x += n * UNIT;
    return seg;
  });
  const barEnd = x;

  return (
    <svg
      viewBox="0 0 480 380"
      className={`block w-full h-auto ${className}`}
      role="img"
      aria-label="A board working out 3x + 7 = 22 one line at a time: take 7 from both sides to get 3x = 15, so x = 5. The check below shows a bar of 22 made of 5, 5, 5 and 7."
    >
      {/* Ruled lines and the margin */}
      {[96, 166, 236].map((y) => (
        <line key={y} x1="0" x2="480" y1={y} y2={y} className="stroke-canvas-grid" strokeWidth="2" />
      ))}
      <line x1="24" x2="24" y1="0" y2="380" className="stroke-margin" strokeWidth="2" />

      {/* Line 1: the question */}
      <text x="40" y="84" fontSize="40" className="font-display fill-ink">3x + 7 = 22</text>

      {/* Line 2: what changed, in mint */}
      <rect x="34" y="122" width="160" height="40" rx="8" className="fill-hl-mint" transform="rotate(-1 114 142)" />
      <text x="40" y="154" fontSize="40" className="font-display fill-ink">3x = 15</text>
      <text x="214" y="148" fontSize="24" className="fill-ink-muted" fontStyle="italic">− 7 on both sides</text>

      {/* Line 3: the answer, in yellow */}
      <rect x="34" y="192" width="116" height="40" rx="10" className="fill-hl" transform="rotate(-1.5 92 212)" />
      <text x="40" y="224" fontSize="40" className="font-display fill-ink">x = 5</text>
      <text x="214" y="218" fontSize="24" className="fill-ink-muted" fontStyle="italic">÷ 3 on both sides</text>

      {/* The picture check: 22 = 5 + 5 + 5 + 7 */}
      <path
        d={`M${BAR_X} ${BAR_Y - 10}v-8h${barEnd - BAR_X}v8`}
        className="stroke-ink"
        strokeWidth="2.5"
        fill="none"
        strokeLinejoin="round"
      />
      <text x={(BAR_X + barEnd) / 2} y={BAR_Y - 26} fontSize="24" textAnchor="middle" className="font-display fill-ink">22</text>
      {segments.map((s) => (
        <g key={s.x}>
          <rect
            x={s.x}
            y={BAR_Y}
            width={s.w}
            height={BAR_H}
            className={`${s.last ? 'fill-card' : 'fill-topic-algebra-wash'} stroke-ink`}
            strokeWidth="2.5"
          />
          <text x={s.x + s.w / 2} y={BAR_Y + 31} fontSize="24" textAnchor="middle" className="font-display fill-ink">
            {s.n}
          </text>
        </g>
      ))}
      {/* Tick: the check works out */}
      <circle cx={barEnd + 34} cy={BAR_Y + BAR_H / 2} r="18" className="fill-success stroke-ink" strokeWidth="2.5" />
      <path
        d={`M${barEnd + 25} ${BAR_Y + 23}l6 6 12-13`}
        className="stroke-card"
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
