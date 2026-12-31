import type { ReactNode } from 'react';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';

// Pieces the Progress screen and the report for a parent both draw (Notebook
// look). No hooks, so the dev story page can render them too.

/** One day of "This week", as GET /api/dashboard sends it (oldest first, today last). */
export interface WeekDay {
  date: string;
  count: number;
}

// The hatch for chart bars and meters: indigo pencil strokes (2px every 7px) on the
// action wash in Notebook; solid indigo in Adventure (the stroke is written from
// --hatch-line, 0 there, and the gaps fill with indigo where --raised is 1).
const HATCH =
  'bg-action-soft ui-hatch [--hatch-a:var(--color-action)] [--hatch-b:rgb(var(--color-action-rgb)_/_var(--raised))] [--hatch-w:calc(var(--hatch-line)*2/3)] [--hatch-period:7px]';
// The ink outline of a bar, the chart's baseline or the meter: ink in Notebook, none in Adventure (same width).
const OUTLINE = 'border-[color:var(--card-line-strong)]';

/**
 * The week as a notebook bar chart: an ink baseline, hatched bars, the count
 * above each bar and the day under it. A day with nothing is a dashed stub
 * ("not yet"). Screen readers get the whole week as one sentence.
 */
export function WeekChart({ week, label, height = 96 }: { week: WeekDay[]; label: string; height?: number }) {
  const max = Math.max(1, ...week.map((d) => d.count));
  const summary = week.map((d) => `${d.date} ${d.count}`).join(', ');
  return (
    <figure role="img" aria-label={`${label}: ${summary}`} className="mt-3">
      <div className={`flex items-end gap-1.5 border-b-2 ${OUTLINE} px-0.5`} style={{ height: height + 22 }}>
        {week.map(({ date, count }, i) => (
          <div key={`${date}-${i}`} className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1">
            <span className="text-caption font-extrabold text-ink leading-none min-h-[14px]">
              {count > 0 ? count : ''}
            </span>
            {count > 0 ? (
              <span
                className={`block w-full max-w-[44px] rounded-t-note border-2 border-b-0 ${OUTLINE} ui-edge-soft [--btn-edge:var(--color-action-edge)] ${HATCH}`}
                style={{ height: Math.max(8, Math.round((count / max) * height)) }}
              />
            ) : (
              <span className="block w-full max-w-[44px] h-2 rounded-t-note border-2 border-b-0 border-dashed border-ink-muted/50" />
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-1.5 mt-1.5 px-0.5">
        {week.map(({ date }, i) => (
          <span
            key={`${date}-${i}`}
            className={`flex-1 min-w-0 text-center text-caption whitespace-nowrap ${
              i === week.length - 1 ? 'font-extrabold text-ink' : 'text-ink-muted'
            }`}
          >
            {date}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** The readiness score as a hatched meter with an ink outline (a number out of 100). */
export function ReadinessMeter({ score, words }: { score: number; words: string }) {
  const pct = Math.max(0, Math.min(100, score));
  return (
    <>
      <div
        className={`mt-3 h-5 rounded-full border-2 ${OUTLINE} bg-[color:var(--meter-track)] overflow-hidden`}
        role="img"
        aria-label={`${score} out of 100`}
      >
        <div className={`h-full border-r-2 ${OUTLINE} ${pct === 0 ? 'border-r-0' : ''} ${HATCH}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-label text-ink mt-3 flex items-start gap-2">
        <Icon name="target" size={24} tone="action" className="mt-0.5" />
        <span>
          <span className="font-extrabold">{`${score} out of 100. `}</span>
          {words}
        </span>
      </p>
    </>
  );
}

const CHIP =
  'inline-flex items-center gap-2 min-h-[48px] pl-2.5 pr-3.5 py-1.5 bg-card border-outline border-line shadow-card rounded-control text-label font-extrabold text-ink whitespace-nowrap';

/** A headline number with its drawn icon (Home's stats chips). The text sits alone in its own span. */
export function StatChip({ icon, tone, children }: { icon: IconName; tone: IconTone; children: ReactNode }) {
  return (
    <div className={CHIP}>
      <Icon name={icon} size={26} tone={tone} />
      <span>{children}</span>
    </div>
  );
}

/**
 * A pencil squiggle for the laptop page corner (decoration only). The wrapper
 * follows --doodle-display: no box in Notebook, hidden in Adventure.
 */
export function PageDoodle({ className = '' }: { className?: string }) {
  return (
    <span aria-hidden="true" className="[display:var(--doodle-display)]">
      <svg
        viewBox="0 0 120 56"
        width={120}
        height={56}
        aria-hidden="true"
        focusable="false"
        className={`hidden lap:block absolute text-ink-muted/50 pointer-events-none ${className}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#rough)"
      >
        <path d="M6 30c12-16 22-18 28-6s14 14 22 0 16-16 24-2 12 12 22-4" />
        <path d="m96 12 10 6-9 7" />
      </svg>
    </span>
  );
}
